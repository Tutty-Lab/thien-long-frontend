const {chromium}=require('playwright');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page=await browser.newPage({baseURL:'http://127.0.0.1:5174',viewport:{width:1044,height:901},reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    const requests=[],errors=[];
    let loginStatus=401;
    let autofillSubmitted=false;
    page.on('pageerror',err=>errors.push(err.message));
    await page.route('**/api/**',route=>{
      const action=new URL(route.request().url()).searchParams.get('action');
      requests.push(action);
      if(action==='login'){
        const data=route.request().postDataJSON();
        autofillSubmitted=data.username==='admin'&&data.password==='mock-A'&&data.remember===false;
        return route.fulfill({status:loginStatus,headers:loginStatus===429?{'Retry-After':'2'}:{},json:loginStatus===200?{authenticated:true}:{error:loginStatus===503?'Admin not configured':'Rejected'}});
      }
      if(action==='admin-orders'||action==='admin-summary')return route.fulfill({json:[]});
      if(action==='admin-counts')return route.fulfill({json:{forms:0,reservations:0}});
      if(action==='restaurant')return route.fulfill({json:{name:'Thiên Long',acceptingNow:true,closedReason:null,holidays:[],preparation_minutes:20}});
      return action==='session'?route.fulfill({json:{authenticated:false}}):route.abort();
    });
    await page.goto('/admin');
    await page.locator('.ad-login-card').waitFor();
    assert.equal(await page.locator('a[href="/admin/preview"]').count(),0);
    await page.goto('/admin/preview');
    await page.locator('.ad-preview').waitFor();
    assert.deepEqual([...new Set(requests)].sort(),['restaurant','session']);
    requests.length=0;
    await page.reload();
    await page.locator('.ow-card').first().waitFor();
    assert.deepEqual(requests,[]);
    await page.locator('.ad-preview a').click();
    await page.locator('.ad-login-card').waitFor();
    const password=page.locator('input[name=password]');
    const submit=page.getByRole('button',{name:'Đăng nhập',exact:true});
    for(const [status,expected] of [[401,'Mật khẩu không đúng'],[403,'từ chối'],[429,'2 giây'],[503,'chưa cấu hình'],[502,'gặp lỗi']]){
      loginStatus=status;
      await password.fill('mock-B');
      await submit.click();
      await page.locator('[data-sonner-toast][data-type=error] [data-title]').filter({hasText:expected}).waitFor();
      if(status===429){
        assert(await submit.page().locator('.ad-login-card .ad-primary').isDisabled());
        await page.getByRole('button',{name:'Đăng nhập',exact:true}).waitFor();
      }
      if(status===401)assert.equal(await page.locator('[data-sonner-toast][data-type=error] [data-title]').innerText(),'Mật khẩu không đúng. Vui lòng nhập lại.');
    }
    loginStatus=200;
    // Browser autofill can change the DOM without firing a React onChange event.
    await password.evaluate(input=>{input.value='mock-A'});
    await submit.click();
    await page.getByText('Chưa có đơn mới').waitFor();
    assert(autofillSubmitted);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({task_id:'TL-admin-login',specification:'Admin login feedback and removal of preview link',acceptance:'No preview link, isolated demo, specific API errors, autofill works',previewApiCalls:0,loginOnExit:true,mockedStatuses:[401,403,429,503,502,200],autofillSubmitted}));
  } finally {await browser.close()}
})();
