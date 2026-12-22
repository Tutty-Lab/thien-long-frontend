const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const categories=require('../src/data/order-categories.json');
const controls=new Set(['input','textarea','select','option','button','fieldset','legend','label','table','dialog','progress','details','summary']);
const native=[],ui=new Set();
for(const name of fs.readdirSync('src',{recursive:true})){
  if(!name.endsWith('.tsx')||name.replaceAll('\\','/').startsWith('components/ui/'))continue;
  const file=ts.createSourceFile(name,fs.readFileSync('src/'+name,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  function visit(node){
    if(ts.isImportDeclaration(node)&&node.moduleSpecifier.text.includes('components/ui/'))ui.add(node.moduleSpecifier.text.split('/').pop());
    if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&controls.has(node.tagName.getText(file)))native.push([name,node.tagName.getText(file)]);
    ts.forEachChild(node,visit);
  }
  visit(file);
}
assert.deepEqual(native,[]);
const menu=Array.from({length:348},(_,i)=>({
  id:'dish-'+i,name:'Dish '+i,category:categories[i%categories.length].de,
  i18n:{name:{vi:i===347?'Bún đậu mắm tôm':'Món '+i}},price_cents:450,sale_cents:null,description:'',image:'',available:true,optionGroupIds:[]
}));
const fixtures={session:{authenticated:true},'admin-orders':[],'admin-summary':[],'admin-counts':{reservations:0,forms:0},
  'admin-menu':menu,'admin-categories':categories.map(x=>({name:x.de})),
  restaurant:{name:'Thiên Long',address:'Test',acceptingNow:true},
  menu:menu.map(x=>({...x,price:4.5,sale:null,optionGroups:[]})).reverse()
};
async function checkOrders(p,width,check){
  const empty=p.locator('.ad-orders-empty');
  const pages=p.locator('.ad-order-pagination');
  const rows=p.locator('.ad-order-list .ad-order');
  const search=p.getByRole('searchbox',{name:'Tìm đơn'});
  const tab=name=>p.getByRole('tab',{name});
  await p.locator('.ad-sidebar [data-page=orders]').click();
  await empty.waitFor();
  await check('empty orders');
  assert.equal(await p.locator('.ad-topbar button').count(),1);
  assert(await p.getByRole('button',{name:'Đăng xuất quản trị'}).isVisible());
  assert.equal(await pages.count(),0);
  const heading=await p.locator('.ad-orders-heading').boundingBox();
  const centered=async parent=>{
    const box=await parent.boundingBox();
    assert(Math.abs(box.width-heading.width)<2,'width at '+width);
    const child=await parent.locator(':scope > :first-child').boundingBox();
    const end=await parent.locator(':scope > :last-child').boundingBox();
    assert(Math.abs(Math.min(child.x,end.x)+Math.max(child.x+child.width,end.x+end.width)-2*heading.x-heading.width)<3,'center at '+width);
  };
  await centered(empty);
  const title=await p.locator('.ad-orders-title').boundingBox();
  const field=await search.boundingBox();
  if(width>620)assert(Math.abs(title.y+title.height/2-field.y-field.height/2)<2,'search alignment at '+width);
  else assert(field.y>=title.y+title.height);
  const tabs=p.locator('.ad-order-tabs');
  assert.equal(await tabs.getByRole('tab').count(),6);
  assert(await tabs.evaluate(el=>[el,...el.children].every(x=>x.scrollHeight<=x.clientHeight+1&&x.scrollWidth<=x.clientWidth+1)),'tabs at '+width);

  const orders=Array.from({length:8},(_,i)=>({
    id:'abcd123'+i,tableNumber:'A'+i,customer_name:'',phone:'',address:'',note:'',
    items:[{name:'Phở',quantity:2,unitCents:1150}],created_at:new Date().toISOString(),total_cents:2300,status:i?'NEW':'DONE'
  }));
  await p.route('**/api/**?action=admin-orders',r=>r.request().method()==='GET'?r.fulfill({json:orders}):r.fallback());
  await p.getByRole('button',{name:'Cập nhật',exact:true}).click();
  await pages.waitFor();
  await check('orders');
  await centered(pages);
  assert.equal(await rows.count(),6);
  const prev=pages.getByText('Trước'),next=pages.getByText('Sau');
  assert(await prev.isDisabled());
  await rows.last().scrollIntoViewIfNeeded();
  await next.click();
  assert(await next.isDisabled());
  assert.equal(await rows.count(),2);
  assert.match(await rows.first().innerText(),/abcd1236/);
  if(width>900)assert.equal(await p.locator('.ad-order-detail h2').innerText(),'#abcd1236');
  await prev.click();
  assert(await rows.first().evaluate(el=>el.getBoundingClientRect().top>=0),'first order visible at '+width);
  assert.match(await rows.first().innerText(),/abcd1230/);
  if(width>900)assert.equal(await p.locator('.ad-order-detail h2').innerText(),'#abcd1230');
  await tab('Đã lấy').click();
  assert.equal(await rows.count(),1);
  assert.equal(await pages.count(),0);
  await search.fill('unknown');
  await empty.waitFor();
  await centered(empty);
  assert.equal(await p.locator('.ad-order-detail').count(),0);
  await empty.getByRole('button',{name:'Xóa bộ lọc'}).click();
  assert.equal(await search.inputValue(),'');
  assert.equal(await tab('Tất cả').getAttribute('aria-selected'),'true');
  assert.equal(await rows.count(),6);
}
const widths=[320,390,620,621,901,961,1169,1280];
(async()=>{
  const browser=await chromium.launch();
  const issues=[];
  try{
    for(const width of widths){
      const p=await browser.newPage({baseURL:'http://127.0.0.1:5174',viewport:{width,height:901},reducedMotion:'reduce'});
      p.setDefaultTimeout(9500);
      p.on('pageerror',e=>issues.push(e.message));
      await p.addInitScript(()=>{localStorage.setItem('tl-language','vi');localStorage.setItem('tl-consent',JSON.stringify({at:Date.now()}))});
      await p.route('**/api/**',r=>{
        const action=new URL(r.request().url()).searchParams.get('action');
        if(r.request().method()!=='GET'){issues.push(action);return r.abort()}
        return r.fulfill({json:fixtures[action]??[]});
      });
      const check=async view=>{
        await p.evaluate(()=>document.fonts.ready);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),view+' overflow at '+width);
      };
      await p.goto('/admin');
      await p.getByText('Không có đơn chờ xử lý.').waitFor();
      await check('empty');
      await checkOrders(p,width,check);
      await p.locator('.ad-sidebar [data-page=menu]').click();
      const rows=p.locator('.ad-menu-table tbody tr');
      await rows.first().waitFor();
      assert.equal(await rows.count(),24);
      await check('catalog');
      await p.locator('.ad-food-pages button').last().click();
      assert.match(await rows.first().innerText(),/Dish 24/);
      const search=p.locator('.ad-catalog-controls input');
      await search.fill('bun dau');
      assert.match(await rows.first().innerText(),/Dish 347/);
      assert.equal(await rows.count(),1);
      await search.fill('#dish-182');
      assert.match(await rows.first().innerText(),/Dish 182/);
      await search.fill('');
      await p.locator('.ad-catalog-controls [aria-label="Danh mục món ăn"]').click();
      await p.getByRole('option').filter({hasText:'Thailändische Suppen'}).click();
      assert.equal(await rows.count(),10);
      await check('filtered catalog');
      await p.goto('/online-bestellen/');
      await p.locator('.om-dish').first().waitFor();
      assert.equal(await p.locator('.om-catalog h2').first().innerText(),'Khai vị');
      await p.locator('.om-index').click();
      await p.getByRole('dialog').waitFor();
      await check('category dialog');
      assert.equal(await p.locator('.om-category-picker div button').count(),38);
      await p.getByRole('dialog').getByRole('button',{name:'Súp Thái',exact:true}).click();
      await p.getByRole('dialog').waitFor({state:'hidden'});
      await p.locator('.om-tabs [aria-current]').filter({hasText:'Súp Thái'}).waitFor();
      await p.locator('.om-search input').fill('bun dau');
      await p.locator('.om-dish h3').filter({hasText:'Bún đậu mắm tôm'}).waitFor();
      assert.equal(await p.locator('.om-dish').count(),1);
      await p.close();
    }
    assert.deepEqual(issues,[]);
    console.log(JSON.stringify({task_id:'TL-ADMIN-WORKSPACE',native,components:[...ui].sort(),widths,orderCounts:[0,1,8],menu:348,categories:38,pageSize:24,issues}));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
