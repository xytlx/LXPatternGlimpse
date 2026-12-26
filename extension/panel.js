'use strict';
const $ = id => document.getElementById(id);
const preference = 'LXPatternGlimpse.lang';
let locale = 'en';
try { locale = LXPatterns.language(localStorage.getItem(preference)); } catch {}
const t = (key,n) => LXMessages[locale][key].replace('{n}',n);
const paths = {
  find:'M17 10A7 7 0 1 1 3 10a7 7 0 0 1 14 0ZM15 15l6 6',
  clear:'M6 6l12 12M18 6 6 18', prev:'m6 15 6-6 6 6', next:'m6 9 6 6 6-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-13-3a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  sample:'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h5',
  paste:'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h5',
  open:'M3 17V5h7l2 3h9v3M3 20l3-9h16l-3 9z',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  privacy:'M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8 12l3 3 5-6',
  pattern:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M7 12h2l2-4 3 8 2-4h2'
};
function icon(key) {
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
}
function translate(root=document) {
  root.querySelectorAll('[data-t]').forEach(el=>{el.textContent=t(el.dataset.t);});
  root.querySelectorAll('[data-label]').forEach(el=>{
    el.title=t(el.dataset.label);
    el.setAttribute('aria-label',el.title);
  });
  root.querySelectorAll('[data-icon]').forEach(el=>{el.innerHTML=icon(el.dataset.icon);});
}
function createFinder(client) {
  const popup = document.body.classList.contains('popup');
  document.querySelector('header').innerHTML =
    '<div class="brand"><img width="38" height="38" alt="" src="'+(popup?'48.png':$('appIcon').href)+'">LXPatternGlimpse</div>'+
    (popup?'':'<button id="help">'+icon('help')+'<span data-t="help"></span></button>')+
    '<div class="languages"><button id="en" lang="en">English</button><button id="zh" lang="zh-CN">简体中文</button></div>';
  const modes = {prefix:'A··', suffix:'··Z', digits:'123', wild:'*?'};
  const prompts = {prefix:'HX-', suffix:'01', digits:'4', wild:'HX-4??'};
  document.querySelector('aside').innerHTML =
    '<h2>'+icon('pattern')+'<span data-t="title"></span></h2>'+
    '<div role="group" class="modes" data-label="mode">'+Object.entries(modes).map(([key,sign])=>
      '<button id="'+key+'"><b aria-hidden="true">'+sign+'</b><span data-t="'+key+'"></span></button>').join('')+'</div>'+
    '<div class="field"><input id="query" spellcheck="false" autocomplete="off" maxlength="130" data-label="query">'+
      '<button id="clear" data-label="clear">'+icon('clear')+'</button>'+
      '<button id="sensitive" aria-pressed="false" data-label="sensitive">Aa</button></div>'+
    '<div class="hint" id="hint"></div>'+
    '<button class="primary" id="find">'+icon('find')+'<span data-t="find"></span></button>'+
    '<div class="nav"><strong data-t="results"></strong><output id="count" aria-live="polite"></output>'+
    '<button id="prev" data-label="prev">'+icon('prev')+'</button><button id="next" data-label="next">'+icon('next')+'</button></div>'+
    '<div id="message" role="status"></div>'+
    (popup?'<div class="scope" data-t="scope"></div>':
      '<div id="matches"></div><button id="export" data-label="exportHelp">'+icon('export')+'<span data-t="export"></span></button>');
  let mode='wild', index=0, total=0, status='', dirty=true, locked=false;
  const input=$('query');
  const options = () => ({ mode,query:input.value.trim(),sensitive:mode!=='digits' && $('sensitive').getAttribute('aria-pressed')==='true' });

  function draw() {
    for (const key of Object.keys(modes)) $(key).setAttribute('aria-pressed',String(mode===key));
    input.placeholder=prompts[mode];
    input.inputMode=mode==='digits'?'numeric':'text';
    $('hint').textContent=t('hint'+mode);
    $('sensitive').hidden=mode==='digits';
    $('clear').disabled=!input.value || locked;
    $('find').disabled=locked || status==='searching';
    $('prev').disabled=$('next').disabled=total<2;
    $('count').textContent=(total?index+1:0)+' / '+total;
    $('message').textContent=status?t(status):popup?t('keys'):total?'':t('idle');
    $('message').classList.toggle('warning',!!status && status!=='searching');
    if (!popup) $('export').disabled=!total;
  }
  function receive(result) {
    total=result.total||0;
    index=0;
    status=result.error || (result.partial?'partial':total?'':'none');
    dirty=!!result.error;
    draw();
    client.show?.(index);
  }
  function reset() {
    if (locked) return;
    client.clear();
    total=index=0;
    dirty=true;
    status='';
    draw();
  }
  function search() {
    if (locked) return;
    reset();
    const rule = options();
    const failure = LXPatterns.validate(rule);
    if (failure) {
      input.focus();
      return receive({error:failure});
    }
    status='searching';
    draw();
    client.search(rule);
  }
  function jump(i) {
    if (!total) return;
    index=(i+total)%total;
    client.move(index);
    draw();
  }
  function setLanguage(value, save=false) {
    locale=LXPatterns.language(value);
    document.documentElement.lang=locale;
    document.title='LXPatternGlimpse · '+t(popup?'title':'localTitle');
    $('en').setAttribute('aria-pressed',String(locale==='en'));
    $('zh').setAttribute('aria-pressed',String(locale==='zh-CN'));
    translate();
    if (save) { try { localStorage.setItem(preference,locale); } catch {} }
    draw();
    client.translate?.(index);
  }
  $('en').onclick=()=>setLanguage('en',true);
  $('zh').onclick=()=>setLanguage('zh-CN',true);
  window.addEventListener('storage',e=>{if (e.key===preference) setLanguage(e.newValue);});
  for (const key of Object.keys(modes)) $(key).onclick=()=>{
    if (mode!==key) {
      mode=key;
      reset();
    }
    input.focus();
    input.select();
  };
  $('sensitive').onclick=()=>{
    $('sensitive').setAttribute('aria-pressed',String(!options().sensitive));
    reset();
    input.focus();
  };
  $('clear').onclick=()=>{input.value='';reset();input.focus();};
  $('find').onclick=()=>{search();input.focus();};
  $('next').onclick=()=>jump(index+1);
  $('prev').onclick=()=>jump(index-1);
  input.oninput=reset;
  input.onkeydown=e=>{
    if (e.isComposing) return;
    if (e.key==='Enter') {
      e.preventDefault();
      if (dirty || !total) search();
      else jump(index+(e.shiftKey?-1:1));
    } else if (e.key==='Escape') $('clear').click();
  };
  setLanguage(locale);
  return {receive, jump, search, reset, options,
    sample() {
      input.value=prompts.wild;
      mode='wild';
      $('sensitive').setAttribute('aria-pressed','false');
      search();
    },
    lock(value) { locked=value; draw(); }
  };
}
