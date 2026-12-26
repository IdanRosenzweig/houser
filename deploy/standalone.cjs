'use strict';

// put all of houser in one file, dist/houser.html: node deploy/standalone.cjs
//
// the files go in as they are, without a transpiler: the AudioWorklet and the export worker both rely on exact function source.
const fs=require('node:fs'), path=require('node:path');
const {folders,read_source,script_names,clip_names}=require('#paths'), settings=require('#settings');

const source=file=>read_source(path.posix.basename(file)).trim();

function inline_script(file) {
  const code=source(file);

  if (/<\/script/i.test(code)) {
    throw new Error('unexpected script end in '+file);
  }

  return '<script>\n'+code+'\n</script>';
}

function standalone_page() {
  const scripts=[];
  let page=source('index.html');
  page=page.replace(/<link rel="stylesheet" href="([^"]+)">/,(_,file)=>'<style>\n'+source(file)+'\n</style>');

  page=page.replace(/\s*<script defer src="([^"]+)"><\/script>/g,(_,file)=>{
    scripts.push(inline_script(file));
    return '';
  });

  if (scripts.length!==script_names().length) {
    throw new Error('index.html does not name every script in src');
  }

  // the sounds too, before the last script, which opens the page. there is nothing to fetch them from later.
  scripts.splice(-1,0,...clip_names().map(inline_script));
  return page.replace('</body>',()=>scripts.join('\n')+'\n</body>')+'\n';
}

function build_standalone() {
  const file=path.join(folders.dist,settings.standalone_name);
  fs.mkdirSync(folders.dist,{recursive:true});
  // removed first, so that a file system that ignores case takes the new name.
  fs.rmSync(file,{force:true});
  fs.writeFileSync(file,standalone_page());
  console.log('built dist/'+settings.standalone_name);
}

module.exports={standalone_page};

if (require.main===module) {
  build_standalone();
}
