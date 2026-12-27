'use strict';

// put the page and the files it uses in dist/site, ready for any host of plain web pages: node deploy/site.cjs
const fs=require('node:fs'), path=require('node:path');
const {folders,read_source,clip_names}=require('#paths'), settings=require('#settings');

// the page, every script and style it names and the sounds it fetches later, as they lie below src.
function page_files() {
  const used=[...read_source('index.html').matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^":]+)"/g)].map(([,name])=>name);
  return ['index.html','404.html',...new Set(used),...clip_names().map(name=>'clips/'+name)];
}

function build_site() {
  const out=path.join(folders.dist,settings.site_name);
  fs.rmSync(out,{recursive:true,force:true});
  let total=0;

  for(const name of page_files()) {
    const from=path.join(folders.source,name), to=path.join(out,name), {size}=fs.statSync(from);

    if (size>settings.largest_site_file) {
      throw new Error(name+' is larger than some hosts take');
    }

    fs.mkdirSync(path.dirname(to),{recursive:true});
    fs.copyFileSync(from,to);
    total+=size;
  }

  console.log('built dist/'+settings.site_name+': '+page_files().length+' files, '+Math.round(total/1e6)+' MB');
}

module.exports={page_files};

if (require.main===module) {
  build_site();
}
