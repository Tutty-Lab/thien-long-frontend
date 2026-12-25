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
// Raw controls are left only where shadcn's own shape would have to be undone: large touch targets and the ordering page's radio cards.
const own=new Set(['Storefront.tsx','DishSheet.tsx','PickupTime.tsx','Coupon.tsx','Offers.tsx','MenuOrder.tsx','OrderAlerts.tsx','QrCodes.tsx','Allergens.tsx','AdminPromotions.tsx','AdminOrders.tsx','AdminPortal.tsx','AdminSettings.tsx','Kitchen.tsx','Reservations.tsx','ServiceState.tsx','SoldOut.tsx','Superadmin.tsx','components/RowButton.tsx','components/WeekHours.tsx']);
assert.deepEqual(native.filter(([name])=>!own.has(name.replaceAll('\\','/'))),[]);
const menu=Array.from({length:348},(_,i)=>({
  id:'dish-'+i,name:'Dish '+i,category:categories[i%categories.length].de,
  i18n:{name:{vi:i===347?'Bún đậu mắm tôm':'Món '+i}},price_cents:450,sale_cents:null,description:'',image:'',available:true,optionGroupIds:[]
}));
const fixtures={session:{authenticated:true},'admin-orders':[],'admin-summary':[],'admin-counts':{reservations:0,forms:0},
  'admin-menu':menu,'admin-categories':categories.map(x=>({name:x.de})),
  restaurant:{name:'Thiên Long',address:'Test',acceptingNow:true,closedReason:null,holidays:[],preparation_minutes:20},
  'admin-option-groups':[],
  menu:menu.map(x=>({...x,price:4.5,sale:null,optionGroups:[]})).reverse()
};
const widths=[320,390,620,621,901,961,1169,1280];
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const issues=[];
  try{
    const checkWidth=async width=>{
      const p=await browser.newPage({baseURL:'http://127.0.0.1:5174',viewport:{width,height:901},reducedMotion:'reduce'});
      p.setDefaultTimeout(9500);
      p.on('pageerror',e=>issues.push(e.message));
      await p.addInitScript(()=>{localStorage.setItem('tl-language','vi');localStorage.setItem('tl-consent',JSON.stringify({at:Date.now()}))});
      await p.route('**/api/**',r=>{
        const action=new URL(r.request().url()).searchParams.get('action');
        if(action==='visit')return r.fulfill({json:{ok:true}});
        if(r.request().method()!=='GET'){issues.push(action);return r.abort()}
        return r.fulfill({json:fixtures[action]??[]});
      });
      const check=async view=>{
        await p.evaluate(()=>document.fonts.ready);
        assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),view+' overflow at '+width);
      };
      await p.goto('/admin#menu');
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
      await p.locator('.om-search input').fill('bun dau');
      await p.locator('.om-dish h3').filter({hasText:'Bún đậu mắm tôm'}).waitFor();
      assert.equal(await p.locator('.om-dish').count(),1);
      await p.close();
    };
    await Promise.all(widths.slice(0,4).map(checkWidth));
    await Promise.all(widths.slice(4).map(checkWidth));
    assert.deepEqual(issues,[]);
    console.log(JSON.stringify({task_id:'TL-ADMIN-WORKSPACE',native,components:[...ui].sort(),widths,menu:348,pageSize:24,issues}));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
