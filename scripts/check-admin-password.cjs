const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const widths = [1280,390,320];
const fixtures = {
  'admin-orders':[], 'admin-summary':[], 'admin-counts':{reservations:0,forms:0},
  'admin-reservation-settings':{reservations_enabled:false,slot_minutes:30,max_party:10,lead_minutes:60,window_days:30,capacity_per_slot:null,schedule:Array.from({length:7},()=>[])},
  'admin-settings':{name:'Thiên Long',address:'Test',phone:'0123456789',preparation_minutes:20,accepting:false,acceptSchedule:null,holidays:[],orderAhead:0,autoAccept:false,logo:'',accent:''},
  restaurant:{name:'Thiên Long',acceptingNow:false,closedReason:'off',holidays:[],preparation_minutes:20}
};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for(const width of widths){
      const page=await browser.newPage({baseURL:'http://127.0.0.1:5174',viewport:{width,height:640},serviceWorkers:'block'});
      const issues=[],requests=[];
      page.setDefaultTimeout(6000);
      page.on('pageerror',e=>issues.push(e.message));
      await page.route('**/*',route=>{
        const req=route.request(), url=new URL(req.url());
        if(url.origin!=='http://127.0.0.1:5174')return route.abort();
        if(req.method()==='GET'&&!url.pathname.startsWith('/api/'))return route.continue();
        const key=url.searchParams.get('action');
        if(req.method()==='GET')return route.fulfill({json:key==='session'?{authenticated:true}:fixtures[key]??[]});
        if(key!=='admin-password'||req.method()!=='POST'){issues.push(key);return route.abort()}
        const data=req.postDataJSON();
        requests.push(data);
        const ok=data.currentPassword==='mock-A';
        return route.fulfill({status:ok?200:403,json:{ok}});
      });
      await page.goto('/admin#settings');
      await page.getByRole('button',{name:'Đổi mật khẩu'}).click();
      const dialog=page.getByRole('dialog');
      await dialog.waitFor();
      await page.evaluate(()=>document.fonts.ready);
      assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth));
      const submit=dialog.getByRole('button',{name:'Lưu mật khẩu'});
      const error=msg=>page.locator('[data-sonner-toast][data-type=error] [data-title]').filter({hasText:msg}).waitFor();
      await submit.click();
      await error('Vui lòng nhập');
      await dialog.locator('#currentPassword').fill('mock-X');
      await dialog.locator('#newPassword').fill('mock-B');
      await dialog.locator('#confirmation').fill('mock-C');
      await submit.click();
      await error('chưa khớp');
      assert.equal(requests.length,0);
      await dialog.locator('#confirmation').fill('mock-B');
      await submit.click();
      await error('hiện tại không đúng');
      assert.equal(await dialog.locator('#currentPassword').getAttribute('aria-invalid'),'true');
      await dialog.locator('#currentPassword').fill('mock-A');
      await submit.click();
      await page.locator('.ad-login-card').waitFor();
      await page.locator('[data-type=success]').filter({hasText:'Đã đổi mật khẩu'}).waitFor();
      assert.deepEqual(requests,[{currentPassword:'mock-X',newPassword:'mock-B'},{currentPassword:'mock-A',newPassword:'mock-B'}]);
      assert.deepEqual(issues,[]);
      await page.close();
    }
    console.log(JSON.stringify({task_id:'TL-ADMIN-PASSWORD',widths,mocked:true,required:true,mismatch:true,currentPassword:true,signOut:true}));
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
