'use strict';
// Serve Houser with rooms, so that people can join a jam with a short code
// instead of pasting invites:
//
//   node tools/jam-server.cjs [port] [address]
//
// It hands out the page and passes each invite and its reply between two
// browsers. Once they are connected the jam goes directly between them and
// nothing of it passes here. Rooms live in memory and end with the process.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path'), os=require('node:os');
const {randomBytes,randomInt}=require('node:crypto');

const root=path.join(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.md':'text/markdown; charset=utf-8',
  '.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
// The page's own files and the guide. The rest of the folder is not served.
function file(url) {
  let name;
  try { name=decodeURIComponent(url.split('?')[0]).replace(/^\/+/,'')||'index.html'; } catch { return null; }
  if(!/^(docs\/)?[\w-]+\.\w+$/.test(name) || !Object.hasOwn(types,path.extname(name))) return null;
  return path.join(root,name);
}

function rooms({life=6*3600e3,most=500,patience=25000,now=Date.now}={}) {
  // Two names for each mailbox: `box` is secret and reads it, and its
  // address, a room's code or a guest's, is what others write to.
  const boxes=new Map(), addresses=new Map();
  // Letters that are not mistaken for each other.
  const letters='ABCDEFGHJKMNPQRSTUVWXYZ';
  const code=()=>Array.from({length:6},()=>letters[randomInt(letters.length)]).join('');
  function open(address,room) {
    for(const [box,{seen}] of boxes) if(now()-seen>life) close(box);
    if(boxes.size>=most) throw Object.assign(new Error('The server is full. Try again later.'),{status:503});
    const box=randomBytes(18).toString('hex');
    const mail={box,address,room,seen:now(),messages:[],wake:null};
    boxes.set(box,mail);addresses.set(address,mail);
    return mail;
  }
  function close(box) {
    const mail=boxes.get(box);
    if(!mail) return;
    boxes.delete(box);addresses.delete(mail.address);
    mail.wake?.();
  }
  function mine(box) {
    const mail=typeof box==='string' && boxes.get(box);
    if(!mail) throw Object.assign(new Error('That room has ended.'),{status:404});
    mail.seen=now();
    return mail;
  }
  function put(address,message) {
    const mail=typeof address==='string' && addresses.get(address);
    if(!mail) throw Object.assign(new Error('There is no room with that code.'),{status:404});
    if(mail.messages.length>=40) throw Object.assign(new Error('The room is busy. Try again.'),{status:429});
    mail.messages.push(message);
    mail.wake?.();
  }
  return {
    open() {
      let address=code();
      while(addresses.has(address)) address=code();
      const {box}=open(address,true);
      return {box,code:address};
    },
    knock({code:to}) {
      if(!addresses.get(to)?.room) throw Object.assign(new Error('There is no room with that code.'),{status:404});
      const mail=open(randomBytes(12).toString('hex'),false);
      put(to,{knock:mail.address});
      return {box:mail.box};
    },
    post({box,to,text}) {
      const from=mine(box).address;
      if(typeof text!=='string' || text.length>60000) throw Object.assign(new Error('That message is too long.'),{status:413});
      put(to,{from,text});
      return {};
    },
    // Answers when there is mail, or empty after a while.
    async wait({box}) {
      const mail=mine(box);
      mail.wake?.();
      if(!mail.messages.length) await new Promise(done=>{
        const timer=setTimeout(done,patience);
        mail.wake=()=>{ clearTimeout(timer);mail.wake=null;done(); };
      });
      return {messages:mail.messages.splice(0)};
    },
    close({box}) { close(box);return {}; }
  };
}

function serve(options) {
  const desk=rooms(options);
  return http.createServer((request,response)=>{
    const answer=(status,body)=>{
      response.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});
      response.end(JSON.stringify(body));
    };
    const where=request.url.split('?')[0];
    if(where==='/jam/hello') return answer(200,{rooms:true});
    if(where.startsWith('/jam/')) {
      const act={open:desk.open,knock:desk.knock,post:desk.post,wait:desk.wait,close:desk.close}[where.slice(5)];
      if(request.method!=='POST' || !act) return answer(404,{error:'There is nothing here.'});
      // Another site's page has no business in the rooms.
      const {origin,host}=request.headers;
      let same=!origin;
      try { same||=new URL(origin).host===host; } catch {}
      if(!same) return answer(403,{error:'Open Houser from this server to use its rooms.'});
      let text='';
      request.setEncoding('utf8');
      request.on('data',chunk=>{ text+=chunk;if(text.length>70000) request.destroy(); });
      request.on('end',async()=>{
        try {
          const body=JSON.parse(text||'{}');
          answer(200,await act(body && typeof body==='object'?body:{}));
        } catch(error) { answer(error.status||400,{error:error.status?error.message:'That request could not be read.'}); }
      });
      return;
    }
    const name=['GET','HEAD'].includes(request.method) && file(request.url);
    if(!name) return answer(404,{error:'There is nothing here.'});
    fs.stat(name,(error,stat)=>{
      if(error || !stat.isFile()) return answer(404,{error:'There is nothing here.'});
      response.writeHead(200,{'content-type':types[path.extname(name)],'content-length':stat.size,'cache-control':'no-cache'});
      if(request.method==='HEAD') return response.end();
      fs.createReadStream(name).on('error',()=>response.destroy()).pipe(response);
    });
  });
}
module.exports={serve,rooms,file};

if(require.main===module) {
  const port=Number(process.argv[2])||8080, address=process.argv[3]||'0.0.0.0';
  serve().listen(port,address,()=>{
    const here=address==='0.0.0.0'?['localhost',...Object.values(os.networkInterfaces()).flat().filter(card=>card.family==='IPv4' && !card.internal).map(card=>card.address)]:[address];
    console.log('Houser with rooms:\n'+here.map(name=>'  http://'+name+':'+port).join('\n'));
  });
}
