import {audit,MAX_BYTES} from './core.mjs';
import samples from './samples.json';
const el=id=>document.getElementById(id);
let report=null,revision=0;
function status(message,error=false){el('status').textContent=message;el('status').classList.toggle('error',error);}
function node(name,cls,content){const x=document.createElement(name);if(cls)x.className=cls;if(content!==undefined)x.textContent=String(content);return x;}
function resetReport(){report=null;el('results').hidden=true;el('export').disabled=true;el('list').replaceChildren();el('bars').replaceChildren();}
function goLine(line,column){
  const area=el('markup');const lines=area.value.split('\n');let pos=0;
  for(let i=0;i<Math.min(lines.length,Math.max(0,line-1));i++)pos+=lines[i].length+1;
  pos+=Math.max(0,(column??1)-1);area.focus();area.setSelectionRange(pos,Math.min(area.value.length,pos+1));
}
function renderFindings(){
  const target=el('list');target.replaceChildren();if(!report)return;
  const filter=el('filter').value;
  const fs=report.findings.filter(f=>filter==='all'||f.severity===filter);
  el('visible-count').textContent=fs.length+' displayed'+(report.summary.omittedFindings?' (report capped)':'');
  if(!fs.length)target.append(node('p','empty',report.findings.length?'No findings match this filter.':'No configured findings. Continue with a live accessibility audit.'));
  for(const f of fs){
    const row=node('article','finding');
    const left=node('div','');
    left.append(node('span','badge '+f.severity,f.severity==='error'?'ERROR':'REVIEW'),node('span','loc','Line '+(f.line??'?')+' · '+f.element));
    const details=node('div','');details.append(node('h3','',f.code.replaceAll('_',' ')),node('p','',f.message),node('p','fix','Suggested check: '+f.fix));
    row.append(left,details);if(f.line){const b=node('button','locbtn','Go to line');b.type='button';b.setAttribute('aria-label','Go to source line '+f.line+' for '+f.code);b.addEventListener('click',()=>goLine(f.line,f.column));row.append(b);}target.append(row);
  }
}
function render(){
  const s=report.summary;for(const k of ['controls','errors','reviews','required'])el(k).textContent=s[k];
  el('bars').replaceChildren();
  const bars=[['Associated label','label',''],['ARIA naming','aria',''],['Button text/default/alt','button',''],['Title only','titleOnly','warn'],['No detected name','missing','err']];
  for(const [label,key,kind] of bars){
    const box=node('div',''), head=node('div','barhead'),track=node('div','track'),fill=node('span',kind);
    head.append(node('span','',label),node('strong','',s.naming[key]));fill.style.width=(s.controls?100*s.naming[key]/s.controls:0)+'%';track.append(fill);box.append(head,track);el('bars').append(box);
  }
  el('scope').textContent=s.parseErrors+' parser recovery warning(s). '+(s.omittedFindings?s.omittedFindings+' findings omitted by display cap. ':'')+'Hidden and inert subtrees, scripts, templates and non-form content are outside the control check.';
  el('filter').value='all';el('results').hidden=false;el('export').disabled=false;renderFindings();
  status('Preflight complete · '+s.errors+' error finding(s) · '+s.reviews+' review finding(s).');
}
function run(){resetReport();try{report=audit(el('markup').value);render();}catch(e){status(e.message||'Unable to audit input.',true);}}
function example(key){revision++;el('file').value='';el('markup').value=samples[key];run();}
el('broken').addEventListener('click',()=>example('broken'));
el('clean').addEventListener('click',()=>example('clean'));
el('clear').addEventListener('click',()=>{revision++;el('markup').value='';el('file').value='';resetReport();status('Cleared local source and findings.');});
el('markup').addEventListener('input',()=>{revision++;resetReport();status('Source changed — run preflight again.');});
el('file').addEventListener('change',async()=>{const f=el('file').files[0],ticket=++revision;if(!f)return;el('file').value='';resetReport();if(f.size>MAX_BYTES){el('markup').value='';status('HTML exceeds 1 MB limit.',true);return;}try{const source=await f.text();if(ticket!==revision)return;el('markup').value=source;run();}catch{if(ticket===revision){el('markup').value='';status('Unable to read local file.',true);}}});
el('run').addEventListener('click',()=>{revision++;run();});el('filter').addEventListener('change',renderFindings);
el('export').addEventListener('click',()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));const a=node('a','');a.href=url;a.download='formsignal-report.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
