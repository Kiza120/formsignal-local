import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {audit,MAX_BYTES} from './core.mjs';
async function main(){
  const args=process.argv.slice(2);if(args.length===0||args.includes('--help')){console.log('Usage: node cli.mjs <local-html-file> [--gate]\n--gate returns 2 on error findings, 0 otherwise; invalid input returns 1.');return;}
  if(args.length>2||(args.length===2&&args[1]!=='--gate')||args[0].startsWith('-'))throw Error('Invalid arguments. Use --help.');
  const f=await open(args[0],constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));let buf;
  try{const st=await f.stat();if(!st.isFile()||st.size>MAX_BYTES)throw Error('Expected a regular HTML file no larger than 1 MB.');
    buf=Buffer.alloc(MAX_BYTES+1);let offset=0;while(offset<buf.length){const got=await f.read(buf,offset,buf.length-offset,null);if(!got.bytesRead)break;offset+=got.bytesRead;}if(offset>MAX_BYTES)throw Error('HTML exceeds 1 MB limit.');buf=buf.subarray(0,offset);
  }finally{await f.close();}
  const report=audit(buf.toString('utf8'));console.log(JSON.stringify(report,null,2));if(args.includes('--gate')&&report.summary.errors)process.exitCode=2;
}
main().catch(e=>{console.error('FormSignal: '+(e.code?'Unable to read the requested local file.':e.message));process.exitCode=1;});
