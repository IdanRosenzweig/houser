'use strict';

// where everything is. code asks here for a folder, or for a file by its name, so that no part has to know where another part lies.
const fs=require('node:fs'), path=require('node:path');

const root=path.resolve(__dirname,'..');
const folder=name=>path.join(root,name);
const folders={root,source:folder('src'),clips:folder(path.join('src','clips')),docs:folder('docs'),dist:folder('dist'),deploy:folder('deploy'),tools:folder('tools'),tests:folder('tests'),research:folder('research')};

// every file below a folder.
function files_in(where) {
  return fs.readdirSync(where,{withFileTypes:true}).flatMap(entry=>{
    const file=path.join(where,entry.name);
    return entry.isDirectory()?files_in(file):[file];
  });
}

// the page's files by name, wherever they are below src. two files may not share a name.
let known;

function source_files() {
  if (known) {
    return known;
  }

  known=new Map();

  for(const file of files_in(folders.source)) {
    const name=path.basename(file);

    if (known.has(name)) {
      throw new Error('two files are named '+name);
    }

    known.set(name,file);
  }

  return known;
}

function source_path(name) {
  const file=source_files().get(name);

  if (!file) {
    throw new Error('there is no '+name+' in src');
  }

  return file;
}

const read_source=name=>fs.readFileSync(source_path(name),'utf8');

// the packed voices and instruments. the page does not name them: it fetches each when it needs it.
const is_clips=file=>path.dirname(file)===folders.clips;
const names_where=wanted=>[...source_files()].filter(([name,file])=>name.endsWith('.js') && wanted(file)).map(([name])=>name).sort();
const clip_names=()=>names_where(is_clips);

// the names of the scripts the page opens with.
const script_names=()=>names_where(file=>!is_clips(file));

module.exports={folders,files_in,source_path,read_source,script_names,clip_names};
