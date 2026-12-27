'use strict';

// the player's single-key shortcuts must leave typing alone.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {read_source:read}=require('#paths');

test('no shortcut listens to the keys typed into a field',()=>{
  const player=read('player.js');
  const fields=player.match(/const key_fields='([^']+)'/)[1].split(',');
  assert.match(player,/event\.target\.closest\(key_fields\)/);

  const used=new Set([...read('index.html').matchAll(/<(input|select|textarea)\b/g)].map(found=>found[1]));
  assert.ok(used.has('textarea'),'the page has a text box');

  for(const tag of used) {
    assert.ok(fields.includes(tag),'the keys of a '+tag+' are its own');
  }
});
