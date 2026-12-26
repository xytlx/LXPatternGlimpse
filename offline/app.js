'use strict';
const times = ['20:10','20:28','20:47','21:06','21:35','21:52','22:14','22:33','22:50','23:09'];
let kind='sample', docs=[], hits=[], report, selected=0, notice='', draftError='';
let loading=false;
const make = (tag, content, className) => {
  const node=document.createElement(tag);
  if (content!==undefined) node.textContent=content;
  if (className) node.className=className;
  return node;
};

function sample() {
  return [{name:'meridian.txt',lang:locale,text:times.map((time,i)=>time+'\t'+t('entry'+i)).join('\n')}];
}
function drawSources() {
  $('cover').hidden=kind!=='sample';
  $('sourceBar').hidden=kind==='sample';
  $('source').replaceChildren();
  docs.forEach(({name},i)=>{
    const item=make('option',kind==='paste'?t('pasted'):(i+1)+' · '+name);
    item.value=i;
    $('source').append(item);
  });
  $('source').value=selected;
  $('source').title=docs[selected].name;
  $('batch').textContent=docs.length>1?t('batch',docs.length):'';
  for (const id of ['sample','paste','open']) $(id).setAttribute('aria-pressed',String(kind===id));
  $('notice').textContent=notice?t(notice):'';
  $('draftError').textContent=draftError?t(draftError):'';
}
function drawDocument() {
  const doc=$('document');
  const text=docs[selected].text;
  const relevant=hits.map((hit,n)=>({...hit,n})).filter(hit=>hit.doc===selected);
  let pointer=0;
  function highlighted(parent, start, end) {
    let pos=start;
    while (pointer<relevant.length && relevant[pointer].start<end) {
      const h=relevant[pointer++];
      parent.append(text.slice(pos,h.start));
      const mark=make('mark',text.slice(h.start,h.end));
      mark.id='mark'+h.n;
      parent.append(mark);
      pos=h.end;
    }
    parent.append(text.slice(pos,end));
  }
  doc.replaceChildren();
  doc.classList.toggle('log',kind==='sample');
  if (kind==='sample') {
    const head=make('div',undefined,'row columnNames');
    head.append(make('span',t('time')),make('span',t('event')));
    doc.append(head);
    let pos=0;
    for (const line of text.split('\n')) {
      const row=make('div',undefined,'row');
      const time=make('time'),body=make('span');
      body.lang=docs[0].lang;
      highlighted(time,pos,pos+5);
      highlighted(body,pos+6,pos+line.length);
      row.append(time,body);
      doc.append(row);
      pos+=line.length+1;
    }
  } else highlighted(doc,0,text.length);
  $('map').replaceChildren();
  relevant.forEach(h=>{
    const tick=make('i');
    tick.style.top=(h.start/Math.max(text.length,1)*99)+'%';
    tick.id='tick'+h.n;
    $('map').append(tick);
  });
  doc.scrollTop=0;
}
function drawList() {
  const fragment=document.createDocumentFragment();
  report?.matches.forEach((row,i)=>{
    const button=make('button');
    button.id='hit'+i;
    button.title=t('matchesAt',i+1);
    const pos=make('span',String(i+1).padStart(2,'0'),'number');
    const file=docs.length>1 ? row.source+' · '+row.file+' / ' : '';
    const location=make('small',file+t('line',row.line));
    location.title=location.textContent;
    const value=make('b',row.text.slice(0,96));
    button.append(pos,value,location);
    button.onclick=()=>finder.jump(i);
    fragment.append(button);
  });
  $('matches').replaceChildren(fragment);
}
function bringIntoView(container,node) {
  const p=container.getBoundingClientRect(),r=node.getBoundingClientRect();
  if (r.top<p.top+4 || r.bottom>p.bottom-4)
    container.scrollTop+=r.top-p.top-Math.max(8,(p.height-r.height)/2);
}
function show(i) {
  document.querySelectorAll('[aria-current]').forEach(el=>el.removeAttribute('aria-current'));
  if (!hits.length) return;
  if (selected!==hits[i].doc) {
    selected=hits[i].doc;
    drawSources();
    drawDocument();
  }
  for (const id of ['mark','tick','hit']) $(id+i).setAttribute('aria-current','true');
  bringIntoView($('document'),$('mark'+i));
  bringIntoView($('matches'),$('hit'+i));
}
function scanDocs(rule) {
  const result=LXPatterns.scan(docs.map(x=>x.text),rule);
  hits=result.hits;
  report=LXPatterns.exportData(docs,hits,rule,result.partial);
  drawDocument();
  drawList();
  return {total:hits.length,partial:result.partial};
}
docs=sample();
const finder=createFinder({
  search(rule) { finder.receive(scanDocs(rule)); },
  move:show,show,
  clear() {
    hits=[]; report=null;
    drawDocument(); drawList();
  },
  translate(index) {
    const scroll=$('document').scrollTop;
    const listTop=$('matches').scrollTop;
    if (kind==='sample') {
      const next=sample();
      if (report) {
        // Keep the example in its previous language if translation would
        // remove a searched word or move the user to a different result.
        const rule={query:report.query,mode:report.mode,sensitive:report.sensitive};
        const candidate=LXPatterns.scan([next[0].text],rule);
        const preview=LXPatterns.exportData(next,candidate.hits,rule,candidate.partial);
        if (preview.matches.length===hits.length && preview.matches.every((m,i)=>
          m.text===report.matches[i].text && m.line===report.matches[i].line)) {
          docs=next; hits=candidate.hits; report=preview;
        }
      } else docs=next;
    }
    drawSources(); drawDocument(); drawList();
    $('document').scrollTop=scroll;
    $('matches').scrollTop=listTop;
    if (hits[index]?.doc===selected) show(index);
    $('draft').placeholder=t('draft');
  }
});

