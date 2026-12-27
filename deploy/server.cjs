'use strict';

// serve houser, with rooms so that people can join a jam with a short code instead of pasting invites:
//
//   node deploy/server.cjs [port] [address] [--open]
//
// --open keeps it to this computer and opens the browser, as the start files here do. a host can give the port and address as PORT and HOST instead.
//
// it hands out the page and passes each invite and its reply between two browsers. once they are connected the jam goes directly between them and nothing of it passes here.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {spawn}=require('node:child_process');
const {createHash}=require('node:crypto');
const gzip=require('node:util').promisify(require('node:zlib').gzip);
const {folders}=require('#paths'), settings=require('#settings');
const {make_rooms}=require('./rooms.cjs');

const types={
  '.html':'text/html; charset=utf-8',
  '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8',
  '.md':'text/markdown; charset=utf-8',
  '.svg':'image/svg+xml',
  '.png':'image/png',
  '.ico':'image/x-icon'
};

const nothing_here={error:'There is nothing here.'};

// ---- files ----

// the file an address stands for: the page's own, from src, or the guide's. the rest of the project is not served.
function served_file(url) {
  let name;

  try {
    name=decodeURIComponent(url.split('?')[0]).replace(/^\/+/,'')||'index.html';
  } catch {
    return null;
  }

  if (!/^([\w-]+\/)?[\w-]+\.\w+$/.test(name) || !Object.hasOwn(types,path.extname(name))) {
    return null;
  }

  return name.startsWith('docs/')?path.join(folders.root,name):path.join(folders.source,name);
}

// the page is over 40 MB, nearly all of it voices. a browser that has it asks again with the file's tag and downloads only what has changed; over a network it travels packed. the Dockerfile packs ahead of time, for slow machines.
const shelf=new Map();

async function load_file(name) {
  const {mtimeMs,size}=await fs.promises.stat(name), kept=shelf.get(name);

  if (kept?.mtimeMs===mtimeMs && kept.size===size) {
    return kept;
  }

  const body=await fs.promises.readFile(name);
  const tag='W/"'+createHash('sha256').update(body).digest('hex').slice(0,24)+'"';
  const item={mtimeMs,size,body,tag,packed:()=>item.packing||=fs.promises.readFile(name+'.gz').catch(()=>gzip(body))};
  shelf.set(name,item);
  return item;
}

// nothing is gained by packing for a browser on this computer.
const is_near=({socket,headers})=>/^(::1|(::ffff:)?127\.)/.test(socket.remoteAddress||'') && !headers['x-forwarded-for'];
const takes_gzip=request=>/\bgzip\b/.test(request.headers['accept-encoding']||'') && !is_near(request);
const has_already=(request,tag)=>(request.headers['if-none-match']||'').split(/,\s*/).includes(tag);

async function send_file(request,response,name) {
  const item=await load_file(name);
  const headers={'content-type':types[path.extname(name)],'cache-control':'no-cache',etag:item.tag,vary:'accept-encoding','x-content-type-options':'nosniff'};

  if (has_already(request,item.tag)) {
    response.writeHead(304,headers);
    response.end();
    return;
  }

  const pack=takes_gzip(request), body=pack?await item.packed():item.body;

  if (pack) {
    headers['content-encoding']='gzip';
  }

  response.writeHead(200,{...headers,'content-length':body.length});
  response.end(request.method==='HEAD'?undefined:body);
}

// ---- requests ----

function send_json(response,status,body) {
  response.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});
  response.end(JSON.stringify(body));
}

// another site's page has no business in the rooms.
function from_this_site({origin,host}) {
  if (!origin) {
    return true;
  }

  try {
    return new URL(origin).host===host;
  } catch {
    return false;
  }
}

function read_body(request) {
  return new Promise((resolve,reject)=>{
    let text='';
    request.setEncoding('utf8');

    request.on('data',chunk=>{
      text+=chunk;

      if (text.length>settings.longest_request) {
        request.destroy();
      }
    });

    request.on('end',()=>resolve(text));
    request.on('error',reject);
    // cut off, by the visitor or because it was too long.
    request.on('close',()=>reject(new Error('the request ended early')));
  });
}

async function answer_room(rooms,request,response,wish) {
  const act=Object.hasOwn(rooms,wish) && rooms[wish];

  if (request.method!=='POST' || !act) {
    send_json(response,404,nothing_here);
    return;
  }

  if (!from_this_site(request.headers)) {
    send_json(response,403,{error:'Open Houser from this server to use its rooms.'});
    return;
  }

  try {
    const body=JSON.parse(await read_body(request)||'{}');
    send_json(response,200,await act(body && typeof body==='object'?body:{}));
  } catch(error) {
    send_json(response,error.status||400,{error:error.status?error.message:'That request could not be read.'});
  }
}

function serve(options) {
  const rooms=make_rooms(options);

  return http.createServer(async (request,response)=>{
    const where=request.url.split('?')[0];

    if (where==='/jam/hello') {
      send_json(response,200,{rooms:true});
      return;
    }

    if (where.startsWith('/jam/')) {
      await answer_room(rooms,request,response,where.slice('/jam/'.length));
      return;
    }

    const name=['GET','HEAD'].includes(request.method) && served_file(request.url);

    if (!name) {
      send_json(response,404,nothing_here);
      return;
    }

    await send_file(request,response,name).catch(()=>send_json(response,404,nothing_here));
  });
}

// ---- starting ----

// what was asked for on the command line. PORT and HOST are a host's to give; some desktops set HOST to their own name.
function read_command(words,environment) {
  const open=words.includes('--open'), [port,address]=words.filter(word=>word!=='--open');
  const given=open?{}:environment;
  return {open,port:Number(port||given.PORT)||null,address:address||given.HOST||(open?settings.local_address:settings.any_address)};
}

// the addresses a browser can use.
function links_to(address,port) {
  let names=[address===settings.local_address?'localhost':address];

  if (address===settings.any_address) {
    const cards=Object.values(os.networkInterfaces()).flat().filter(card=>card.family==='IPv4' && !card.internal);
    names=['localhost',...cards.map(card=>card.address)];
  }

  return names.map(name=>'http://'+name+':'+port);
}

function open_browser(link) {
  const openers={darwin:['open'],win32:['cmd','/c','start','']};
  const [program,...words]=openers[process.platform]||['xdg-open'];
  spawn(program,[...words,link],{stdio:'ignore'}).on('error',()=>{});
}

function start({open,port,address}) {
  const server=serve();
  let next=port||settings.first_port;

  // without a port of its own, take the next one that is free.
  server.on('error',error=>{
    const taken=error.code==='EADDRINUSE';

    if (taken && !port && next<settings.last_port) {
      server.listen(++next,address);
      return;
    }

    console.error(taken?'port '+next+' is in use. give another one, as in: node deploy/server.cjs '+(next+1):error.message);
    process.exit(1);
  });

  server.on('listening',()=>{
    const links=links_to(address,next);
    console.log('houser is running. press control-c to stop it.\n'+links.map(link=>'  '+link).join('\n'));

    if (open) {
      open_browser(links[0]);
    }
  });

  server.listen(next,address);

  for(const signal of ['SIGINT','SIGTERM']) {
    process.on(signal,()=>process.exit(0));
  }
}

module.exports={serve,served_file};

if (require.main===module) {
  start(read_command(process.argv.slice(2),process.env));
}
