'use strict';

// the recorder on the page: every recording stays, and the button keeps its size.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {read_source:read}=require('#paths');

function open_recorder() {
  const sent=[], files=[], parts={};

  const element=()=>({hidden:false,textContent:'',children:[],attributes:{},setAttribute(name,value) { this.attributes[name]=value; },append(...rows) { this.children.push(...rows); },prepend(row) { this.children.unshift(row); }});

  const $=id=>parts[id]??=Object.assign(element(),{word:element(),querySelector() { return this.word; }});
  $('takes').hidden=true;
  const code=read('player.js'), from=code.indexOf('function recording_controls()'), to=code.indexOf('const library=sample_library();');
  const ctx={sampleRate:48000};

  const env={
    $,
    session:{ctx},
    busy:false,
    clock:seconds=>seconds.toFixed(1),
    make_wave:(chunks,bytes)=>({chunks,bytes}),
    send:message=>sent.push(message),
    document:{createElement:element},
    URL:{createObjectURL:data=>'blob:'+files.push(data),revokeObjectURL:link=>assert.fail('a recording was given up: '+link)}
  };

  const receive=Function(...Object.keys(env),'let take=null,takes=0;\n'+code.slice(from,to)+'\nreturn receive_audio;')(...Object.values(env));

  function record(bytes) {
    $('record').onclick();
    receive(ctx,{pcm:new Uint8Array(bytes)});
    $('record').onclick();
    receive(ctx,{pcm:new Uint8Array(6),done:true});
  }

  return {$,record,files,sent};
}

test('a new recording joins the earlier ones and takes none away',()=>{
  const {$,record,files}=open_recorder(), sizes=[288000,576000,144000];
  for(const size of sizes) record(size);
  const rows=$('takes').children;
  assert.equal($('takes').hidden,false);
  assert.deepEqual(rows.map(row=>row.children[0].textContent),['Recording 3','Recording 2','Recording 1']);
  assert.deepEqual(rows.map(row=>row.children[2].href),['blob:3','blob:2','blob:1']);
  assert.equal(new Set(rows.map(row=>row.children[2].download)).size,3,'each file has its own name');
  assert.deepEqual(files.map(file=>file.bytes),sizes.map(size=>size+6));
});

test('the button says what it does without the look of the panel',()=>{
  const {$,sent}=open_recorder();
  $('record').onclick();
  assert.equal($('record').attributes['aria-pressed'],'true');
  assert.equal($('record').word.textContent,'Stop');
  assert.deepEqual(sent,[{record:true}]);
  // the panel around it has the class "recording" with its own padding and height, so the button must not take that name.
  assert(!/#record\.recording|\$\('record'\)\.classList/.test(read('style.css')+read('player.js')));
});
