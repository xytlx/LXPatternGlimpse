const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const directory = path.resolve(process.argv[2] || 'extension');
const channel = process.argv[3] || 'chrome';
const markup = '<p>HX-<em>401</em> and hx-408</p><div>HX-</div><div>405</div>' +
  '<form>HX-410<input value="HX-412"><textarea>HX-414</textarea></form>' +
  '<input type="password" value="HX-415"><article contenteditable>HX-416</article>' +
  '<div role="textbox">HX-417</div><p hidden>HX-419</p><span style="display:none">HX-421</span>' +
  '<iframe srcdoc="<p>HX-422</p>"></iframe><div style="height:2000px"></div><p>HX-499</p>';
const pause = ms => new Promise(resolve => setTimeout(resolve,ms));
async function until(check, label) {
  for (let i=0;i<100;i++) {
    const value = await check();
    if (value) return value;
    await pause(50);
  }
  throw Error('Timeout: '+label);
}

// A toolbar popup is a CDP target outside Playwright's normal tab collection.
async function connectPopup(cdp, id) {
  const target = await until(async () => (await cdp.send('Target.getTargets')).targetInfos
    .find(t => t.url === 'chrome-extension://'+id+'/popup.html'), 'extension popup');
  const {sessionId} = await cdp.send('Target.attachToTarget',{targetId:target.targetId});
  let sequence = 0;
  async function send(method,params) {
    const call = ++sequence;
    const result = new Promise((resolve,reject)=>{
      function receive(event) {
        if (event.sessionId !== sessionId) return;
        const msg = JSON.parse(event.message);
        if (msg.id !== call) return;
        cdp.off('Target.receivedMessageFromTarget',receive);
        clearTimeout(timer);
        if (msg.error) reject(Error(msg.error.message));
        else resolve(msg.result);
      }
      const timer = setTimeout(()=>reject(Error(method+' timed out')),5000);
      cdp.on('Target.receivedMessageFromTarget',receive);
    });
    await cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id:call,method,params})});
    return result;
  }
  async function evaluate(expression) {
    const reply = await send('Runtime.evaluate',{expression,returnByValue:true});
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception.description);
    return reply.result.value;
  }
  const node = s => 'document.querySelector('+JSON.stringify(s)+')';
  await until(()=>evaluate('!!document.querySelector("#query")'),'search input');
  return {
    evaluate,
    locator:s=>({getAttribute:k=>evaluate(node(s)+'.getAttribute('+JSON.stringify(k)+')')}),
    fill:async (s,v)=>{
      await evaluate(node(s)+'.focus();'+node(s)+'.select()');
      await send('Input.insertText',{text:v});
    },
    click:s=>evaluate(node(s)+'.click()'),
    press:async (s,key)=>{
      await evaluate(node(s)+'.focus()');
      for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{
        type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,modifiers:key.startsWith('Shift')?8:0
      });
    },
    textContent:s=>evaluate(node(s)+'.textContent'),
    inputValue:s=>evaluate(node(s)+'.value'),
    isDisabled:s=>evaluate(node(s)+'.disabled'),
    waitForFunction:fn=>until(()=>evaluate('('+fn.toString()+')()'),fn.toString()),
    close:async ()=>{
      await cdp.send('Target.closeTarget',{targetId:target.targetId});
      await until(async()=>!(await cdp.send('Target.getTargets')).targetInfos.some(t=>t.targetId===target.targetId),'close');
    }
  };
}

