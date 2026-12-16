import { fields, decide, type Selections } from "@/lib/enterpriseTrialReview";

/** Static handoff markup only; user text is assigned with textContent, never HTML. */
export function mountWorksheet(root: HTMLElement) {
  // All IDs and listeners are scoped to this worksheet, not the invitation or AVS.
  const $ = (id: string) => root.querySelector<HTMLElement>(`#${id}`) as HTMLElement & HTMLInputElement & HTMLSelectElement;
  let unsaved = false;
const keys=['group','plan','alt','source'],notes=['rating','right','missing','final','signal','date'];
function build(id,p){$(id).innerHTML=fields.map(([q,...opts],i)=>'<label>'+q+'<select id="'+p+i+'">'+opts.map(o=>'<option>'+o+'</option>').join('')+'</select></label>').join('')}
build('inputs','a');build('changes','b');
const read=p=>fields.map((_,i)=>$(p+i).selectedIndex) as Selections,set=(p,v)=>v.forEach((x,i)=>$(p+i).selectedIndex=x),lines=ids=>ids.map(k=>($(k).parentElement?.firstChild?.textContent ?? '')+'\n'+($(k).value.trim()||'Open')).join('\n\n');
let original: Selections;
function explain(x: Selections){return decide(x).join('\n\n')+'\n\n'+x.map((v,i)=>fields[i][0]+' '+fields[i][v+1]).join('\n')}
function compare(){let x=read('b'),delta=x.map((v,i)=>v===original[i]?'':fields[i][original[i]+1]+' → '+fields[i][v+1]).filter(Boolean);
$('new').textContent=(delta.length?(decide(x)[0]===decide(original)[0]?'Same recommendation':'Recommendation changed')+'\n'+delta.join('\n'):'Original inputs')+'\n\n'+explain(x);$('brief').hidden=true;score('B',delta.length?x:null)}
const reset = () => {set('b',original);compare()};
$('reset').onclick=reset;
$('run').onclick=()=>{if(!$('confirm').checked||keys.some(k=>!$(k).value.trim())){$('warning').textContent='Complete the four written answers and confirm the checklist. You can mark an assumption as unknown.';return}
$('warning').textContent='';original=read('a');score('A',original);$('base').textContent=explain(original);$('result').hidden=false;reset();$('result').scrollIntoView()};
$('demo').onclick=()=>{if((read('a').some(Boolean)||keys.some(k=>$(k).value)||historyScores.size||notes.slice(1).some(k=>$(k).value))&&!confirm('Replace this review and its ratings with the example? Cancel to save your work first.'))return;historyScores.clear();$('exception').value='';dirty();keys.forEach((k,i)=>$(k).value=['Finance team reviewing supplier invoices','Expand our AI search content to attract finance teams.','More trials come in while current buyers put deployment on hold because they lack staff.','Sample · On day 10, four colleagues had each reviewed invoices twice. The finance lead confirmed faster approvals and a shortage of implementation staff. Both owners can meet Friday.'][i]);set('a',[2,1,1,1]);notes.forEach(k=>$(k).value='');$('rating').selectedIndex=0;$('result').hidden=true;$('confirm').checked=false;dirty();$('inputs').scrollIntoView()};
function download(name: string, text: string) { downloadText(name + '.txt', text); }

const historyScores=new Map<string, { n: number; title: string; kind: string; x: Selections }>()
function score(id: string,x: Selections | null){
 const box=$('score'+id);box.innerHTML='';if(!x)return
 const key=id+x.join(''),title=decide(x)[0],label=document.createElement('label'),sel=document.createElement('select')
 label.textContent=id==='A'?'How useful is this recommendation?':'How useful is the answer with your changes?'
 sel.setAttribute('aria-label', label.textContent);
 ;['Skip rating','1 · Would lead me astray','2 · Missed important context','3 · Useful but familiar','4 · Clarified my next step','5 · Changed my decision for the better'].forEach(t=>sel.add(new Option(t,t)))
 sel.selectedIndex=historyScores.get(key)?.n||0
 sel.onchange=()=>{if(sel.selectedIndex)historyScores.set(key,{n:sel.selectedIndex,title,kind:id==='A'?'Original':'Exception',x});else historyScores.delete(key);dirty()}
 label.append(sel);box.append(label)
}
function ratings(priv){return [...historyScores.values()].map((r,i)=>(i+1)+'. '+r.kind+' · '+r.title+' · '+r.n+'/5'+(priv?'\n'+r.x.map((v,i)=>fields[i][v+1]).join(' / '):'')).join('\n')||'No ratings yet'}
function feedback(){return 'ValueTempo reader feedback v0.5.7\n1 = would lead me astray · 5 = changed my decision for the better\n'+ratings(false)+'\n\n'+lines(notes.slice(0,3))}
function record(){return ['ValueTempo v0.5.7 · Private review',lines(keys),read('a').map((v,i)=>fields[i][0]+' '+fields[i][v+1]).join('\n'),$('confirm').checked?'Checklist confirmed':'Checklist pending',$('result').hidden?'Recommendation pending':['Original', $('base').textContent,'What if?', $('new').textContent].join('\n'),lines(['exception']),ratings(true),lines(notes)].join('\n\n')}
function warn(e: BeforeUnloadEvent){e.preventDefault();e.returnValue=''}
function dirty(){unsaved = true; window.addEventListener('beforeunload',warn);$('done').hidden=true;$('brief').hidden=true;$('status').textContent='Unsaved changes. Save before closing.';$('preview').textContent=feedback()}
root.addEventListener('input',dirty)
$('changes').onchange=()=>{compare();dirty()}
for(const k of ['run','reset'])$(k).addEventListener('click',dirty)
$('make').onclick=()=>{$('out').textContent=record();$('brief').hidden=false;$('brief').scrollIntoView()}
$('feedback').onclick=()=>download('VT-feedback',feedback())
$('save').onclick=$('local').onclick=()=>{download('VT-private-review',record());$('status').textContent='Check your Downloads folder before closing.';$('done').hidden=false}
$('done').onclick=()=>{unsaved = false; window.removeEventListener('beforeunload',warn);$('status').textContent='Local copy confirmed. Nothing sent.';$('done').hidden=true}
const invalidate = (e: Event) =>{$('brief').hidden=true;if(keys.includes((e.target as HTMLElement).id)||/^a\d/.test((e.target as HTMLElement).id)||(e.target as HTMLElement).id==='confirm'){$('result').hidden=true;if((e.target as HTMLElement).id!=='confirm')$('confirm').checked=false}};

  $('print').onclick = () => window.print();
  root.addEventListener('input', invalidate);
  const leave = (event: MouseEvent) => {
    const link = (event.target as Element).closest('a');
    if (unsaved && link && !link.hasAttribute('download') && !window.confirm('Leave this review without saving? Cancel to save your work first.')) {
      event.preventDefault(); event.stopPropagation();
    }
  };
  document.addEventListener('click', leave, true);
  return () => {
    root.removeEventListener('input', dirty);
    root.removeEventListener('input', invalidate);
    document.removeEventListener('click', leave, true);
    window.removeEventListener('beforeunload', warn);
    for (const k of ['run', 'reset']) $(k).removeEventListener('click', dirty);
    root.querySelectorAll<HTMLElement>('button, select, input, textarea, #changes').forEach(el => {
      el.onclick = null; el.onchange = null;
    });
  };
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
