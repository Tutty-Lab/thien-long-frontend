const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch();
  const checks=[];
  try {
    for(const [width,reducedMotion] of [[1489,'reduce'],[1044,'no-preference'],[390,'no-preference'],[320,'reduce']]){
      const page=await browser.newPage({viewport:{width,height:901},reducedMotion});
      page.setDefaultTimeout(7000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.addInitScript(()=>{
        localStorage.setItem('tl-language','vi');
        localStorage.setItem('tl-consent',JSON.stringify({at:Date.now()}));
        window.effects=[];
        document.addEventListener('animationstart',e=>window.effects.push(e.animationName));
      });
      await page.route('**/api/**',route=>{
        const action=new URL(route.request().url()).searchParams.get('action');
        if(route.request().method()!=='GET')return route.abort();
        return route.fulfill({json:action==='menu'?require('./menu-fixture.cjs'):action==='restaurant'?{name:'Thiên Long',address:'Test',acceptingNow:true}:[]});
      });
      await page.goto('http://127.0.0.1:5174/online-bestellen/',{waitUntil:'domcontentloaded'});
      const dish=page.locator('.om-dish').first();
      await dish.waitFor();
      const categorySize=await page.locator('.om-catalog h2').first().evaluate(el=>getComputedStyle(el).fontSize);
      assert.equal(categorySize,width>800?'17px':'16px');
      await page.evaluate(()=>document.fonts.ready);
      const price=dish.locator('.om-price strong');
      const priceX=await price.evaluate(el=>el.getBoundingClientRect().left);
      const initial=await dish.boundingBox();
      const add=await dish.locator('.add').boundingBox();
      if(width>600){
        const prices=await dish.locator('.om-price').boundingBox();
        assert(add.x-prices.x-prices.width<=16);
        assert(initial.height<=102);
        assert.equal(await dish.locator('.qty-add-label').innerText(),'Thêm');
      }
      await dish.locator('.add').click();
      const cart=page.locator(width>800?'.om-basket':'.om-mobile');
      await cart.getByText(/11,50/).first().waitFor();
      assert(Math.abs((await price.boundingBox()).x-priceX)<1);
      const selected=await dish.locator('.qty-selected').boundingBox();
      assert(Math.abs((await dish.boundingBox()).height-initial.height)<0.1);
      if(width>600)assert.equal(selected.width,add.width);
      if(width>800){
        assert.equal(await cart.locator('h2').evaluate(el=>getComputedStyle(el).fontSize),'17px');
        await page.locator('.om-dish').nth(1).locator('.add').click();
        await cart.locator('.om-line').nth(1).waitFor();
        const spacing=await cart.locator('.om-lines').evaluate(el=>({
          gap:getComputedStyle(el).rowGap,
          padding:getComputedStyle(el.firstElementChild).paddingBlock,
        }));
        assert.deepEqual(spacing,{gap:'14px',padding:'0px'});
        const line=cart.locator('.om-line').nth(1);
        assert.equal(await line.locator('button').count(),2);
        const amount=await line.locator(':scope > b').boundingBox();
        const quantity=await line.locator('.qty').boundingBox();
        assert(quantity.y>=amount.y+amount.height);
        assert(Math.abs(quantity.x+quantity.width-amount.x-amount.width)<1);
        assert.equal(await cart.locator('.om-lines').evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');
        await line.locator('.qty button').first().click();
        await cart.locator('.om-line').nth(1).waitFor({state:'detached'});
      }
      await dish.locator('button').last().click();
      await cart.getByText(/23,00/).first().waitFor();
      await dish.locator('button').first().click();
      await cart.getByText(/11,50/).first().waitFor();
      await dish.locator('button').first().click();
      await dish.locator('.add').waitFor();
      await page.locator(width>800?'.om-line':'.om-mobile').waitFor({state:'detached'});
      const tab=page.locator('.om-tabs button').nth(2);
      await tab.click();
      await tab.locator('.om-indicator').waitFor();
      await page.waitForFunction(()=>Math.abs(document.querySelector('#category-2').getBoundingClientRect().top-(innerWidth<=800?120:86))<2);
      await page.locator('.om-search input').fill('Phở bò');
      await page.locator('.om-tabs button').nth(1).waitFor();
      assert.equal(await page.locator('.om-tabs button').count(),2);
      assert(await dish.evaluate(el=>el.getBoundingClientRect().top<innerHeight && el.getBoundingClientRect().top>=0));
      const effects=await page.evaluate(()=>Array.from(new Set(window.effects.filter(name=>name.startsWith('om-')))));
      if(reducedMotion==='reduce') assert.deepEqual(effects,[]);
      else for(const name of ['om-arrive','om-expand','om-amount']) assert(effects.includes(name),name);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
      assert.deepEqual(errors,[]);
      checks.push({width,reducedMotion,effects,cart:true,category:true,search:true,categorySize,
        rowHeight:Math.round(initial.height),addWidth:add.width,stepperWidth:selected.width,
        ...(width>800?{basketSize:'17px',cartGap:'14px',linePadding:'0px'}:{})});
      await page.close();
    }
    console.log(JSON.stringify({task_id:'TL-order-motion',specification:'Smooth interactions on /online-bestellen/',acceptance:'Cart quantities and totals stay accurate, category and search work, reduced motion is respected',checks},null,2));
  } finally {await browser.close()}
})();
