const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage({baseURL:'http://127.0.0.1:5174',viewport:{width:1044,height:901},reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    const requests=[],errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/api/**',route=>{
      const action=new URL(route.request().url()).searchParams.get('action');
      requests.push(action);
      return action==='session'?route.fulfill({json:{authenticated:false}}):route.abort();
    });
    await page.goto('/admin');
    await page.locator('.ad-preview-link').click();
    await page.locator('.ad-preview').waitFor();
    assert.deepEqual(requests,['session']);
    requests.length=0;
    const views=['.ad-pending','.ad-order','.ad-menu-table tbody td','.ad-promo-table tbody td','.ad-settings-logout'];
    for(const width of [1044,390]){
      await page.setViewportSize({width,height:901});
      for(const [index,selector] of views.entries()){
        if(index===4&&width<=960){await page.locator('.ad-more').click();await page.locator('.ad-extra-pages [data-page=settings]').click()}
        else await page.locator('.ad-sidebar nav button').nth(index).click();
        await page.locator(selector).first().waitFor();
        assert.equal(await page.locator('.ad-error').count(),0);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
        if(index===0){
          assert.equal(await page.locator('.ad-metric strong').nth(1).innerText(),'4');
          if(width===1044) await page.screenshot({path:'output/admin-local-preview.png'});
        }
      }
    }
    await page.reload();
    await page.locator('.ad-pending').waitFor();
    assert.deepEqual(requests,[]);
    await page.locator('.ad-preview a').click();
    await page.locator('.ad-login-card').waitFor();
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({task_id:'TL-admin-preview',specification:'Local admin UI with example data',acceptance:'Preview without API access, login retained on exit',views:views.length,widths:[1044,390],previewApiCalls:0,loginOnExit:true}));
  } finally {await browser.close()}
})();
