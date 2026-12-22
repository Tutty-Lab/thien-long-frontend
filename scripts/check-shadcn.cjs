const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const menu = [
  {id:'1',name:'Phở bò tái lăn đặc biệt',category:'Món chính',description:'',price:13,sale:11.5,image:'/restaurant/bun-cha.jpg',optionGroups:[],i18n:null},
  {id:'3',name:'Bún chả nướng than hoa',category:'Món chính',description:'',price:12.5,sale:10.9,image:'/restaurant/bun-cha.jpg',optionGroups:[],i18n:null}
];
const widths = [320,390,768,1024,1440];
const locales = ['vi','de','en'];
const routes = [
  ['/', '.rh-header'],
  ['/speisekarte/', '.rh-header'],
  ['/kontakt/', '.rh-reserve form'],
  ['/online-bestellen/', '.om-dish'],
  ['/checkout', '.pc-empty [data-slot=empty-title]'],
  ['/admin', '.ad-login-card'],
];
(async () => {
  const browser = await chromium.launch();
  const issues = [];
  try {
    for (const language of locales) {
      const page = await browser.newPage({baseURL:'http://127.0.0.1:5174',reducedMotion:'reduce'});
      page.on('pageerror', e=>issues.push(e.message));
      page.setDefaultTimeout(10000);
      let simulateOpen = false;
      await page.addInitScript(lang=>localStorage.setItem('tl-language',lang),language);
      await page.route('**/*',route=>{
        const req=route.request();
        if (req.method()!=='GET' || new URL(req.url()).hostname!=='127.0.0.1') return route.abort();
        if (new URL(req.url()).searchParams.get('action')==='restaurant')
          return route.fulfill({json:{name:'Thiên Long',address:'Olgastraße 5, 89518 Heidenheim',acceptingNow:simulateOpen}});
        const action=new URL(req.url()).searchParams.get('action');
        if(action) return route.fulfill({json:action==='session'?{authenticated:false}:action==='menu'?menu:action==='page'?null:[]});
        return route.continue();
      });
      for (const [path,selector] of routes) {
        await page.goto(path,{waitUntil:'domcontentloaded'});
        await page.locator(selector).first().waitFor();
        await page.evaluate(()=>document.fonts.ready);
        if (path==='/') {
          await page.locator('.rh-consent-actions button').last().click();
          const choice=page.locator('.rh-consent [role=checkbox]').nth(1);
          await choice.focus();
          await page.keyboard.press('Space');
          assert.equal(await choice.getAttribute('aria-checked'),'true');
        }
        for(const width of widths) {
          await page.setViewportSize({width,height:820});
          const problems = await page.evaluate(async()=>{
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
            const failures=[];
            if(document.documentElement.scrollWidth>innerWidth) failures.push('horizontal overflow');
            for (const el of document.querySelectorAll('.rh-consent-actions button, .rh-button, .pc-empty a, .om-pay, .ad-primary')) {
              if (el.clientWidth && (el.scrollWidth>el.clientWidth+2 || el.scrollHeight>el.clientHeight+2))
                failures.push(el.innerText+' clipped');
            }
            return failures;
          });
          if(problems.length)issues.push({path,width,language,problems});
        }
        if(path==='/')await page.locator('.rh-consent-actions button').nth(1).click();
        if(path==='/online-bestellen/')assert.equal(await page.locator('.om-search [data-slot=input-group-control]').count(),1);
        if(path==='/admin') {
          const input=page.locator('#admin-password');
          await input.focus();
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
          assert.equal(await input.getAttribute('type'),'text');
        }
      }
      simulateOpen = true;
      await page.goto('/online-bestellen/',{waitUntil:'domcontentloaded'});
      await page.locator('.om-dish .add').first().click();
      await page.locator('.om-dish .add').first().click();
      await page.locator('.om-basket .om-pay').click();
      const mode = page.locator('.pc-modes button');
      await mode.first().focus();
      await page.keyboard.press('ArrowRight');
      await page.locator('.pc-modes button:nth-child(2):focus').waitFor();
      await page.keyboard.press('Space');
      await page.locator('#pc-table').waitFor();
      await mode.first().click();
      await page.locator('#pc-phone').waitFor();
      await page.evaluate(()=>document.fonts.ready);
      for(const width of widths) {
        await page.setViewportSize({width,height:850});
        const clipped = await page.evaluate(()=>[...document.querySelectorAll('.pc-modes button,.pc-primary')]
          .some(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1));
        if (clipped) issues.push({language,width,path:'checkout buttons'});
      }
      await page.close();
    }
    console.log(JSON.stringify({task_id:'TL-SHADCN',specification:'Shared shadcn controls for restaurant and admin',acceptance:'Responsive routes, cookie choice and password keyboard controls, search field',locales,widths,routes:routes.map(x=>x[0]),issues},null,2));
    assert.deepEqual(issues,[]);
  } finally { await browser.close(); }
})();
