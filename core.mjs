import { parse } from 'parse5';

export const VERSION = '0.1.0';
export const MAX_BYTES = 1_000_000;
const LIMIT_NODES = 30_000;
const MAX_FINDINGS = 2_000;
const LABELABLE = new Set(['button','input','meter','output','progress','select','textarea']);
const CONTROL = new Set(['button','input','select','textarea']);
const ROLES = new Set(['button','checkbox','radio','switch','textbox','combobox','slider','spinbutton','listbox','searchbox']);
const IGNORE = new Set(['script','style','template','noscript']);
const IDREFS = ['aria-labelledby','aria-describedby','aria-errormessage'];
const text = s => String(s ?? '').replace(/\s+/gu,' ').trim();
const tokens = s => text(s).split(/\s+/u).filter(Boolean);
const attr = (node,key) => node.attrs?.find(x=>x.name===key)?.value;
const has = (n,k)=>attr(n,k)!==undefined;
const tag = n=>n?.namespaceURI==='http://www.w3.org/1999/xhtml' ? n.tagName : undefined;
const type = n=>text(attr(n,'type')).toLowerCase();
const labelable = n=>LABELABLE.has(tag(n)) && !(tag(n)==='input' && type(n)==='hidden');
const native = n=>CONTROL.has(tag(n)) && !(tag(n)==='input' && type(n)==='hidden');
const role = n=>tokens(attr(n,'role'))[0]?.toLowerCase();
const descendants = n=>n.childNodes??[];
const SAFE_TAGS=new Set(['input','select','textarea','button','label','fieldset','legend','form','div','span','p','section','article','a','meter','output','progress','img']);
const location = n=>({ line:n.sourceCodeLocation?.startLine??null, column:n.sourceCodeLocation?.startCol??null, element:SAFE_TAGS.has(tag(n))?tag(n):'element' });
function closest(n, fn) {for(let p=n.parentNode;p;p=p.parentNode)if(fn(p))return p;return null;}
function plainText(root){
  if(!root)return '';
  let out='', stack=[root], steps=0;
  while(stack.length && steps++<LIMIT_NODES && out.length<2048){
    const n=stack.pop();
    if(n.nodeName==='#text'){out+=' '+n.value;continue;}
    if(IGNORE.has(tag(n)))continue;
    if(tag(n)==='img'&&text(attr(n,'alt'))) out+=' '+attr(n,'alt');
    const children=descendants(n); for(let j=children.length-1;j>=0;j--)stack.push(children[j]);
  }
  return text(out).slice(0,2048);
}
function tabindex(n){const raw=attr(n,'tabindex');return /^\s*[+-]?\d+\s*$/.test(raw??'')?Number(raw):null;}
function blocked(n) {
  return has(n,'hidden')||has(n,'inert')||Boolean(closest(n,p=>has(p,'hidden')||has(p,'inert')));
}
function hiddenAria(n) {
  return text(attr(n,'aria-hidden')).toLowerCase()==='true'||Boolean(closest(n,p=>text(attr(p,'aria-hidden')).toLowerCase()==='true'));
}
export function audit(html) {
  if(typeof html!=='string')throw new TypeError('HTML must be text.');
  if(new TextEncoder().encode(html).length>MAX_BYTES)throw new RangeError('HTML exceeds 1 MB limit.');
  let parseErrors=0;
  const root=parse(html,{sourceCodeLocationInfo:true,scriptingEnabled:true,onParseError:(error)=>{if(error.code!=='missing-doctype')parseErrors++;}});
  const elements=[], stack=[[root,0]];let seen=0;
  while(stack.length){
    const [n,depth]=stack.pop(); if(++seen>LIMIT_NODES)throw new RangeError('HTML exceeds 30,000 parsed nodes.');
    if(depth>256)throw new RangeError('HTML exceeds 256 levels of parsed nesting.');
    if(tag(n))elements.push(n);
    if(IGNORE.has(tag(n)))continue;
    const children=descendants(n);for(let j=children.length-1;j>=0;j--)stack.push([children[j],depth+1]);
  }
  const cache=new WeakMap();
  const readable=n=>{if(!n)return '';if(!cache.has(n))cache.set(n,plainText(n));return cache.get(n);};
  const ids=new Map();
  for(const n of elements){const id=attr(n,'id');if(id){if(!ids.has(id))ids.set(id,[]);ids.get(id).push(n);}}
  const controls=elements.filter(n=>(native(n)||ROLES.has(role(n)))&&!blocked(n)&&!(tag(n)==='input'&&type(n)==='hidden'));
  const allLabels=elements.filter(n=>tag(n)==='label'), labels=new Map(), firstLabelable=new Map(), wrapperCount=new Map();
  const findings=[],counts={error:0,review:0};
  const add=(code,severity,n,message,fix)=>{counts[severity]++;if(findings.length<MAX_FINDINGS)findings.push({code,severity,...location(n),message,fix});};
  // Explicit labels map to exactly one labelable target; wrappers choose first descendant.
  for(const n of elements){if(!labelable(n))continue;const enclosing=closest(n,p=>tag(p)==='label');if(enclosing){wrapperCount.set(enclosing,(wrapperCount.get(enclosing)??0)+1);if(!firstLabelable.has(enclosing))firstLabelable.set(enclosing,n);}}
  for(const n of allLabels){
    let target=null;const f=attr(n,'for');
    if(f!==undefined){
      const matches=ids.get(f)??[];
      if(matches.length===1 && labelable(matches[0]))target=matches[0];
      else add('LABEL_TARGET','error',n,'Label target is missing, ambiguous, or not labelable.','Use a unique control id and an exact matching label for value.');
    }else{
      target=firstLabelable.get(n)??null;
      if(!target)add('LABEL_TARGET','review',n,'Implicit label wraps no supported labelable control.','Wrap a single control, or use an explicit for/id association.');
    }
    if((wrapperCount.get(n)??0)>1)add('LABEL_MULTIPLE','error',n,'A label contains multiple labelable controls.','Associate each control with its own separate label.');
    if(target){const list=labels.get(target)??[];list.push(n);labels.set(target,list);}
  }
  for(const [id,matches] of ids){if(matches.length>1)for(const n of matches)add('DUPLICATE_ID','error',n,'An id occurs more than once in the document.','Give each element a unique id; update referring labels and ARIA attributes.');}
  const nameStats={label:0,aria:0,button:0,titleOnly:0,missing:0};
  let required=0;
  for(const n of controls){
    const ariaRefs=tokens(attr(n,'aria-labelledby'));
    let linkedName='';
    for(const key of IDREFS){
      const refs=tokens(attr(n,key)); if(!has(n,key))continue;
      if(!refs.length){add('EMPTY_ARIA_REF','review',n,key+' is empty.','Remove the unused attribute or reference an appropriate element.');continue;}
      let unresolved=false,ambiguous=false;
      for(const ref of refs){
        const m=ids.get(ref)??[];
        if(!m.length)unresolved=true;
        else if(m.length!==1)ambiguous=true;
        else if(key==='aria-labelledby'&&m[0]!==n) linkedName+=' '+(text(attr(m[0],'aria-label'))||readable(m[0]));
      }
      if(unresolved)add('ARIA_REF_MISSING','error',n,key+' references an id that is not present.','Reference a valid id in this document or remove the stale reference.');
      if(ambiguous)add('ARIA_REF_AMBIGUOUS','error',n,key+' references a duplicated id.','Make target ids unique and update the reference.');
      if(key==='aria-labelledby'&&!unresolved&&!ambiguous&&!text(linkedName))add('EMPTY_LABELLED_BY','review',n,'aria-labelledby has no directly readable text in this preflight.','Check reference text and the calculated accessible name in a live audit.');
    }
    const explicit=(labels.get(n)??[]).some(l=>readable(l).length>0);
    const aria=text(linkedName)||text(attr(n,'aria-label'));
    const intrinsic=(tag(n)==='button'&&readable(n))||(tag(n)==='input'&&type(n)==='image'&&text(attr(n,'alt')))||(tag(n)==='input'&&['submit','reset','button'].includes(type(n))&&(text(attr(n,'value'))||(['submit','reset'].includes(type(n))&&!has(n,'value'))))||(!native(n)&&role(n)==='button'&&readable(n));
    if(aria){nameStats.aria++;if(!explicit&&!intrinsic)add('VISIBLE_LABEL_REVIEW','review',n,'ARIA naming evidence found; visible labeling is not established by this static check.','Ensure everyone can identify the field; prefer a visible associated label when appropriate.');}
    else if(explicit)nameStats.label++;
    else if(intrinsic)nameStats.button++;
    else if(text(attr(n,'title'))){nameStats.titleOnly++;add('TITLE_ONLY','review',n,'Only a title attribute supplies naming evidence.','Use an explicit visible label or meaningful button content where possible.');}
    else {nameStats.missing++;add('NAME_MISSING','error',n,has(n,'placeholder')?'Placeholder present, but no supported naming evidence was found.':'No supported naming evidence found for this control.','Add an associated label, meaningful button text, or an appropriate ARIA name.');}
    const ti=tabindex(n);
    if(ti!==null&&ti>0)add('POSITIVE_TABINDEX','review',n,'Positive tabindex overrides natural keyboard order.','Prefer DOM order and tabindex 0; verify keyboard navigation in a real page.');
    if(!native(n) && ROLES.has(role(n))&&ti===null)add('CUSTOM_ROLE_FOCUS','review',n,'A custom interactive role has no tabindex attribute.','Prefer native controls; verify focus management and keyboard handlers.');
    if(hiddenAria(n)&&!has(n,'disabled')&&(native(n)||ti!==null&&ti>=0)&&!(ti!==null&&ti<0))add('HIDDEN_FOCUSABLE','error',n,'A possibly focusable control is inside an aria-hidden region.','Avoid hiding focusable elements from assistive technology; test actual focus behavior.');
    if(has(n,'required')||text(attr(n,'aria-required')).toLowerCase()==='true')required++;
    if(has(n,'required')&&text(attr(n,'aria-required')).toLowerCase()==='false')add('REQUIRED_CONFLICT','error',n,'Native required conflicts with aria-required=false.','Align native and ARIA required state.');
    if(!has(n,'required')&&text(attr(n,'aria-required')).toLowerCase()==='true'&&['input','select','textarea'].includes(tag(n)))add('ARIA_REQUIRED_ONLY','review',n,'ARIA required state does not by itself enable native form validation.','Verify intended validation and communicate requirements visibly.');
    if(ariaRefs.includes(attr(n,'id'))&&attr(n,'id'))add('SELF_LABEL_REF','review',n,'aria-labelledby references the control itself.','Verify the computed accessible name; self-reference may be intentional.');
  }
  // Radio groups grouped by HTML form ownership and literal name; no name or raw value in report.
  const groups=new Map();
  for(const n of controls){if(tag(n)!=='input'||type(n)!=='radio'||!attr(n,'name'))continue;
    let owner=closest(n,p=>tag(p)==='form');
    if(has(n,'form')){const m=ids.get(attr(n,'form'))??[];owner=m.length===1&&tag(m[0])==='form'?m[0]:null;}
    const key=owner??root;if(!groups.has(key))groups.set(key,new Map());const byName=groups.get(key),name=attr(n,'name');if(!byName.has(name))byName.set(name,[]);byName.get(name).push(n);
  }
  for(const byName of groups.values())for(const g of byName.values())if(g.length>1){
    const field=closest(g[0],p=>tag(p)==='fieldset');
    const common=field&&g.every(n=>closest(n,p=>tag(p)==='fieldset')===field);
    const legend=common&&descendants(field).find(n=>tag(n)==='legend');
    const ariaGroup=closest(g[0],p=>role(p)==='radiogroup');
    const ariaCommon=ariaGroup&&g.every(n=>closest(n,p=>role(p)==='radiogroup')===ariaGroup);
    if(!(legend&&readable(legend))&&!(ariaCommon&&(text(attr(ariaGroup,'aria-label'))||tokens(attr(ariaGroup,'aria-labelledby')).length)))add('RADIO_GROUP_REVIEW','review',g[0],'A multi-choice radio group lacks a detected shared fieldset legend or named radiogroup.','Consider a fieldset and legend; verify the group context is announced.');
  }
  findings.sort((a,b)=>(a.line??Infinity)-(b.line??Infinity)||(a.column??Infinity)-(b.column??Infinity)||a.code.localeCompare(b.code));
  return {version:VERSION,summary:{controls:controls.length,required,errors:counts.error,reviews:counts.review,parseErrors,omittedFindings:counts.error+counts.review-findings.length,naming:nameStats},findings};
}
