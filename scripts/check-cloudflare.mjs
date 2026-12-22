import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createHash } from 'node:crypto';

const browser = await chromium.launch();
const checks = [];
try {
  for (const baseURL of ['https://thien-long.pages.dev', 'http://127.0.0.1:5174']) {
    const page = await browser.newPage({baseURL, viewport:{width:390,height:860}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(15000);
    await page.route('**/*', route => {
      const req = route.request();
      if (new URL(req.url()).hostname.endsWith('.vercel.app')) errors.push('Unexpected Vercel request');
      if (req.method() !== 'GET' || new URL(req.url()).origin !== baseURL) return route.abort();
      return route.continue();
    });
    const get = async (action, expected=200) => {
      const response = await page.request.get('/api/index?action=' + action,{maxRedirects:0});
      assert.equal(response.status(),expected);
      assert.match(response.headers()['content-type'],/application\/json/);
      assert.ok(response.headers()['cf-ray']);
      return response.json();
    };
    const menu = await get('menu');
    const restaurant = await get('restaurant');
    const session = await get('session');
    assert.equal(session.authenticated,false);
    await get('admin-orders',401);
    await get('admin-password',401);
    assert.ok(menu.length);
    await page.goto('/online-bestellen/',{waitUntil:'domcontentloaded'});
    await page.locator('.om-dish').first().waitFor();
    let pausedMessage;
    if (!restaurant.acceptingNow) {
      pausedMessage = await page.locator('.om-promo[role=status]').innerText();
      assert.ok(pausedMessage.trim());
      await page.locator('.om-dish .add').first().click();
      await page.locator('.om-mobile button:disabled').waitFor();
    }
    await page.goto('/checkout',{waitUntil:'domcontentloaded'});
    await page.locator('.pc-heading').waitFor();
    if (!restaurant.acceptingNow) {
      await page.locator('.pc-empty [data-slot=empty-title][role=status]').filter({hasText:pausedMessage.trim()}).waitFor();
      assert.equal(await page.locator('.pc-grid').count(),0);
    }
    await page.goto('/admin',{waitUntil:'domcontentloaded'});
    await page.locator('input[name=password]').waitFor();
    assert.deepEqual(errors,[]);
    checks.push({baseURL,cloudflare:true,menu:menu.length,hash:createHash('sha256').update(JSON.stringify(menu)).digest('hex'),
      acceptingNow:restaurant.acceptingNow,adminPasswordUnauthenticated:401,adminOrdersUnauthenticated:401,adminForm:true,checkout:true});
    await page.close();
  }
  assert.equal(checks[0].hash,checks[1].hash);
  assert.equal(checks[0].acceptingNow,checks[1].acceptingNow);
  console.log(JSON.stringify({task_id:'TL-CLOUDFLARE',specification:'Cloudflare production and Vite proxy',acceptance:'Same live catalog, functional routes, protected admin, paused checkout when closed',checks},null,2));
} finally { await browser.close(); }