async function run() {
  const manifest = JSON.parse(fs.readFileSync(path.join(directory,'manifest.json')));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions.sort(), ['activeTab','scripting']);
  for (const key of ['background','content_scripts','host_permissions','externally_connectable']) assert.ok(!manifest[key]);
  const ctx = await chromium.launchPersistentContext('', {
    channel, headless:true, locale:'zh-CN', offline:true,
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--enable-unsafe-extension-debugging','--enable-extensions']
  });
  try {
    ctx.setDefaultTimeout(6000);
    const browser = ctx.browser();
    console.log(channel, browser.version());
    const cdp = await browser.newBrowserCDPSession();
    const {id} = await cdp.send('Extensions.loadUnpacked', {path:directory});
    console.log('Installed', id);
    await ctx.route('https://fixture.invalid/**', route => route.fulfill({
      contentType:'text/html',body:markup
    }));
    const other = ctx.pages()[0];
    await other.goto('https://fixture.invalid/other');
    const tab = await ctx.newPage();
    await tab.goto('https://fixture.invalid/main');
    const original = await tab.locator('body').innerHTML();
    const {targetInfos} = await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
    const targetInfo = targetInfos.find(info => info.url === tab.url());
    async function open() {
      await cdp.send('Extensions.triggerAction', {id,targetId:targetInfo.targetId});
      return connectPopup(cdp,id);
    }
    const highlights = p => p.evaluate(() => [...CSS.highlights.keys()]);
    assert.deepEqual(await highlights(tab), []);
    let ui = await open();
    assert.equal(await ui.locator('html').getAttribute('lang'), 'en');
    assert.equal(await ui.evaluate('document.body.scrollWidth<=402 && document.body.scrollHeight<600'),true);
    await ui.fill('#query','HX-4??');
    await ui.press('#query','Enter');
    await ui.waitForFunction(() => document.querySelector('#count').textContent === '1 / 3');
    assert.deepEqual(await tab.evaluate(() => [...CSS.highlights.get('lxpg-all')].map(r=>r.toString())), ['HX-401','hx-408','HX-499']);
    assert.deepEqual(await highlights(other), []);
    await ui.press('#query','Shift+Enter');
    await tab.waitForFunction(() => scrollY > 500);
    await ui.click('#zh');
    assert.equal(await ui.inputValue('#query'), 'HX-4??');
    assert.equal(await ui.evaluate('document.body.scrollWidth<=402 && document.body.scrollHeight<600'),true);
    assert.equal(await ui.textContent('#count'),'3 / 3');
    await ui.click('#next');
    await tab.waitForFunction(() => scrollY < 100);
    await ui.click('#clear');
    await tab.waitForFunction(() => !CSS.highlights.size);
    await ui.fill('#query','HX-*');
    await ui.click('#find');
    await tab.waitForFunction(() => CSS.highlights.size === 2);
    await ui.close();
    await tab.waitForFunction(() => !CSS.highlights.size);
    assert.equal(await tab.locator('body').innerHTML(),original);
    ui = await open();
    await ui.click('#digits');
    await ui.fill('#query','3');
    await ui.click('#find');
    await ui.waitForFunction(()=>document.querySelector('#count').textContent==='1 / 4');
    await tab.evaluate(()=>document.body.append(' New record'));
    await tab.waitForFunction(()=>!CSS.highlights.size);
    await ui.waitForFunction(()=>document.querySelector('#message').textContent.includes('变化'));
    await ui.click('#prefix');
    await ui.fill('#query','HX-4');
    await ui.click('#find');
    await ui.waitForFunction(()=>document.querySelector('#count').textContent==='1 / 3');
    await ui.click('#suffix');
    await ui.fill('#query','-408');
    await ui.click('#find');
    await ui.waitForFunction(()=>document.querySelector('#count').textContent==='1 / 1');
    await tab.evaluate(()=>document.querySelector('p').setAttribute('contenteditable','true'));
    await tab.waitForFunction(()=>!CSS.highlights.size);
    await ui.click('#find');
    await ui.waitForFunction(()=>document.querySelector('#message').textContent.includes('未找到'));
    await ui.close();
    await tab.waitForFunction(()=>!CSS.highlights.size);
    await tab.evaluate(()=>{
      document.body.innerHTML='<pre style="height:100px;overflow:auto"></pre>';
      document.querySelector('pre').textContent='line\n'.repeat(500)+'HX-482';
      CSS.highlights.set('site-selection',new Highlight());
    });
    ui = await open();
    await ui.fill('#query','HX-*');
    await ui.click('#find');
    await ui.waitForFunction(()=>document.querySelector('#count').textContent==='1 / 1');
    assert.ok(await tab.evaluate(()=>document.querySelector('pre').scrollTop>2000));
    await ui.evaluate("localStorage.setItem('LXPatternGlimpse.lang','invalid')");
    await ui.close();
    await tab.waitForFunction(()=>CSS.highlights.size===1);
    assert.deepEqual(await highlights(tab),['site-selection']);
    await tab.evaluate(()=>CSS.highlights.delete('site-selection'));
    await tab.evaluate(() => document.body.textContent='HX-456 '.repeat(1001));
    ui = await open();
    assert.equal(await ui.locator('html').getAttribute('lang'), 'en');
    await ui.click('#zh');
    await ui.fill('#query','HX-*');
    await ui.click('#find');
    await ui.waitForFunction(() => document.querySelector('#count').textContent.includes('1000'));
    assert.match(await ui.textContent('#message'),/1000/);
    await tab.evaluate(() => document.body.textContent='Z'.repeat(1000001));
    await ui.click('#find');
    await ui.waitForFunction(() => document.querySelector('#message').textContent.includes('过长'));
    await tab.evaluate(()=>document.body.innerHTML='<b></b>'.repeat(24001));
    await ui.click('#find');
    await ui.waitForFunction(() => document.querySelector('#message').textContent.includes('过长'));
    await ui.evaluate("void Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}})");
    await ui.click('#en');
    assert.equal(await ui.locator('html').getAttribute('lang'),'en');
    await ui.click('#zh');
    await ui.close();
    await tab.goto('chrome://version');
    ui = await open();
    await ui.waitForFunction(() => document.querySelector('#message').textContent.includes('受限'));
    assert.ok(await ui.isDisabled('#find'));
    console.log('PASS toolbar, cross-node ranges, skipped editors, wrap, cleanup, limits, restricted tab');
  } finally { await ctx.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