function changeSource(type,items) {
  kind=type; docs=items; selected=0; notice='';
  drawSources();
  if (kind==='sample') finder.sample();
  else if ($('query').value.trim()) finder.search();
  else finder.reset();
}
$('sample').onclick=()=>changeSource('sample',sample());
$('source').onchange=()=>{
  selected=Number($('source').value);
  $('source').title=docs[selected].name;
  const first=hits.findIndex(h=>h.doc===selected);
  drawDocument();
  if (first>=0) finder.jump(first);
};
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=()=>$('guide').close();
$('paste').onclick=()=>{
  draftError=''; $('draftError').textContent='';
  $('editor').showModal(); $('draft').focus();
};
$('cancel').onclick=()=>$('editor').close();
$('apply').onclick=()=>{
  const text=$('draft').value;
  draftError=text.length>LXPatterns.maxChars?'tooBig':text.trim()?'':'blank';
  if (draftError) {
    $('draftError').textContent=t(draftError);
    return;
  }
  $('editor').close();
  changeSource('paste',[{name:'text.txt',text}]);
};
$('open').onclick=()=>$('files').click();
$('files').onchange=async()=>{
  const files=Array.from($('files').files);
  $('files').value='';
  if (!files.length || loading) return;
  loading=true;
  for (const id of ['open','paste','sample']) $(id).disabled=true;
  notice='importing';
  drawSources();
  try {
    if (files.length>20 || files.reduce((n,f)=>n+f.size,0)>4000000) throw Error('tooBig');
    const next=[];
    let length=0;
    const decoder=new TextDecoder('utf-8',{fatal:true});
    for (const file of files) {
      const text=decoder.decode(await file.arrayBuffer());
      if (text.includes('\0')) throw Error('badFile');
      length+=text.length;
      if (length>LXPatterns.maxChars) throw Error('tooBig');
      next.push({name:file.name,text});
    }
    if (!next.some(doc=>doc.text.trim())) throw Error('blank');
    changeSource('open',next);
  } catch (e) {
    notice=['tooBig','blank'].includes(e.message)?e.message:'badFile';
    drawSources();
  } finally {
    loading=false;
    for (const id of ['open','paste','sample']) $(id).disabled=false;
  }
};
$('export').onclick=()=>{
  if (!report?.matches.length) return;
  const blob=new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=make('a');
  a.href=url; a.download='LXPatternGlimpse.json'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
};
finder.sample();
