const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const widths=[1366,1024,961,901,812,691,641,390,320];
const item={id:'1',name:'Phở bò tái lăn đặc biệt',description:'',category:'Món chính',image:'/restaurant/bun-cha.jpg',price_cents:1150,sale_cents:null,available:true,quantity:2,unitCents:1150};
const fixtures={
  'admin-orders':[{id:'abcd1234',customer_name:'',tableNumber:'A2',address:'',note:'',phone:'',items:[{...item,note:'Không hành'}],created_at:new Date().toISOString(),total_cents:2300,status:'NEW'}],
  'admin-summary':[1,4,6,5,2,3,6,4,7,3,2,1].map((count,i)=>({hour:i+10,count,status:'DONE',total_cents:count*1150})),
  'admin-menu':[item], 'admin-categories':[{name:'Món chính'},{name:'SUSHI - SANDWICHES (je 4 Stück)'}],
  'admin-option-groups':[],
  'admin-promotions':[{id:'example',name:'Giảm giá cuối tuần',description:'',type:'cart_percent',percent:10,amount_cents:0,min_order_cents:0,orderMode:'pickup',customer:'any',oncePerCustomer:false,exclusive:false,display:'always',days:[],fromTime:'10:00',toTime:'15:00',coupon:'',active:true,used:1}],
  'admin-counts':{reservations:1,forms:1},
  'admin-reservation-settings':{reservations_enabled:false,slot_minutes:30,max_party:10,lead_minutes:60,window_days:30,capacity_per_slot:null,schedule:Array.from({length:7},()=>[])},
  'admin-settings':{name:'Thiên Long',address:'Test',phone:'0123456789',preparation_minutes:20,accepting:true,acceptSchedule:Array.from({length:7},()=>[['10:00','20:00']])}
};
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try{
    const page=await browser.newPage({baseURL:'http://127.0.0.1:5174',reducedMotion:'reduce'});
    page.setDefaultTimeout(5000);
    const issues=[];
    let authenticated=false;
    page.on('pageerror',err=>issues.push(err.message));
    await page.route('**/api/**',route=>{
      const key=new URL(route.request().url()).searchParams.get('action');
      if(route.request().method()!=='GET') return route.abort();
      return route.fulfill({json:key==='session'?{authenticated}:fixtures[key]??[]});
    });
    async function check(view,selector){
      await page.locator(selector).first().waitFor();
      await page.mouse.move(0,0);
      await page.evaluate(()=>document.fonts.ready);
      for(const width of widths){
        await page.setViewportSize({width,height:901});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        const problems=await page.evaluate(()=>{
          const failures=[];
          for(const el of document.querySelectorAll('.ad-app h1,.ad-app h2,.ad-total strong,.ad-login-card h1')){
            const style=getComputedStyle(el);
            if(!style.fontFamily.includes('Be Vietnam Pro')||Number(style.fontWeight)>700) failures.push('font '+el.tagName);
          }
          if(document.documentElement.scrollWidth>innerWidth) failures.push('overflow '+(document.documentElement.scrollWidth-innerWidth));
          for(const el of document.querySelectorAll('.ad-sidebar nav button,.ad-action-row button,.ad-total,.ad-search,.ad-accept-win,.ad-calendar input,.ad-login-card')){
            const rect=el.getBoundingClientRect();
            if(rect.right>innerWidth+1||rect.left<0||el.scrollWidth>el.clientWidth+2) failures.push(el.className.slice(-35));
            if(el.closest('.ad-sidebar')&&rect.bottom>innerHeight+1) failures.push('navigation');
          }
          return failures;
        });
        if(problems.length) issues.push({view,width,problems});
        if([1366,691,320,390].includes(width)) await page.screenshot({path:'node_modules/'+view+'-'+width+'.png'});
      }
    }
    await page.goto('/admin');
    await check('login','.ad-login-card');
    authenticated=true;
    await page.reload();
    const names=['dashboard','orders','catalog','promotions','settings'];
    const selectors=['.ad-pending','.ad-order','.ad-menu-table tbody td','.ad-promo-table tbody td','.ad-accept-win'];
    for(const [i,name] of names.entries()){
      if(i===4&&page.viewportSize().width<=960){await page.locator('.ad-more').click();await page.locator('.ad-extra-pages [data-page=settings]').click()}
      else await page.locator('.ad-sidebar [data-page='+['overview','orders','menu','promotions','settings'][i]+']').click();
      await check(name,selectors[i]);
      const action={orders:'.ad-order',catalog:'.ad-action-row button:last-child',promotions:'.ad-action-row button:last-child'}[name];
      if(action){
        await page.locator(action).first().click();
        const dialog=page.locator('[role=dialog]');
        await dialog.waitFor();
        if(name==='orders'){
          assert.match(await dialog.innerText(),/Bàn A2/);
          assert.match(await dialog.innerText(),/Không hành/);
        }
        for(const width of [320,390,691]){
          await page.setViewportSize({width,height:725});
          await dialog.evaluate(d=>Promise.all(d.getAnimations().map(a=>a.finished.catch(()=>{}))));
          if(await dialog.evaluate(d=>[d,...d.querySelectorAll('form,.ad-editor-body')].some(el=>el.scrollWidth>el.clientWidth+1))) issues.push({name,width,internalOverflow:true});
          const bounds=await dialog.boundingBox();
          if(bounds.x<0||bounds.x+bounds.width>width+1||bounds.y<0) issues.push({name,width,dialog:bounds});
          await page.screenshot({path:'node_modules/dialog-'+name+'-'+width+'.png'});
        }
        await page.keyboard.press('Escape');
        await dialog.waitFor({state:'hidden'});
      }
    }
    console.log(JSON.stringify({views:['login',...names],widths,issues}));
    assert.equal(issues.length,0);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
