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
      if (new URL(route.request().url()).searchParams.get('action')==='restaurant')
        return route.fulfill({json:{name:'Thiên Long',address:'Olgastraße 5, 89518 Heidenheim',acceptingNow:true}});
      if(route.request().method()==='GET')return route.fulfill({json:new URL(route.request().url()).searchParams.get('action')==='menu'?require('./menu-fixture.cjs'):[]});
      order=route.request().postDataJSON();
      return route.fulfill({json:{id:'00000000-0000-0000-0000-000000000001',total:33.9}});
    });
    const checkWidths=async name=>{
      await page.evaluate(()=>document.fonts.ready);
      for(const width of [1366,881,812,691,497,320,390]){
        await page.setViewportSize({width,height:901});
        if(name==='empty'||name==='checkout'){
          const title=await page.locator('.pc-heading h1').boundingBox();
          assert(Math.abs(title.x+title.width/2-width/2)<1);
          assert.equal(await page.locator('.pc-heading svg').getAttribute('width'),'18');
        }
        if(width===497){
          const badFonts=await page.evaluate(()=>Array.from(document.querySelectorAll(
            '.order-menu :is(h1,h2,h3,strong,p,button),.pickup-checkout :is(h1,h2,h3,p,strong,input,button,summary)'
          )).filter(el=>{
            const style=getComputedStyle(el);
            return el.getClientRects().length && (!style.fontFamily.startsWith('"Be Vietnam Pro"')||Number(style.fontWeight)>700);
          }).map(el=>el.tagName+'.'+el.className));
          assert.deepEqual(badFonts,[]);
        }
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
    await page.setViewportSize({width:497,height:901});
    const controls=page.locator('.om-dish .qty-selected').first();
    const add=page.locator('.om-dish .add').first();
    assert.equal((await controls.boundingBox()).height,30);
    assert.equal((await add.boundingBox()).width,30);
    await page.screenshot({path:'node_modules/menu-active-497.png'});
    await page.locator('.om-mobile button').click();
    await page.locator('.pc-dish').nth(1).waitFor();
    const pay = page.locator('.pc-pay button');
    assert(await pay.isDisabled());
    await checkWidths('checkout');
    assert.equal(await page.locator('.pc-section-title').count(),0);
    await page.setViewportSize({width:691,height:901});
    const first=page.locator('.pc-dish').first();
    assert((await first.boundingBox()).y<90);
    assert.equal(await page.locator('#pc-required').count(),0);
    const control=await first.locator('.qty').boundingBox();
    const price=await first.locator('strong').boundingBox();
    assert(control.width<100 && control.height<=34 && control.y>price.y && Math.abs(control.x+control.width-price.x-price.width)<2);
    await first.locator('.pc-line-note').click();
    await first.locator('textarea').fill('Ít cay');
    await first.locator('.pc-line-note').click();
    const phone=page.locator('.pc-fields input[type=tel]');
    await phone.fill('12');
    await phone.blur();
    await page.locator('[data-sonner-toast][data-type=error]').waitFor();
    assert.equal(await phone.getAttribute('aria-invalid'),'true');
    assert(await pay.isDisabled());
    await page.setViewportSize({width:320,height:568});
    const note=page.locator('.pc-note textarea');
    assert(await note.isHidden());
    await page.locator('.pc-note [data-slot=collapsible-trigger]').click();
    await note.fill('Không hành');
    await page.locator('.pc-note [data-slot=collapsible-trigger]').click();
    assert(await note.isHidden());
    assert((await pay.boundingBox()).y+ (await pay.boundingBox()).height<=568);
    console.log(JSON.stringify({compactHeader:true,phoneValidation:true,collapsedNote:true}));
    await page.locator('.pc-dish .qty button').nth(1).click();
    for(const [i,value] of ['Test','12345678'].entries()) await page.locator('.pc-fields input').nth(i).fill(value);
    assert(await pay.isEnabled());
    assert.equal(await phone.getAttribute('aria-invalid'),null);
    await page.locator('[data-sonner-toast][data-type=error]').waitFor({state:'hidden'});
    await pay.click();
    await page.locator('.flow-receipt').waitFor();
    await checkWidths('success');
    assert.equal(order.note,"Không hành");
    assert.equal(order.mode,'pickup');
    assert.equal(order.items[0].note,'Ít cay');
    assert.equal(order.items[1].note,undefined);
    assert.deepEqual(order.items.map(x=>x.quantity),[2,1]);
    await page.goto('/checkout');
    await page.locator('.pc-empty a').waitFor();
    await page.locator('.pc-empty img').evaluate(img=>img.decode());
    await checkWidths('empty');
    await page.locator('.pc-empty a').click();
    await page.waitForURL('**/online-bestellen/');
    await page.goto('/checkout');
    await page.locator('.pc-empty a').waitFor();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>sessionStorage.setItem('pickup-cart',JSON.stringify({'1':1,'3':1})));
    await page.reload();
    await page.locator('.pc-dish').nth(1).locator('.qty button').first().click();
    await page.locator('.pc-dish').nth(1).waitFor({state:'detached'});
    await page.locator('.pc-modes button').last().click();
    await page.locator('.pc-fields input').fill('A2');
    await first.locator('.pc-line-note').click();
    await first.locator('textarea').fill('Không hành');
    await checkWidths('table');
    await pay.click();
    await page.locator('.flow-receipt').waitFor();
    assert.equal(order.tableNumber,'A2');
    assert.equal(order.mode,'table');
    assert.equal(order.phone,undefined);
    assert.equal(order.items.length,1);
    assert.equal(order.items[0].note,'Không hành');
    assert.match(await page.locator('.flow-receipt').innerText(),/A2/);
    console.log(JSON.stringify({table:'passed',itemNotes:'passed',decrementRemoval:'passed'}));
    console.log(JSON.stringify({mockOrder:'passed',emptyCart:'passed'}));
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
