'use strict';
// Bundle the player from its source files without a JS transpiler. The
// AudioWorklet and export worker both rely on exact function source.
const fs=require('node:fs');
const path=require('node:path');
const source=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8').trim();
let html=source('index.html');
const scripts=[];
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/,(_,file)=>'<style>\n'+source(file)+'\n</style>');
html=html.replace(/\s*<script defer src="([^"]+)"><\/script>/g,(_,file)=>{
  const js=source(file);
  if(/<\/script/i.test(js)) throw new Error('Unexpected script end in '+file);
  scripts.push('<script>\n'+js+'\n</script>');
  return '';
});
if(scripts.length!==18) throw new Error('Update the script list for index.html');
html=html.replace('</body>',()=>scripts.join('\n')+'\n</body>');
const out=path.resolve(__dirname,'..','dist');
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'Houser.html'),html+'\n');
console.log('Built dist/Houser.html');
