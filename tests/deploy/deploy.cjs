'use strict';

const test=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), http=require('node:http'), {gunzipSync}=require('node:zlib');
const {folders,read_source,script_names,clip_names}=require('#paths'), {largest_site_file}=require('#settings');
const {page_files}=require('#site'), {serve,served_file}=require('#server');
const read=name=>fs.readFileSync(path.join(folders.root,name),'utf8');

test('the site folder holds everything the page asks for, in files any host takes',()=>{
  const files=page_files(), names=files.map(file=>path.posix.basename(file));
  for(const name of ['index.html','style.css','recordings.js','instruments.js','corey.js','player.js']) assert(names.includes(name),name);
  // every script below src is the page's, so a new one cannot be left out.
  assert.deepEqual(names.filter(name=>name.endsWith('.js')).sort(),[...script_names(),...clip_names()].sort());

  for(const name of files) {
    assert(fs.statSync(path.join(folders.source,name)).size<=largest_site_file,name+' is too large for cloudflare pages');
    assert.equal(served_file('/'+name),path.join(folders.source,name));
  }
});

test('a visit travels packed, and a second one downloads nothing',async t=>{
  const server=serve();
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  t.after(()=>server.close());

  const get=(url,headers={},method='GET')=>new Promise((resolve,reject)=>{
    http.request({port:server.address().port,host:'127.0.0.1',path:url,headers,method},response=>{
      const parts=[];
      response.on('data',part=>parts.push(part)).on('end',()=>resolve({status:response.statusCode,headers:response.headers,body:Buffer.concat(parts)}));
    }).on('error',reject).end();
  });

  const far={'x-forwarded-for':'203.0.113.9','accept-encoding':'gzip, br'};
  const packed=await get('/audio/engine.js',far);
  assert.equal(packed.headers['content-encoding'],'gzip');
  assert(gunzipSync(packed.body).equals(Buffer.from(read_source('engine.js'))));
  assert.equal((await get('/audio/engine.js',{...far,'accept-encoding':'identity'})).headers['content-encoding'],undefined);
  const near=await get('/audio/engine.js',{'accept-encoding':'gzip'});
  assert.equal(near.headers['content-encoding'],undefined,'not on this computer');
  assert(near.body.equals(Buffer.from(read_source('engine.js'))));
  const again=await get('/audio/engine.js',{...far,'if-none-match':packed.headers.etag});
  assert.equal(again.status,304);
  assert.equal(again.body.length,0);
  assert.notEqual((await get('/music/score.js',far)).headers.etag,packed.headers.etag);
  const head=await get('/audio/engine.js',{},'HEAD');
  assert.equal(head.status,200);
  assert.equal(head.body.length,0);
});

test('the container gets the page and its server, and nothing else',()=>{
  const docker=read('deploy/Dockerfile');
  assert.deepEqual([...docker.matchAll(/^COPY (.+)$/gm)].map(([,what])=>what),['package.json ./','config config/','src src/','docs/*.md docs/','deploy/*.cjs deploy/']);
  assert.match(docker,/CMD \["node", "deploy\/server\.cjs"\]/);
  const render=read('deploy/render.yaml');
  for(const line of ['dockerfilePath: ./deploy/Dockerfile','plan: free','healthCheckPath: /jam/hello']) assert(render.includes(line),line);
});

test('every system has a start file, and every command names a file that exists',()=>{
  const mac=read('deploy/start_mac.command'), linux=read('deploy/start_linux.sh'), windows=read('deploy/start_windows.cmd');

  for(const script of [mac,linux]) {
    assert(script.startsWith('#!/bin/sh\n') && !script.includes('\r'));
    assert(script.includes('node deploy/server.cjs --open'));
  }

  assert(windows.includes('node deploy\\server.cjs --open'));
  assert(!/[^\r]\n/.test(windows),'Windows misreads labels in a command file with bare line feeds');
  const {scripts}=JSON.parse(read('package.json'));
  for(const text of [...Object.values(scripts),mac,linux,windows.replaceAll('\\','/')]) { for(const [name] of text.matchAll(/deploy\/[\w-]+\.\w+|deploy\/Dockerfile/g)) assert(fs.existsSync(path.join(folders.root,name)),name); }
  // whatever the guides link to is there.
  for(const guide of ['README.md','deploy/README.md']) { for(const [,link] of read(guide).matchAll(/\]\(([^)#:]+)(?:#[^)]*)?\)/g)) assert(fs.existsSync(path.join(folders.root,path.dirname(guide),link)),guide+' links to '+link); }
});
