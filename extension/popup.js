(async () => {
  let port;
  const ui = createFinder({
    search(options) { port.postMessage({action:'search',options}); },
    move(index) { port.postMessage({action:'move',index}); },
    clear() { port?.postMessage({action:'clear'}); }
  });
  ui.lock(true);
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if (!tab?.url || !/^https?:\/\//i.test(tab.url)) throw Error('restricted');
    const [injection] = await chrome.scripting.executeScript({
      target:{tabId:tab.id}, files:['core.js','page.js']
    });
    port = chrome.tabs.connect(tab.id,{documentId:injection.documentId,name:'LXPatternGlimpse'});
    port.onMessage.addListener(ui.receive);
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      port = null;
      ui.receive({error:'restricted'});
      ui.lock(true);
    });
    ui.lock(false);
    document.querySelector('#query').focus();
  } catch {
    ui.receive({error:'restricted'});
    ui.lock(true);
  }
})();
