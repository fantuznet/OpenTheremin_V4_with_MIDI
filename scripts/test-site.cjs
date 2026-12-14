// Run with Playwright and Chromium. All device input is simulated.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const site=path.join(__dirname,'..','site');
const root='https://fantuznet.github.io/OpenTheremin_V4_with_MIDI/';
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL});
  const errors=[];
  try{
    for (const [width,height] of [[1280,900],[820,980],[390,844],[320,680]]) {
      const page=await browser.newPage({viewport:{width,height},hasTouch:true});
      page.setDefaultTimeout(5000);
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',route=>{
        const url=route.request().url();
        if(!url.startsWith(root))return route.abort();
        const file=url.slice(root.length)||'index.html';
        if(!['index.html','style.css','controller.js'].includes(file))return route.abort();
        return route.fulfill({path:path.join(site,file)});
      });
      await page.addInitScript(()=>{
        window.portEvents=[];
        const port={
          async open(options){portEvents.push(options.baudRate);if(window.delay)await new Promise(r=>window.finishOpen=r)},
          async setSignals(s){portEvents.push(s.dataTerminalReady)},
          get readable(){return new ReadableStream({start(c){window.feed=c}})},
          async close(){portEvents.push('closed')}
        };
        Object.defineProperty(navigator,'serial',{value:sessionStorage.noUSB?undefined:{requestPort:async()=>{
          if(window.decline)throw new DOMException('cancelled','NotFoundError');
          return port;
        }},configurable:true});
      });
      await page.goto(root);
      const repo='https://github.com/fantuznet/OpenTheremin_V4_with_MIDI';
      const star=page.getByRole('link',{name:'Star on GitHub',exact:true});
      assert.equal(await star.getAttribute('href'),repo);
      assert.equal(await star.innerText(),width<=620?'Star':'Star on GitHub');
      const stable=page.locator('nav a[href="'+repo+'/releases/latest"]');
      assert.equal(await stable.innerText(),'Stable releases ↗');
      assert.equal(await stable.evaluate(link=>link.previousElementSibling.href),repo);
      assert.equal((await star.boundingBox()).y,(await stable.boundingBox()).y);
      const follow=page.locator('nav a[href="https://github.com/fantuz"]');
      assert.equal(await follow.innerText(),'Follow me ↗');
      assert.equal(await follow.evaluate(link=>link.previousElementSibling.href),repo+'/releases/latest');
      assert.equal((await follow.boundingBox()).y,(await stable.boundingBox()).y);
      const version=await page.locator('a[href="#downloads"] b').innerText();
      assert.match(version,/^v\d+\.\d+\.\d+$/);
      const links=await page.locator('#downloads a').evaluateAll(list=>list.map(a=>a.href));
      for(const file of ['OpenThereminV4-midi-only-31250.hex','OpenThereminV4-audio-midi-31250.hex','SHA256SUMS']){
        assert(links.includes(repo+'/releases/download/'+version+'/'+file));
      }
      assert(links.includes(repo+'/archive/refs/tags/'+version+'.zip'));
      assert(links.includes(repo+'/releases/tag/'+version));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert(await page.evaluate(()=>[...document.links].filter(a=>a.hash&&a.href.startsWith(location.href)).every(a=>document.getElementById(a.hash.slice(1)))));
      assert.deepEqual(await page.evaluate(()=>portEvents),[]);
      assert.equal(await page.locator('#keys button').count(),13);
      if(process.env.SITE_SCREENSHOTS)await page.screenshot({path:path.join(process.env.SITE_SCREENSHOTS,width+'.png'),fullPage:width===1280});
      const r=await page.locator('#pad').boundingBox();
      await page.mouse.move(r.x+r.width*.25,r.y+r.height*.25);
      await page.mouse.down();
      assert.equal(await page.locator('#rodVal').innerText(),'32');
      assert.equal(await page.locator('#loopHex').innerText(),'B1 07 5F');
      await page.mouse.move(r.x+r.width*.75,r.y+r.height*.75);
      assert.equal(await page.locator('#loopVal').innerText(),'32');
      await page.mouse.up();
      assert.equal(await page.locator('#loopVal').innerText(),'0');
      await page.locator('#keys button').first().tap();
      assert.equal(await page.locator('#note').innerText(),'C4');
      await page.keyboard.down('k');
      assert.equal(await page.locator('#note').innerText(),'C5');
      await page.keyboard.up('k');
      await page.locator('#pad').focus();
      await page.keyboard.down('ArrowLeft');
      assert.equal(await page.locator('#note').innerText(),'B4');
      await page.keyboard.up('ArrowLeft');
      assert.equal(await page.locator('#loopVal').innerText(),'0');

      await page.click('#connect');
      await page.waitForFunction(()=>!!window.feed);
      assert.deepEqual(await page.evaluate(()=>portEvents),[31250,true]);
      assert.equal(await page.locator('#rodVal').innerText(),'—');
      assert.equal(await page.locator('#loopVal').innerText(),'—');
      await page.evaluate(()=>feed.enqueue(Uint8Array.of(0xb1,7,80)));
      await page.waitForFunction(()=>document.getElementById('loopVal').value==='80');
      assert.equal(await page.locator('#rodVal').innerText(),'—');
      assert.equal(await page.locator('#note').innerText(),'—');
      await page.evaluate(()=>{
        feed.enqueue(Uint8Array.of(0xb0,7,1,0xb1,18));
        feed.enqueue(Uint8Array.of(64,7,248,92,0xb2,18,20));
      });
      await page.waitForFunction(()=>document.getElementById('loopVal').value==='92');
      assert.equal(await page.locator('#rodHex').innerText(),'B1 12 40');
      assert.equal(await page.locator('#loopHex').innerText(),'B1 07 5C');
      await page.keyboard.press('a');
      assert.equal(await page.locator('#loopVal').innerText(),'92');
      await page.evaluate(()=>feed.enqueue(Uint8Array.of(177,123,0)));
      await page.waitForFunction(()=>document.getElementById('loopVal').value==='0');
      await page.keyboard.press('Escape');
      await page.waitForFunction(()=>portEvents.at(-1)==='closed');
      await page.click('#connect');
      await page.waitForFunction(()=>portEvents.length===5);
      await page.evaluate(()=>feed.error(new Error('unplug')));
      await page.waitForFunction(()=>portEvents.length===6);
      assert.equal(await page.locator('#loopVal').innerText(),'0');
      await page.evaluate(()=>window.delay=true);
      await page.click('#connect');
      await page.waitForFunction(()=>!!window.finishOpen);
      await page.click('#stop');
      await page.evaluate(()=>finishOpen());
      await page.waitForFunction(()=>portEvents.length===8);
      assert.deepEqual(await page.evaluate(()=>portEvents.slice(-2)),[31250,'closed']);
      await page.evaluate(()=>window.decline=true);
      await page.click('#connect');
      await page.waitForFunction(()=>document.getElementById('status').textContent.includes('No port'));
      await page.evaluate(()=>sessionStorage.noUSB='yes');
      await page.reload();
      assert(await page.isDisabled('#connect'));
      await page.keyboard.down('a');
      assert.equal(await page.locator('#note').innerText(),'C4');
      await page.close();
      console.log('Passed',width,height);
    }
    assert.deepEqual(errors,[]);
    console.log('Passed layout, touch, keyboard, USB parser, permission, cancellation, unplug and demo fallback.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
