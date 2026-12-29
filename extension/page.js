(() => {
  'use strict';
  const api = globalThis.LXPatterns;
  const excluded = [
    'script','style','noscript','template','form','input','textarea','select','button','option',
    'output','datalist','iframe','object','embed','canvas','svg','video','audio',
    '[contenteditable]','[inert]','[hidden]','[aria-hidden="true"]','[aria-multiline]',
    '[role="textbox"]','[role="searchbox"]','[role="combobox"]','[role="spinbutton"]',
    '[autocomplete]','[data-private]','[data-sensitive]'
  ].join(',');

  // A block is one searchable string with offsets back into the original text nodes.
  // Stop at barriers instead of silently joining unrelated words across skipped subtrees.
  async function readBlocks(cancelled) {
    const blocks = [];
    let parts = [], size = 0, total = 0, visited = 0;
    function finish() {
      if (size) blocks.push({parts,text:parts.map(p=>p.node.data).join('')});
      parts = []; size = 0;
    }
    const stack = [{node:document.body}];
    while (stack.length) {
      const {node,leave} = stack.pop();
      if (leave) { finish(); continue; }
      if (++visited > 24000) throw Error('longPage');
      if (visited % 600 === 0) {
        await new Promise(resolve => setTimeout(resolve,0));
        if (cancelled()) return [];
      }
      if (node.nodeType === Node.TEXT_NODE) {
        const len = node.length;
        total += len;
        if (total > api.maxChars) throw Error('longPage');
        if (len) { parts.push({node,start:size}); size += len; }
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      if (node.matches(excluded) || node.isContentEditable || node.tagName === 'BR') {
        finish(); continue;
      }
      const css = getComputedStyle(node);
      if (css.display === 'none' || css.visibility !== 'visible' || css.opacity === '0' ||
          css.contentVisibility === 'hidden' || css.webkitTextSecurity && css.webkitTextSecurity !== 'none') {
        finish(); continue;
      }
      if (css.display !== 'inline' && css.display !== 'contents') {
        finish(); stack.push({leave:true});
      }
      if (node.childNodes.length + visited > 24000) throw Error('longPage');
      for (let child=node.lastChild;child;child=child.previousSibling) {
        if (node.matches('details:not([open])') && child.nodeName !== 'SUMMARY') continue;
        stack.push({node:child});
      }
    }
    finish();
    return blocks;
  }

  function rangeFor(block, start, end) {
    function locate(index) {
      let lo=0, hi=block.parts.length;
      while (lo+1 < hi) {
        const mid = (lo+hi) >> 1;
        if (block.parts[mid].start <= index) lo=mid;
        else hi=mid;
      }
      return block.parts[lo];
    }
    const a=locate(start), b=locate(end-1);
    const range = new Range();
    range.setStart(a.node,start-a.start);
    range.setEnd(b.node,end-b.start);
    return range;
  }

  function attach(port) {
    if (port.name !== 'LXPatternGlimpse') return;
    chrome.runtime.onConnect.removeListener(attach);
    let revision = 0, ranges = [], sheet;
    const names = ['lxpg-all','lxpg-current'];
    const previous = names.map(k=>CSS.highlights.get(k));
    function invalidate() {
      if (!watching) return;
      reset();
      port.postMessage({error:'changed'});
    }
    let watching=false;
    const observer = new MutationObserver(invalidate);
    function reset() {
      revision++;
      watching=false;
      observer.disconnect();
      ranges = [];
      if (!sheet) return;
      names.forEach((k,i)=>previous[i] ? CSS.highlights.set(k,previous[i]) : CSS.highlights.delete(k));
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s=>s!==sheet);
      sheet = null;
    }
    function focus(index) {
      const range = ranges[index];
      if (!range) return;
      const active = new Highlight(range);
      active.priority = 2;
      CSS.highlights.set(names[1],active);
      const el = range.startContainer.parentElement;
      // Scrolling just the element can leave a hit clipped inside a long code block.
      for (let box=el;box && box!==document.body;box=box.parentElement) {
        if (box.scrollHeight<=box.clientHeight && box.scrollWidth<=box.clientWidth) continue;
        const style=getComputedStyle(box);
        const area=box.getBoundingClientRect();
        const hit=range.getClientRects()[0];
        if (!hit) break;
        if (/auto|scroll/.test(style.overflowY) && (hit.top<area.top || hit.bottom>area.bottom))
          box.scrollTop+=hit.top-area.top-box.clientHeight/2;
        if (/auto|scroll/.test(style.overflowX) && (hit.left<area.left || hit.right>area.right))
          box.scrollLeft+=hit.left-area.left-box.clientWidth/2;
      }
      el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      const rect = range.getBoundingClientRect();
      if (rect.top < 48 || rect.bottom > innerHeight-48)
        window.scrollBy({top:rect.top-innerHeight/2,behavior:'instant'});
    }
    async function receive({action,options,index}) {
      if (action === 'move') return focus(index);
      reset();
      if (action !== 'search') return;
      const run = revision;
      try {
        if (!document.body || document.designMode === 'on' || !['text/html','application/xhtml+xml'].includes(document.contentType))
          throw Error('restricted');
        watching=true;
        observer.observe(document.documentElement,{
          subtree:true,childList:true,characterData:true,attributes:true,
          attributeFilter:['contenteditable','role','hidden','aria-hidden','aria-multiline','inert',
            'autocomplete','data-sensitive','data-private','open']
        });
        const blocks = await readBlocks(()=>run!==revision);
        if (revision !== run) return;
        const {hits,partial} = api.scan(blocks.map(b=>b.text),options);
        ranges = hits.map(h=>rangeFor(blocks[h.doc],h.start,h.end));
        if (ranges.length) {
          sheet = new CSSStyleSheet();
          sheet.replaceSync('::highlight(lxpg-all){background:#9ae6ff;color:#09233a}::highlight(lxpg-current){background:#6ce6f1;color:#111;text-decoration:underline}');
          document.adoptedStyleSheets = [...document.adoptedStyleSheets,sheet];
          CSS.highlights.set(names[0],new Highlight(...ranges));
          focus(0);
        } else reset();
        port.postMessage({total:ranges.length,partial});
      } catch (error) {
        reset();
        port.postMessage({error:error.message==='longPage'?'longPage':'restricted'});
      }
    }
    function stop() {
      reset();
      removeEventListener('pagehide',stop);
      removeEventListener('hashchange',invalidate);
      removeEventListener('popstate',invalidate);
      port.onMessage.removeListener(receive);
      port.disconnect();
    }
    port.onMessage.addListener(receive);
    port.onDisconnect.addListener(stop);
    addEventListener('pagehide',stop,{once:true});
    addEventListener('hashchange',invalidate);
    addEventListener('popstate',invalidate);
  }
  chrome.runtime.onConnect.addListener(attach);
  // A popup closed during injection will never connect.
  setTimeout(()=>chrome.runtime.onConnect.removeListener(attach),5000);
})();
