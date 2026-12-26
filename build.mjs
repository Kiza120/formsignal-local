import { build } from 'esbuild';
import { readFile,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const result=await build({entryPoints:['ui.mjs'],bundle:true,format:'iife',platform:'browser',target:'es2022',minify:true,write:false,legalComments:'inline'});
const script=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const hash=createHash('sha256').update(script).digest('base64');
const template=await readFile('template.html','utf8');
await writeFile('index.html',template.replace('__HASH__',hash).replace('__SCRIPT__',()=>script));
