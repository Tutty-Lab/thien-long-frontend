const {chromium} = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({baseURL:'http://127.0.0.1:5174', reducedMotion:'reduce'});
    page.setDefaultTimeout(6000);
    await page.addInitScript(()=>{
      localStorage.setItem('tl-language','vi');
      localStorage.setItem('tl-consent',JSON.stringify({at:Date.now()}));
    });
    let order;
    await page.route('**/api/**',route=>{
      if(route.request().method()==='GET') return route.continue();
      order=route.request().postDataJSON();
      return route.fulfill({json:{id:'00000000-0000-0000-0000-000000000001',total:33.9}});
    });
    const checkWidths=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      for(const width of [1366,881,812,691,320,390]){
        await page.setViewportSize({width,height:901});
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        console.log(JSON.stringify({name,width,overflow}));
        assert.equal(overflow,0);
        if(name==='checkout' && width<761) assert((await page.locator('.pc-pay button').boundingBox()).y<901);
        await page.screenshot({path:'node_modules/'+name+'-'+width+'.png'});
      }
    };
    await page.goto('/online-bestellen/');
    const tabs=page.locator('.om-tabs button');
    await tabs.nth(8).waitFor();
    await page.locator('.om-dish img[loading=eager]').evaluateAll(images=>Promise.allSettled(images.map(img=>img.decode())));
    await checkWidths('menu');
    assert.equal(await tabs.evaluateAll(nodes=>nodes.filter(el=>el.scrollWidth>el.clientWidth+1 || el.scrollHeight>el.clientHeight+1).length),0);
    await tabs.nth(2).click();
    await page.locator('.om-tabs button[aria-current]').filter({hasText:'Khai vị'}).waitFor();
    await page.locator('.om-search input').fill('Phở bò');
    assert.equal(await tabs.count(),2);
    await page.locator('.om-search input').fill('');
    console.log(JSON.stringify({search:'passed',categoryJump:'passed'}));
    for(let i=0;i<2;i++) await page.locator('.om-dish').nth(i).locator('.add').click();
    await page.locator('.om-mobile button').click();
    await page.locator('.pc-dish').nth(1).waitFor();
    const pay = page.locator('.pc-pay button');
    assert(await pay.isDisabled());
    await checkWidths('checkout');
    await page.locator('.pc-dish .qty button').nth(1).click();
    for(const [i,value] of ['Test','12345678','Test address'].entries()) await page.locator('.pc-fields input').nth(i).fill(value);
    assert(await pay.isEnabled());
    await pay.click();
    await page.locator('.flow-receipt').waitFor();
    await checkWidths('success');
    assert.deepEqual(order.items.map(x=>x.quantity),[2,1]);
    await page.goto('/checkout');
    await page.locator('.pc-empty a').waitFor();
    console.log(JSON.stringify({mockOrder:'passed',emptyCart:'passed'}));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
