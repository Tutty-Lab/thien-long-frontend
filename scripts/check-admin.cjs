// The owner's pages, the kitchen screen and the operator's warnings, phone first: layout on sample data, then every button that changes something, with a mocked API.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE ?? 'http://127.0.0.1:5174';
const widths = [320, 375, 390, 768, 960, 961, 1366];
const pages = ['orders', 'kitchen', 'soldout', 'menu', 'allergens', 'promotions', 'reservations', 'customers', 'overview', 'reports', 'qr', 'settings', 'pages', 'posts', 'media', 'announcements', 'forms'];
const at = minutes => new Date(Date.now() + minutes * 60_000).toISOString();
const dish = {name: 'Sommerrollen', quantity: 2, unitCents: 650, options: [{id: 'b', name: 'mit Tofu', price_cents: 0}], note: 'Không hành'};
const order = extra => ({customer_name: 'Lan', phone: '0151 1', address: '', note: '', tableNumber: null, items: [dish], total_cents: 1300, discount_cents: 0,
  created_at: at(-1), requested_at: null, accepted_at: null, due_at: null, cancel_reason: '', ...extra});
const shop = {slug: 'thien-long', name: 'Thiên Long', address: 'Test 1', phone: '07321 1', logo: '', accent: '', language: 'de', preparation_minutes: 20, acceptSchedule: null, holidays: [],
  acceptingNow: true, closedReason: null, closedMessage: '', opensAt: null, orderAhead: 2, phoneVerification: false, coupons: false, tableOrders: true, reservations: false};
const dishes = [
  {id: 'd1', name: 'Phở bò', description: '', category: 'Món chính', image: '', price_cents: 1150, sale_cents: null, available: true, hidden: false, back_at: null, spice: 0, i18n: null, optionGroupIds: [], allergens: null, marks: []},
  {id: 'd2', name: 'Bún chả', description: '', category: 'Món chính', image: '', price_cents: 1250, sale_cents: null, available: true, hidden: false, back_at: null, spice: 0, i18n: null, optionGroupIds: ['g1'], allergens: null, marks: []},
];
const sizes = [['g1', '0,3 l'], ['g2', '0,5 l']].map(([id, name]) => ({id, name: 'Größe', minSelect: 1, maxSelect: 1, options: [{id: id + 'o', name, price_cents: 0}]}));

const categories = ['Vorspeisen', 'Món chính'].map(name => ({name, hidden: false, scheduleEnabled: false, days: [], fromTime: null, toTime: null}));

/** Stands in for the browser's notices: the real push service is not part of this check. */
const fakePush = () => {
  let registered = false, subscription = null;
  const registration = {active: {state: 'activated'}, getNotifications: async () => [], pushManager: {
    getSubscription: async () => subscription,
    subscribe: async ({applicationServerKey}) => subscription = {endpoint: 'https://fcm.googleapis.com/fcm/send/test', options: {applicationServerKey: applicationServerKey.buffer},
      getKey: name => new Uint8Array(name === 'auth' ? 16 : 65).buffer, unsubscribe: async () => { subscription = null; return true; }},
  }};
  Object.defineProperty(navigator, 'serviceWorker', {value: Object.assign(new EventTarget(), {getRegistration: async () => registered ? registration : undefined,
    register: async (script, {scope}) => { window.worker = [script, scope]; registration.scope = location.origin + scope; registered = true; return registration; }})});
  window.Notification = {permission: 'default', requestPermission: async () => window.Notification.permission = 'granted'};
  window.PushManager ??= class {};
};

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  const issues = [];
  const open = async (width, height, answer) => {
    const context = await browser.newContext({baseURL: base, viewport: {width, height}, reducedMotion: 'reduce', serviceWorkers: 'block'});
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => issues.push(width + ' ' + error.message));
    await page.route('**/api/**', route => {
      const request = route.request();
      const action = new URL(request.url()).searchParams.get('action');
      const result = answer(action, request.method(), request.method() === 'GET' ? null : request.postDataJSON());
      return result === undefined ? route.abort() : route.fulfill({status: result?.status ?? 200, json: result?.status ? result.json : result});
    });
    return page;
  };

  // Every page at every width, on sample data that must never touch the API.
  const layout = async width => {
    const page = await open(width, 812, action => { issues.push('preview called ' + action); });
    await page.goto('/admin/preview');
    for (const id of pages) {
      await page.evaluate(hash => { location.hash = hash; }, id);
      const current = page.locator(`.ow-nav [data-page=${id}][aria-current], .ow-manage[aria-current], .ad-sidebar [data-page=${id}][aria-current]`);
      await current.waitFor();
      await page.waitForFunction(() => document.querySelector('main').innerText.trim().length > 80 && !document.querySelector('main [data-slot=skeleton]'));
      await page.evaluate(() => document.fonts.ready);
      const wrong = await page.evaluate(() => {
        const found = [];
        const over = document.documentElement.scrollWidth - innerWidth;
        if (over > 0) found.push('overflow ' + over);
        for (const el of document.querySelectorAll('.ow-nav button, .ad-sidebar nav button, .ow-decide [data-slot=button], .ow-chips button, .ow-card, .ow-bon')) {
          const box = el.getBoundingClientRect();
          if (box.width && (box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2)) found.push('clipped ' + el.innerText.slice(0, 30));
        }
        // Everything an owner taps during service is at least 44 px high.
        if (innerWidth <= 960) for (const el of document.querySelectorAll('.ow-nav button, .ow-decide [data-slot=button], .ow-chips button, .ow-bon button'))
          if (el.getBoundingClientRect().height && el.getBoundingClientRect().height < 43.5) found.push('small ' + el.innerText.slice(0, 30));
        // iPhones zoom in on a field with smaller text.
        if (innerWidth <= 760) for (const el of document.querySelectorAll(':is(input,select,textarea):not([type=checkbox],[type=radio])'))
          if (el.getClientRects().length && parseFloat(getComputedStyle(el).fontSize) < 16) found.push('small text in ' + (el.placeholder || el.tagName));
        return found;
      });
      if (wrong.length) issues.push({id, width, wrong});
      if (id === 'menu') {
        await page.getByRole('button', {name: 'Sắp xếp'}).click();
        const sheet = page.getByRole('dialog');
        await sheet.locator('.ow-sort li').nth(3).waitFor();
        const cut = await sheet.evaluate(el => [...el.querySelectorAll('.ow-sort li, .ow-sort button')].filter(x => { const box = x.getBoundingClientRect(); return box.right > innerWidth || box.left < 0 || (x.tagName === 'BUTTON' && box.height < 43.5); }).length);
        if (cut) issues.push({id: 'menu order', width, cut});
        await page.keyboard.press('Escape');
        await sheet.waitFor({state: 'detached'});
      }
      if (id === 'allergens') {
        await page.getByRole('button', {name: /^Chọn cả/}).click();
        await page.locator('.ow-picked').getByRole('button', {name: /^Khai/}).click();
        const sheet = page.getByRole('dialog');
        await sheet.locator('[data-code=wheat]').click();
        const cut = await sheet.evaluate(el => [...el.querySelectorAll('.ow-picks button, .ow-sort-save button')].filter(x => {
          const box = x.getBoundingClientRect();
          return box.right > innerWidth || box.left < 0 || box.height < 43.5 || x.scrollWidth > x.clientWidth + 1;
        }).map(x => x.innerText));
        if (cut.length) issues.push({id: 'allergens', width, cut});
        // Shown, not stored: this is the sample shop.
        await sheet.getByRole('button', {name: 'Lưu', exact: true}).click();
        await sheet.waitFor({state: 'detached'});
        await page.getByText('Tất cả món đã khai.').waitFor();
      }
      if (id === 'promotions') {
        await page.getByRole('button', {name: 'Thêm khuyến mãi'}).click();
        const sheet = page.getByRole('dialog').last();
        const cut = () => sheet.evaluate(el => [...el.querySelectorAll('.ow-kinds button, .ow-chips button, .ow-pick button, .ow-sort-save button, .ow-pair input, .ow-switches label')].filter(x => {
          const box = x.getBoundingClientRect();
          return box.right > innerWidth || box.left < 0 || box.height < 43.5 || x.scrollWidth > x.clientWidth + 1;
        }).map(x => x.innerText || x.outerHTML.slice(0, 80)));
        const wrong = await cut();
        await sheet.getByRole('button', {name: /^Giảm % một số món/}).click();
        for (const name of ['Chỉ trong khung giờ', 'Có thời hạn', 'Phải nhập mã', 'Giới hạn số lượt']) await sheet.getByRole('switch', {name}).click();
        wrong.push(...await cut());
        await sheet.locator('.ow-pick button').click();
        await page.getByRole('checkbox', {name: /^Cả danh mục/}).click();
        wrong.push(...await cut());
        await page.getByRole('button', {name: 'Xong', exact: true}).click();
        await page.getByLabel('Mã', {exact: true}).fill('mai');
        await page.getByLabel('Số lượt cho tất cả khách').fill('20');
        await page.getByRole('button', {name: 'Lưu khuyến mãi'}).click();
        await page.getByRole('dialog').waitFor({state: 'detached'});
        assert.equal(await page.locator('.ad-promos li').count(), 4);
        if (wrong.length) issues.push({id: 'offer', width, wrong});
      }
    }
    await page.context().close();
  };

  // Customers: found by name or by any way of writing a number, taken along as a file, and forgotten when one asks for it.
  const guests = async () => {
    const sent = [], file = async button => {
      const download = page.waitForEvent('download');
      await button.click();
      return (await require('node:fs/promises').readFile(await (await download).path(), 'utf8')).split('\r\n');
    };
    const page = await open(390, 844, (action, method, body) => {
      if (method !== 'GET') sent.push([action, method, body]);
      if (action === 'session') return {authenticated: true};
      if (action === 'restaurant') return shop;
      if (action === 'admin-counts') return {reservations: 0, forms: 1};
      if (action === 'admin-forms') return method === 'GET' ? [{id: 'm1', name: 'Kai', message: 'Hallo', status: 'new', created_at: at(-60)}] : {ok: true};
      if (action !== 'admin-customers') return [];
      if (method === 'DELETE') return body.phone === '0151 1' ? {status: 409, json: {error: 'Open', reason: 'open'}} : {ok: true};
      return [
        {phone: '0151 1', name: 'Lan', orders: 2, total_cents: 4000, bookings: 0, last_at: '2026-12-24T18:05:00.000Z'},
        {phone: '+49 170 555-01', name: '=Weber', orders: 9, total_cents: 12050, bookings: 1, last_at: '2026-11-03T11:00:00.000Z'},
        {phone: '07321 99', name: '', orders: 0, total_cents: 0, bookings: 2, last_at: '2026-10-01T10:00:00.000Z'},
      ];
    });
    await page.goto('/admin#customers');
    const rows = page.locator('.ow-rows li'), names = () => rows.locator('span:first-child > b').allInnerTexts();
    await rows.nth(2).waitFor();
    assert.deepEqual(await names(), ['Lan', '=Weber', '07321 99']);
    await page.getByRole('button', {name: 'Chi nhiều'}).click();
    assert.deepEqual(await names(), ['=Weber', 'Lan', '07321 99']);
    const list = await file(page.getByRole('button', {name: 'Xuất CSV'}));
    assert.deepEqual([list.length, list[1]], [4, `"'=Weber";"'+49 170 555-01";"9";"120,50";"1";"03.11.2026"`]);
    await page.getByPlaceholder('Tìm tên hoặc số điện thoại').fill('17055501');
    assert.deepEqual(await names(), ['=Weber']);
    await rows.first().click();
    const sheet = page.getByRole('dialog');
    assert.equal(await sheet.locator('a').getAttribute('href'), 'tel:+4917055501');
    assert.match((await sheet.locator('.ow-facts').innerText()).replace(/\s+/g, ' '), /Đơn đã đặt 9 Trung bình một đơn 13,39 € Đặt bàn 1 lần .* Tổng đã chi 120,50 €/);
    const forget = async () => {
      await sheet.getByRole('button', {name: 'Xóa thông tin khách'}).click();
      await page.getByRole('alertdialog').getByRole('button', {name: 'Xóa'}).click();
    };
    await forget();
    await sheet.waitFor({state: 'detached'});
    await page.getByPlaceholder('Tìm tên hoặc số điện thoại').fill('');
    assert.deepEqual(await names(), ['Lan', '07321 99']);
    await rows.first().click();
    await forget();
    await page.locator('[data-sonner-toast]').filter({hasText: 'Khách còn đơn hoặc bàn đang chờ.'}).waitFor();
    await page.keyboard.press('Escape');
    assert.deepEqual(sent.splice(0), [['admin-customers', 'DELETE', {phone: '+49 170 555-01'}], ['admin-customers', 'DELETE', {phone: '0151 1'}]]);
    // A letter goes for good as well.
    await page.goto('/admin#forms');
    await rows.first().click();
    await sheet.getByRole('button', {name: 'Xóa thư'}).click();
    await page.getByRole('alertdialog').getByRole('button', {name: 'Xóa'}).click();
    await page.getByText('Không có thư').waitFor();
    assert.deepEqual(sent.map(([action, method, body]) => [action, method, body.id]), [['admin-forms', 'PATCH', 'm1'], ['admin-forms', 'DELETE', 'm1']]);
    await page.context().close();
  };

  // Offers: what the owner taps becomes one row the shop can calculate with, and an offer that does nothing says why.
  const offers = async () => {
    const sent = [], old = {description: '', percent: 10, amount_cents: 0, min_order_cents: 0, dishes: [], categories: [], orderMode: 'any', customer: 'any', oncePerCustomer: false, display: 'always',
      days: [], fromTime: '10:00', toTime: '15:00', startsOn: null, endsOn: null, maxUses: null, coupon: '', active: true, used: 0};
    let rows = [
      {...old, id: 'p1', name: 'Vorbei', type: 'cart_percent', endsOn: '2026-01-31'},
      {...old, id: 'p2', name: 'Leer', type: 'item_percent', dishes: ['deleted']},
      {...old, id: 'p3', name: 'Voll', type: 'cart_amount', amount_cents: 250, min_order_cents: 2000, coupon: 'HANOI', maxUses: 5, used: 5},
      {...old, id: 'p4', name: 'Lieferung', type: 'free_delivery'},
    ], refuse = false;
    const page = await open(390, 844, (action, method, body) => {
      if (method !== 'GET') sent.push([method, body]);
      if (action === 'session') return {authenticated: true};
      if (action === 'restaurant') return shop;
      if (action === 'admin-menu') return dishes;
      if (action === 'admin-counts') return {reservations: 0, forms: 0};
      if (action === 'admin-promotions' && method === 'GET') return rows;
      if (refuse) return {status: 400, json: {error: 'Dishes no longer on the menu', reason: 'dishes'}};
      return action === 'admin-promotions' ? {ok: true} : [];
    });
    await page.goto('/admin#promotions');
    const list = page.locator('.ad-promos li'), sheet = page.getByRole('dialog').first(), save = page.getByRole('button', {name: 'Lưu khuyến mãi'});
    const text = async row => (await list.nth(row).innerText()).replace(/\u00a0/g, ' ').split('\n').filter(Boolean);
    const said = words => page.locator('[data-sonner-toast]').filter({hasText: words}).first().waitFor();
    await list.nth(3).waitFor();
    assert.deepEqual([await text(0), await text(1), await text(2), await text(3)], [
      ['Vorbei', 'Giảm 10% cả đơn', 'đến 31.01.', 'Đã hết hạn'],
      ['Leer', 'Giảm 10%', 'Món đã bị xoá, chọn món khác'],
      ['Voll', 'Giảm 2,50 € cả đơn · đơn từ 20 €', 'Mã HANOI · đã dùng 5/5', 'Đã dùng hết'],
      ['Lieferung', 'Loại cũ, chưa từng được áp dụng', 'Chọn loại khác'],
    ]);

    // A free dish: the form asks for what is missing before anything is sent.
    await page.getByRole('button', {name: 'Thêm khuyến mãi'}).click();
    await sheet.getByRole('button', {name: /^Tặng món/}).click();
    await save.click();
    await said('Chọn món để tặng.');
    await sheet.locator('.ow-pick button').click();
    assert.equal(await page.getByRole('checkbox', {name: /^Cả danh mục/}).count(), 0);
    await page.getByPlaceholder('Tìm món').fill('bun cha');
    await page.getByRole('checkbox', {name: 'Bún chả'}).click();
    await page.getByRole('button', {name: 'Xong', exact: true}).click();
    await save.click();
    await said('Nhập đơn từ bao nhiêu thì được tặng.');
    await page.getByLabel('Đơn từ (€)').fill('30');
    assert.equal(await page.getByLabel('Tên khách thấy').inputValue(), 'Gratis dazu');
    await save.click();
    await sheet.waitFor({state: 'detached'});

    // 20 % at lunch on a whole category and one dish more.
    await page.getByRole('button', {name: 'Thêm khuyến mãi'}).click();
    await sheet.getByRole('button', {name: /^Giảm % một số món/}).click();
    await page.getByLabel('Giảm (%)').fill('20');
    await sheet.locator('.ow-pick button').click();
    await page.getByRole('checkbox', {name: 'Cả danh mục Món chính'}).click();
    assert(await page.getByRole('checkbox', {name: 'Phở bò'}).isDisabled());
    await page.getByRole('button', {name: 'Xong', exact: true}).click();
    await page.getByRole('switch', {name: 'Chỉ trong khung giờ'}).click();
    await page.getByRole('button', {name: 'T6', exact: true}).click();
    await page.getByLabel('Đến giờ').fill('10:30');
    await save.click();
    await said('Giờ kết thúc phải sau giờ bắt đầu.');
    await page.getByLabel('Đến giờ').fill('14:30');
    await page.getByRole('switch', {name: 'Phải nhập mã'}).click();
    await page.getByLabel('Mã', {exact: true}).fill(' mittag20');
    await page.getByRole('switch', {name: 'Mỗi khách một lần'}).click();
    await page.getByRole('button', {name: 'Khách quen'}).click();
    await save.click();
    await sheet.waitFor({state: 'detached'});
    const [[, gift], [, lunch]] = sent.splice(0);
    const {id: _, ...given} = gift, {id: __, ...noon} = lunch, {used: ___, ...plain} = old, fresh = {...plain, days: [0, 1, 2, 3, 4], fromTime: '11:00'};
    assert.deepEqual(given, {...fresh, name: 'Gratis dazu', type: 'free_item', dishes: ['d2'], min_order_cents: 3000});
    assert.deepEqual(noon, {...fresh, name: '20 % Rabatt', type: 'item_percent', percent: 20, categories: ['Món chính'], display: 'limited', days: [0, 1, 2, 3], toTime: '14:30', coupon: 'MITTAG20', oncePerCustomer: true, customer: 'returning'});
    assert.deepEqual(await text(0), ['20 % Rabatt', 'Giảm 20%: Món chính', 'Mã MITTAG20 · T2–T5 11:00–14:30 · khách quen · mỗi khách một lần']);
    assert.deepEqual(await text(1), ['Gratis dazu', 'Tặng Bún chả · đơn từ 30 €']);

    // Changing one keeps what it had; a condition switched off is gone; the old kind has to become one of today's.
    await list.nth(4).locator('button').first().click();
    assert.equal(await page.getByLabel('Giảm (€)').inputValue(), '2,50');
    await page.getByLabel('Giảm (€)').fill('3.5');
    await page.getByRole('switch', {name: 'Giới hạn số lượt'}).click();
    await page.getByRole('switch', {name: 'Phải nhập mã'}).click();
    await save.click();
    await sheet.waitFor({state: 'detached'});
    assert.deepEqual(sent.splice(0), [['PUT', {...plain, id: 'p3', name: 'Voll', type: 'cart_amount', amount_cents: 350, min_order_cents: 2000}]]);
    assert.deepEqual(await text(4), ['Voll', 'Giảm 3,50 € cả đơn · đơn từ 20 €', 'đã dùng 5 lần']);
    await page.getByRole('switch', {name: 'Bật Voll'}).click();
    await said('Đã tắt.');
    await list.nth(5).locator('button').first().click();
    await sheet.getByRole('button', {name: /^Mua 1 tặng 1/}).waitFor();
    await sheet.getByRole('button', {name: 'Xóa khuyến mãi'}).click();
    await page.getByRole('alertdialog').getByRole('button', {name: 'Xóa'}).click();
    await list.nth(5).waitFor({state: 'detached'});
    assert.deepEqual(sent.splice(0), [['PATCH', {id: 'p3', active: false}], ['DELETE', {id: 'p4'}]]);
    // The dishes went while the owner was typing: said, and the form stays.
    refuse = true;
    await list.nth(1).locator('button').first().click();
    await save.click();
    await said('Món đã chọn không còn trong thực đơn.');
    assert.equal(await save.count(), 1);
    await page.context().close();
  };

  // Taking orders on a phone. `sent` is what the API would have received.
  const flow = async () => {
    const sent = [];
    let orders = [
      order({id: 'o4', number: 4, tableNumber: '7', customer_name: '', phone: ''}),
      order({id: 'o3', number: 3, requested_at: at(180)}),
      order({id: 'o2', number: 2}),
      order({id: 'o1', number: 1, status: 'DONE', customer_name: '=cmd'}),
    ].map(o => ({status: 'NEW', ...o}));
    let state = shop, key = null, menu = dishes, groups = categories;
    const page = await open(375, 812, (action, method, body) => {
      if (method !== 'GET') sent.push([action, method, body]);
      if (action === 'session') return {authenticated: true};
      if (action === 'restaurant') return state;
      if (action === 'admin-orders' && method === 'PATCH') {
        orders = orders.map(o => o.id !== body.id ? o : {...o, status: body.status ?? o.status, cancel_reason: body.reason ?? '', due_at: body.minutes ? at(body.minutes) : o.due_at ?? o.requested_at});
        return {ok: true};
      }
      if (action === 'admin-orders') return orders;
      if (action === 'admin-settings' && method === 'GET') return {...shop, accepting: true, pausedUntil: null, pauseMessage: '', autoAccept: false, answerMinutes: 15, state: shop};
      if (action === 'admin-settings' && method === 'PUT') return {ok: true};
      if (action === 'admin-settings' && 'tableOrders' in body) return state = {...shop, ...body};
      if (action === 'admin-settings') return state = body.pause === 'resume' ? shop : {...shop, acceptingNow: false, closedReason: 'paused', opensAt: at(30)};
      if (action === 'admin-menu') {
        if (method === 'POST') menu = [...menu, body];
        if (method === 'DELETE') menu = menu.filter(x => x.id !== body.id);
        return method === 'GET' ? menu : {ok: true};
      }
      if (action === 'admin-menu-order') { menu = body.items.map(id => dishes.find(x => x.id === id)); return {ok: true}; }
      if (action === 'admin-categories') {
        if (method === 'PUT') { groups = groups.map(x => x.name === body.name ? {...x, name: body.newName} : x); menu = menu.map(x => x.category === body.name ? {...x, category: body.newName} : x); }
        if (method === 'DELETE') groups = groups.filter(x => x.name !== body.name);
        return method === 'GET' ? groups : {ok: true};
      }
      if (action === 'admin-push') return method === 'GET' ? {key: 'B'.repeat(87)} : {ok: true};
      if (action === 'admin-option-groups') return sizes;
      if (action === 'admin-allergens') { menu = menu.map(x => body.ids.includes(x.id) ? {...x, allergens: body.allergens} : x); return {ok: true}; }
      if (action === 'admin-counts') return {reservations: 0, forms: 0};
      if (action === 'admin-kitchen') { if (method === 'POST') key = 'k'.repeat(32); return {key}; }
      return [];
    });
    await page.addInitScript(fakePush);
    await page.addInitScript(() => { window.print = () => { window.printed = document.querySelector('.ow-paper')?.innerText ?? document.querySelector('.ow-paper')?.textContent; }; });
    await page.goto('/admin');
    const card = number => page.locator('.ow-card').filter({hasText: '#' + number});
    const button = (within, name) => within.getByRole('button', {name});
    await page.locator('.ow-card').nth(2).waitFor();
    assert.equal(await page.locator('.ow-card').count(), 3);
    assert.match(await page.title(), /^\(3\)/);
    assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'), '/api/index?action=manifest&app=admin');
    // Orders first: the offer to switch notices on waits until nobody does.
    assert.equal(await page.locator('.ow-alerts').count(), 0);
    // The one waiting longest comes first.
    assert.match(await page.locator('.ow-card').first().innerText(), /#2/);
    await button(card(2), '45').click();
    await button(card(2), /^Nhận/).click();
    await card(2).waitFor({state: 'detached'});
    assert.match(await card(3).innerText(), /Khách hẹn lấy/);
    await button(card(3), 'Nhận').click();
    await card(3).waitFor({state: 'detached'});
    // One tap on "Từ chối" only asks for the reason.
    await button(card(4), 'Từ chối').click();
    assert.equal(sent.length, 2);
    await button(card(4), 'Quá đông').click();
    await button(card(4), 'Từ chối đơn').click();
    await page.getByText('Chưa có đơn mới').waitFor();
    await page.getByRole('tab', {name: /Đang làm/}).click();
    await button(card(2), 'Đổi giờ').click();
    await page.getByRole('dialog').getByRole('button', {name: '10', exact: true}).click();
    await page.getByRole('dialog').getByRole('button', {name: /^Xong lúc/}).click();
    await page.getByRole('dialog').waitFor({state: 'detached'});
    await button(card(2), 'Xong món').click();
    await button(card(2), 'Khách đã lấy').click();
    await card(2).waitFor({state: 'detached'});
    assert.deepEqual(sent.splice(0), [
      ['admin-orders', 'PATCH', {id: 'o2', from: 'NEW', status: 'PREPARING', minutes: 45}],
      ['admin-orders', 'PATCH', {id: 'o3', from: 'NEW', status: 'PREPARING'}],
      ['admin-orders', 'PATCH', {id: 'o4', from: 'NEW', status: 'CANCELLED', reason: 'busy'}],
      ['admin-orders', 'PATCH', {id: 'o2', from: 'PREPARING', minutes: 10}],
      ['admin-orders', 'PATCH', {id: 'o2', from: 'PREPARING', status: 'READY'}],
      ['admin-orders', 'PATCH', {id: 'o2', from: 'READY', status: 'DONE'}],
    ]);

    await page.locator('.ow-alerts').getByRole('button', {name: 'Bật báo đơn'}).click();
    await page.locator('.ow-alerts').waitFor({state: 'detached'});
    assert.deepEqual(await page.evaluate(() => window.worker), ['/sw.js', '/admin/']);
    const phone = {endpoint: 'https://fcm.googleapis.com/fcm/send/test', p256dh: 'A'.repeat(87), auth: 'A'.repeat(22)};
    assert.deepEqual(sent.splice(0), [['admin-push', 'POST', {...phone, hello: true}]]);

    await card(3).getByRole('button', {name: /Chi tiết/}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'In Bon'}).click();
    const paper = await page.evaluate(() => window.printed);
    assert.match(paper, /#3 · Tự đến lấy/);
    assert.match(paper, /2× Sommerrollen/);
    assert.match(paper, /mit Tofu/);
    assert.match(paper, /Không hành/);
    // Phones lay the paper out late, so it stays until the next tap.
    assert.equal(await page.locator('.ow-paper').count(), 1);
    await page.keyboard.press('Escape');

    await page.getByRole('tab', {name: 'Đã xong'}).click();
    assert.equal(await page.locator('.ow-paper').count(), 0);
    const download = page.waitForEvent('download');
    await page.getByRole('button', {name: 'Xuất CSV'}).click();
    const csv = await require('node:fs/promises').readFile(await (await download).path(), 'utf8');
    assert(csv.includes(`"'=cmd"`), 'a name that looks like a formula stays text');

    await page.getByRole('button', {name: 'Tạm ngưng'}).click();
    await page.getByRole('dialog').getByRole('button', {name: '30 phút'}).click();
    await page.getByRole('dialog').locator('input').fill('Küche voll');
    await page.getByRole('dialog').getByRole('button', {name: 'Tạm ngưng', exact: true}).click();
    await page.getByText('Đang tạm ngưng').waitFor();
    await page.getByRole('button', {name: 'Mở lại'}).click();
    await page.getByText('Đang nhận đơn', {exact: true}).waitFor();
    assert.deepEqual(sent.splice(0), [
      ['admin-settings', 'PATCH', {pause: 30, message: 'Küche voll'}],
      ['admin-settings', 'PATCH', {pause: 'resume'}],
    ]);

    await page.locator('.ow-nav [data-page=soldout]').click();
    await page.getByRole('switch', {name: 'Còn Phở bò'}).click();
    await page.getByRole('button', {name: /mai có lại/}).click();
    await page.getByRole('heading', {name: /Đang hết/}).waitFor();
    await page.getByRole('switch', {name: 'Còn Phở bò'}).click();
    await page.getByRole('heading', {name: /Đang hết/}).waitFor({state: 'detached'});
    const berlin = days => new Date(Date.now() + days * 86_400_000).toLocaleDateString('sv-SE', {timeZone: 'Europe/Berlin'});
    assert.deepEqual(sent.splice(0), [
      ['admin-menu', 'PATCH', {kind: 'item', id: 'd1', available: false, until: berlin(1)}],
      ['admin-menu', 'PATCH', {kind: 'item', id: 'd1', available: true, until: null}],
    ]);

    await page.locator('.ow-nav [data-page=kitchen]').click();
    await page.getByRole('button', {name: 'Mở trên máy của bếp'}).click();
    await page.getByRole('button', {name: 'Bật màn hình bếp'}).click();
    await page.getByRole('img', {name: 'Mã QR mở màn hình bếp'}).waitFor();
    assert.deepEqual(sent.splice(0), [['admin-kitchen', 'POST', null]]);
    // The back button of the phone goes one page back, not out of the app, and takes an open sheet along.
    await page.goBack();
    await page.getByRole('dialog').waitFor({state: 'detached'});
    await page.locator('.ow-bar b').filter({hasText: 'Hết món'}).waitFor();
    await page.locator('.ow-manage').click();
    await page.locator('.ow-more [data-page=settings]').click();
    await page.getByRole('heading', {name: 'Tài khoản'}).waitFor();
    // Notices belong to this phone and change at once, not with the shop's settings.
    const notices = page.getByRole('switch', {name: 'Báo cả khi tắt màn hình'});
    await notices.click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Báo cả khi tắt màn hình"]').getAttribute('aria-checked') === 'false');
    assert.deepEqual(sent.splice(0), [['admin-push', 'DELETE', {endpoint: phone.endpoint}]]);
    await notices.click();
    await page.waitForFunction(() => document.querySelector('[aria-label="Báo cả khi tắt màn hình"]').getAttribute('aria-checked') === 'true');
    sent.length = 0;
    assert.equal(await page.getByRole('button', {name: 'Lưu cài đặt'}).count(), 0);
    await page.getByLabel('Đơn không ai nhận').selectOption('30');
    await page.getByRole('switch', {name: 'Tự nhận đơn'}).click();
    assert.equal(await page.getByLabel('Đơn không ai nhận').count(), 0); // nothing waits any more
    await page.getByRole('switch', {name: 'Chỉ nhận trong giờ'}).click();
    await page.getByRole('switch', {name: 'Tự in Bon'}).click();
    await page.getByRole('switch', {name: 'Gọi món tại bàn'}).click();
    await page.getByLabel('Ngôn ngữ trang đặt món').selectOption('vi');
    await page.getByLabel('Thời gian chuẩn bị').fill('25');
    await page.getByRole('button', {name: 'Thêm ngày nghỉ'}).click();
    await page.getByLabel('Từ ngày').fill('2027-01-06');
    state = {...shop, tableOrders: false}; // what the API answers once these settings are stored
    await page.getByRole('button', {name: 'Lưu cài đặt'}).click();
    await page.getByRole('button', {name: 'Lưu cài đặt'}).waitFor({state: 'detached'});
    const day = [['11:00', '15:00'], ['17:00', '22:00']];
    assert.deepEqual(sent.splice(0), [['admin-settings', 'PUT', {name: shop.name, address: shop.address, phone: shop.phone, preparation_minutes: 25,
      acceptSchedule: Array(7).fill(day), holidays: [{from: '2027-01-06', to: '2027-01-06', note: ''}], orderAhead: 2, autoAccept: true, answerMinutes: 30, logo: '', accent: '', tableOrders: false, deliveryAreas: [], language: 'vi'}]]);

    // The way to the ordering page: one code for the counter, one for every table.
    await page.locator('.ow-manage').click();
    await page.locator('.ow-more [data-page=qr]').click();
    assert.equal(await page.locator('.ow-link').getAttribute('href'), base + '/online-bestellen/');
    await page.locator('.ow-switched-off').getByRole('button', {name: 'Bật'}).click();
    await page.locator('.ow-switched-off').waitFor({state: 'detached'});
    assert.deepEqual(sent.splice(0), [['admin-settings', 'PATCH', {tableOrders: true}]]);
    await page.getByLabel('Các bàn').fill('1-3, A1, Sân 9');
    await page.getByText('Chưa hiểu “Sân 9”.').waitFor();
    await page.getByRole('button', {name: 'In 4 mã'}).click();
    assert.deepEqual(await page.locator('.ow-paper figure b').allTextContents(), ['Tisch 1', 'Tisch 2', 'Tisch 3', 'Tisch A1']);
    assert.equal(await page.locator('.ow-paper').evaluate(el => getComputedStyle(el).display), 'none');
    await page.emulateMedia({media: 'print'});
    assert.deepEqual(await page.evaluate(() => [...document.body.children].filter(el => getComputedStyle(el).display !== 'none' && el.getClientRects().length).map(el => el.className)), ['ow-codes ow-paper']);
    await page.emulateMedia({media: 'screen'});

    // The menu in the owner's order.
    await page.locator('.ow-manage').click();
    await page.locator('.ow-more [data-page=menu]').click();
    await page.getByRole('button', {name: 'Sắp xếp'}).click();
    const sheet = page.getByRole('dialog');
    await sheet.locator('.ow-sort li').nth(1).waitFor();
    assert.deepEqual(await sheet.locator('.ow-sort b').allInnerTexts(), categories.map(x => x.name));
    await sheet.getByRole('combobox').selectOption('Món chính');
    await sheet.getByText('Phở bò').waitFor();
    assert.equal(await sheet.getByRole('button', {name: 'Lưu thứ tự'}).count(), 0);
    await sheet.getByRole('button', {name: 'Đưa Bún chả lên'}).click();
    await sheet.getByRole('button', {name: 'Lưu thứ tự'}).click();
    await sheet.getByRole('button', {name: 'Lưu thứ tự'}).waitFor({state: 'detached'});
    assert.deepEqual(await sheet.locator('.ow-sort b').allInnerTexts(), ['Bún chả', 'Phở bò']);
    assert.deepEqual(sent.splice(0), [['admin-menu-order', 'PUT', {category: 'Món chính', items: ['d2', 'd1']}]]);
    await page.keyboard.press('Escape');

    // What is in a dish: the form hands it on with the rest, the page states many dishes at once. Nothing is ever filled in by itself.
    await page.getByRole('button', {name: 'Sửa Bún chả'}).click();
    const editor = page.getByRole('dialog');
    await editor.getByText('Chưa khai.', {exact: false}).waitFor();
    assert.deepEqual(await editor.locator('.ad-opt-chip:visible').allInnerTexts().then(all => all.slice(-1)), ['Größe\n0,3 l'], 'only the groups of the dish are open');
    await editor.locator('.ad-opt-chip', {hasText: 'Thuần chay'}).click();
    await editor.getByRole('button', {name: 'Khai', exact: true}).click();
    const contents = page.locator('.ow-sheet');
    await contents.getByRole('button', {name: 'Xong: không có chất nào'}).waitFor();
    assert.equal(await contents.locator('[aria-pressed=true]').count(), 0);
    await contents.locator('[data-code=enhancer]').click();
    await contents.getByRole('button', {name: 'Xong: không có chất gây dị ứng'}).waitFor();
    await contents.locator('[data-code=fish]').click();
    await contents.getByRole('button', {name: 'Xong', exact: true}).click();
    await editor.getByText('Cá · chất điều vị (bột ngọt)').waitFor();
    assert.equal(sent.length, 0);
    await editor.getByRole('button', {name: 'Lưu thay đổi'}).click();
    await editor.waitFor({state: 'detached'});
    const {back_at: _, ...stored} = dishes[1];
    assert.deepEqual(sent.splice(0), [['admin-menu', 'PUT', {...stored, allergens: ['enhancer', 'fish'], marks: ['vegan']}]]);
    await page.locator('.ow-manage').click();
    await page.locator('.ow-more [data-page=allergens]').click();
    await page.getByRole('tab', {name: 'Chưa khai 2'}).waitFor();
    await page.locator('.ow-switches label', {hasText: 'Phở bò'}).click();
    await page.getByRole('button', {name: 'Khai 1 món'}).click();
    await page.locator('[data-code=wheat]').click();
    await page.locator('[data-code=cashews]').click();
    await page.getByRole('dialog').getByRole('button', {name: 'Lưu', exact: true}).click();
    await page.getByRole('tab', {name: 'Chưa khai 1'}).waitFor();
    await page.locator('.ow-switches label', {hasText: 'Bún chả'}).click();
    await page.getByRole('button', {name: 'Khai 1 món'}).click();
    await page.getByText('Tính cả các lựa chọn thêm của món.', {exact: false}).waitFor();
    await page.getByRole('button', {name: 'Lưu: không có chất nào'}).click();
    await page.getByText('Tất cả món đã khai.').waitFor();
    await page.getByRole('tab', {name: 'Đã khai 2'}).click();
    assert.deepEqual(await page.locator('.ow-switches small').allInnerTexts(), ['Không có chất nào', 'Gluten (lúa mì), hạt (hạt điều)']);
    await page.getByRole('button', {name: 'Chọn cả 2 món'}).click();
    await page.getByRole('button', {name: 'Sửa 2 món'}).click();
    await page.getByText('Các món này đang khai khác nhau.', {exact: false}).waitFor();
    assert.equal(await page.locator('.ow-picks [aria-pressed=true]').count(), 0);
    await page.keyboard.press('Escape');
    assert.deepEqual(sent.splice(0), [
      ['admin-allergens', 'PUT', {ids: ['d1'], allergens: ['wheat', 'cashews']}],
      ['admin-allergens', 'PUT', {ids: ['d2'], allergens: []}],
    ]);
    await page.locator('.ow-manage').click();
    await page.locator('.ow-more [data-page=menu]').click();
    // A copied dish, one that goes for good, and a category that changes its name and one that goes.
    await page.getByRole('button', {name: 'Sửa Phở bò'}).click();
    await page.getByRole('button', {name: 'Nhân đôi món'}).click();
    await page.getByLabel('Tên món').fill('Phở gà');
    await page.getByRole('button', {name: 'Lưu thay đổi'}).click();
    await page.getByRole('button', {name: 'Sửa Phở gà'}).waitFor();
    await page.getByRole('button', {name: 'Sửa Bún chả'}).click();
    await page.getByRole('button', {name: 'Xoá món'}).click();
    assert.equal(sent.length, 1, 'deleting asks first');
    await page.getByRole('alertdialog').getByRole('button', {name: 'Xóa'}).click();
    await page.getByRole('button', {name: 'Sửa Bún chả'}).waitFor({state: 'detached'});
    const [[, copied, copy], removed] = sent.splice(0);
    assert.deepEqual([copied, copy.name, copy.price_cents, copy.category], ['POST', 'Phở gà', 1150, 'Món chính']);
    assert.notEqual(copy.id, 'd1');
    assert.deepEqual([copy.allergens, copy.marks], [null, []], 'what is in the new dish has to be stated anew');
    assert.deepEqual(removed, ['admin-menu', 'DELETE', {id: 'd2'}]);
    await page.getByRole('button', {name: 'Danh mục', exact: true}).click();
    await page.getByRole('button', {name: 'Sửa danh mục Món chính'}).click();
    assert.equal(await page.getByRole('button', {name: 'Xoá danh mục'}).count(), 0, 'a category with dishes stays');
    await page.getByLabel('Tên danh mục').fill('Vorspeisen');
    await page.getByRole('button', {name: 'Lưu danh mục'}).click();
    await page.getByText('Đã có danh mục tên này.').waitFor();
    assert.equal(sent.length, 0);
    await page.getByLabel('Tên danh mục').fill('Hauptgerichte');
    await page.getByRole('button', {name: 'Lưu danh mục'}).click();
    await page.getByRole('button', {name: 'Sửa danh mục Hauptgerichte'}).waitFor();
    assert.deepEqual(sent.splice(0).map(([action, method, body]) => [action, method, body.newName ?? body.name]),
      [['admin-categories', 'PATCH', 'Món chính'], ['admin-categories', 'PUT', 'Hauptgerichte']]);
    await page.getByRole('button', {name: 'Sửa danh mục Vorspeisen'}).click();
    await page.getByRole('button', {name: 'Xoá danh mục'}).click();
    await page.getByRole('alertdialog').getByRole('button', {name: 'Xóa'}).click();
    await page.getByRole('button', {name: 'Sửa danh mục Vorspeisen'}).waitFor({state: 'detached'});
    assert.deepEqual(sent.splice(0), [['admin-categories', 'DELETE', {name: 'Vorspeisen'}]]);
    await page.getByRole('button', {name: 'Xong', exact: true}).click();
    // An order picked on the overview opens, not just the list it is in.
    await page.locator('.ow-manage').click();
    await page.locator('.ow-more [data-page=overview]').click();
    await page.getByRole('button', {name: 'Xem đơn #3'}).click();
    await page.getByRole('dialog').getByText('Đơn #3').waitFor();
    await page.keyboard.press('Escape');
    // Taken on without anybody's tap ("Tự nhận đơn"): the owner still hears about it.
    const now = at(0);
    orders = [order({id: 'o7', number: 7, status: 'PREPARING', created_at: now, accepted_at: now, due_at: at(20)}), ...orders];
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.getByText('Đơn mới #7 đã vào bếp').waitFor();
    // The device with the printer: only what goes to the kitchen from now on comes out, by itself.
    await page.evaluate(() => { window.printed = ''; });
    orders = [order({id: 'o6', number: 6, status: 'PREPARING', due_at: at(20)}), order({id: 'o5', number: 5, status: 'NEW'}), ...orders];
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(() => window.printed);
    assert.match(await page.evaluate(() => window.printed), /^#6[^#]*$/);
    // Signing out also takes this phone off the list.
    await page.locator('.ow-manage').click();
    await page.locator('.ow-more [data-page=settings]').click();
    await page.getByRole('button', {name: 'Đăng xuất'}).click();
    await page.locator('#admin-password').waitFor();
    assert.deepEqual(sent.map(([action, method]) => action + ' ' + method), ['admin-push DELETE', 'logout POST']);
    await page.context().close();
  };

  // An iPhone hands out notices only to a page on its home screen: the card explains the way there.
  const iphone = async () => {
    const page = await open(375, 812, action => ({session: {authenticated: true}, restaurant: shop, 'admin-counts': {reservations: 0, forms: 0}})[action] ?? []);
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', {value: false}));
    await page.goto('/admin');
    const card = page.locator('.ow-alerts');
    await card.getByText('Thêm vào MH chính').waitFor();
    assert.equal(await card.getByRole('button', {name: 'Bật báo đơn'}).count(), 0);
    await card.getByRole('button', {name: 'Đã hiểu'}).click();
    await card.waitFor({state: 'detached'});
    await page.reload();
    await page.getByText('Chưa có đơn mới').waitFor();
    assert.equal(await card.count(), 0);
    // The kitchen's address carries its key, so it must stay what the phone saves.
    await page.goto('/bep');
    await page.getByText('Máy này chưa vào bếp').waitFor();
    assert.equal(await page.locator('link[rel=manifest]').count(), 0);
    assert.equal(await page.locator('link[rel=apple-touch-icon]').getAttribute('href'), '/app/bep-180.png');
    await page.context().close();
  };

  // Nobody answered in time. The owner sees it next to the new orders, can call and still make the food.
  const missed = async () => {
    const sent = [];
    const page = await open(375, 812, (action, method, body) => {
      if (method !== 'GET') { sent.push([action, method, body]); return {ok: true}; }
      return {session: {authenticated: true}, restaurant: shop, 'admin-counts': {reservations: 0, forms: 0}, 'admin-orders': sent.length ? []
        : [order({id: 'o1', number: 1, status: 'CANCELLED', cancel_reason: 'no-answer'}), order({id: 'o0', number: 9, status: 'CANCELLED', cancel_reason: 'no-answer', created_at: at(-3000)})]}[action] ?? [];
    });
    await page.goto('/admin');
    const list = page.locator('.ow-missed');
    await list.getByText('Lỡ hôm nay').waitFor();
    assert.equal(await list.getByRole('button').count(), 1);
    await list.getByRole('button').click();
    assert.equal(await page.getByRole('dialog').getByRole('link').getAttribute('href'), 'tel:0151 1');
    await page.getByRole('dialog').getByRole('button', {name: 'Khách vẫn lấy, làm món'}).click();
    await list.waitFor({state: 'detached'});
    assert.deepEqual(sent, [['admin-orders', 'PATCH', {id: 'o1', from: 'CANCELLED', status: 'PREPARING', minutes: 20}]]);
    await page.context().close();
  };

  // Dishes for a booked table: seen with the booking and in the orders, never as something to pick up; the shop switches it on.
  const preorders = async () => {
    const sent = [], evening = at(120), dishes = [{name: 'Sommerrollen', quantity: 2, unitCents: 500, note: 'Không hành'}, {name: 'Phở', quantity: 1, unitCents: 1200}];
    let table = {id: 'b1', name: 'Familie Kim', phone: '0170 1', party_size: 5, reserved_at: evening, status: 'pending', note: '',
      orders: [{number: 4, status: 'NEW', total_cents: 2200, note: 'Kinderstuhl', items: dishes}]};
    const settings = {reservations_enabled: true, slot_minutes: 30, max_party: 10, lead_minutes: 60, window_days: 30, capacity_per_slot: null, preorder: false, schedule: Array(7).fill([['11:00', '22:00']])};
    const page = await open(375, 812, (action, method, body) => {
      if (method !== 'GET') { sent.push([action, method, body]); if (action === 'admin-reservations') table = {...table, ...body}; return {ok: true}; }
      return {session: {authenticated: true}, restaurant: shop, 'admin-counts': {reservations: 1, forms: 0}, 'admin-reservation-settings': settings, 'admin-reservations': [table].filter(b => b.status === 'pending'),
        'admin-orders': [order({id: 'o4', number: 4, status: 'NEW', customer_name: 'Familie Kim', guests: 5, requested_at: evening, items: dishes})]}[action] ?? [];
    });
    await page.goto('/admin');
    const card = page.locator('.ow-card.new');
    await card.getByText(/^Món cho bàn đặt/).waitFor();
    assert.match(await card.innerText(), /Bàn đặt · 5 khách[^]*Nhận món là xác nhận luôn bàn này/);
    assert.doesNotMatch(await card.innerText(), /lấy/);
    await page.goto('/admin#reservations');
    await card.getByText('Món đặt trước · đơn #4').waitFor();
    assert.match(await card.innerText(), /2×[^]*Sommerrollen[^]*Không hành[^]*Kinderstuhl/);
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + '/admin-table.png'});
    await page.getByRole('button', {name: 'Cài đặt', exact: true}).click();
    await page.getByRole('switch', {name: /Cho chọn món khi đặt bàn/}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Lưu', exact: true}).click();
    await page.getByRole('dialog').waitFor({state: 'detached'});
    await card.getByRole('button', {name: 'Xác nhận'}).click();
    await card.waitFor({state: 'detached'});
    assert.deepEqual(sent, [['admin-reservation-settings', 'PUT', {...settings, preorder: true}], ['admin-reservations', 'PATCH', {status: 'confirmed'}]]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await page.context().close();
  };

  // Delivered by the shop's own people: where to, whom to call, when the driver leaves and is back; and a day without a driver.
  const drives = async width => {
    const sent = [], area = {zip: '89518', place: 'Heidenheim', feeCents: 200, minOrderCents: 1500, freeFromCents: null, minutes: 15};
    let state = {...shop, delivery: [area], deliveryOff: false}, settings = {...shop, accepting: true, autoAccept: false, answerMinutes: 15, delivery: false, deliveryAreas: []};
    let bestellung = order({id: 'o9', number: 9, status: 'NEW', customer_name: 'Kim', phone: '0170 5550001', address: 'Hauptstr. 7\n89518 Heidenheim\n2. OG', delivery_fee_cents: 200, delivery_minutes: 15, left_at: null, total_cents: 1500});
    const page = await open(width, 812, (action, method, body) => {
      if (method !== 'GET') {
        sent.push([action, method, body]);
        if (action === 'admin-orders') bestellung = {...bestellung, status: body.left ? 'READY' : body.status, due_at: bestellung.due_at ?? at(body.minutes), left_at: body.left ? at(0) : bestellung.left_at};
        if (action === 'admin-settings' && method === 'PATCH') return state = {...state, delivery: body.delivery ? [area] : [], deliveryOff: !body.delivery};
        if (action === 'admin-settings') settings = {...settings, ...body};
        return {ok: true};
      }
      return {session: {authenticated: true}, restaurant: state, 'admin-settings': settings, 'admin-counts': {reservations: 0, forms: 0}, 'admin-orders': [bestellung]}[action] ?? [];
    });
    await page.addInitScript(() => { window.print = () => { window.printed = document.querySelector('.ow-paper')?.textContent; }; });
    await page.goto('/admin');
    const card = page.locator('.ow-card'), tap = name => card.getByRole('button', {name, exact: true}).click();
    const tidy = async () => assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth,
      [...document.querySelectorAll('.ow-to a, .ow-decide [data-slot=button]')].filter(el => { const box = el.getBoundingClientRect(); return box.height < 43.5 || box.right > innerWidth || box.left < 0; }).length]), [0, 0]);
    await card.waitFor();
    assert.match(await card.innerText(), /Giao tận nơi[^]*Hauptstr\. 7\s+89518 Heidenheim\s+2\. OG[^]*Thêm 15 phút đi đường, khách nhận khoảng \d\d:\d\d/);
    assert.doesNotMatch(await card.innerText(), /lấy/);
    assert.deepEqual(await card.locator('.ow-to a').evaluateAll(all => all.map(a => a.getAttribute('href'))),
      ['tel:01705550001', 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent('Hauptstr. 7, 89518 Heidenheim')]);
    await tidy();
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + `/admin-delivery-new-${width}.png`});
    await card.getByRole('button', {name: /^Nhận · /}).click();
    await page.getByRole('tab', {name: /Đang làm/}).click();
    await card.getByText(/^Khách nhận khoảng/).waitFor();
    await tap('Xong món');
    await card.getByText('Món xong, chờ đi giao').waitFor();
    await card.locator('.ow-card-head').click();
    const sheet = page.getByRole('dialog');
    assert.match((await sheet.innerText()).replace(/\u00a0/g, ' '), /Chờ đi giao[^]*Phí giao\s+2,00 €\s+Thu của khách\s+15,00 €/);
    await sheet.getByRole('button', {name: 'In Bon'}).click();
    assert.match(await page.evaluate(() => window.printed.replace(/\u00a0/g, ' ')), /^#9 · Giao tận nơi[^]*Hauptstr\. 789518 Heidenheim2\. OG0170 5550001Thu 15,00 €$/);
    await page.keyboard.press('Escape');
    await sheet.waitFor({state: 'detached'});
    await tap('Đi giao');
    await card.getByText(/^Đang giao · đi lúc/).waitFor();
    await tidy();
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + `/admin-delivery-away-${width}.png`});
    await tap('Đã giao');
    await card.waitFor({state: 'detached'});
    await page.getByRole('tab', {name: 'Đã xong'}).click();
    await page.locator('.ow-search input').fill('hauptstr');
    assert.match(await page.locator('.ow-rows li').innerText(), /Kim[^]*Đã giao/);
    assert.deepEqual(sent.splice(0).map(([, , {id, ...change}]) => change), [{from: 'NEW', status: 'PREPARING', minutes: 20}, {from: 'PREPARING', status: 'READY'}, {from: 'READY', left: true}, {from: 'READY', status: 'DONE'}]);
    // No driver today. Pickup goes on.
    const way = page.getByRole('region', {name: 'Giao tận nơi'});
    await way.getByRole('button', {name: 'Tắt giao'}).click();
    await way.getByText('Khách chỉ tự đến lấy').waitFor();
    await way.getByRole('button', {name: 'Bật giao'}).click();
    await way.getByText('89518').waitFor();
    assert.deepEqual(sent.splice(0), [['admin-settings', 'PATCH', {delivery: false}], ['admin-settings', 'PATCH', {delivery: true}]]);

    // Set up once: switched on, one postcode with its fee and minimum.
    await page.goto('/admin#settings');
    await page.getByRole('switch', {name: 'Nhận đơn giao tận nơi'}).click();
    await page.getByRole('button', {name: 'Lưu cài đặt'}).click();
    await page.getByText('Giao tận nơi: thêm ít nhất một khu vực giao.').waitFor();
    const add = async (zip, place, fee, minimum) => {
      await page.getByRole('button', {name: 'Thêm khu vực giao'}).click();
      await sheet.getByLabel('Mã bưu điện (PLZ)').fill(zip);
      if (place) await sheet.getByLabel('Nơi giao').fill(place);
      await sheet.getByLabel('Phí giao (€)', {exact: true}).fill(fee);
      await sheet.getByLabel('Đơn tối thiểu (€)').fill(minimum);
      await sheet.getByRole('button', {name: 'Xong'}).click();
    };
    await add('8952', 'Heidenheim', '3,5', '20');
    await sheet.getByText('Mã bưu điện gồm 5 số.').waitFor();
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + `/admin-delivery-area-${width}.png`});
    await sheet.getByLabel('Mã bưu điện (PLZ)').fill('89520');
    await sheet.getByLabel('Miễn phí giao từ (€)').fill('45');
    await sheet.getByRole('button', {name: 'Xong'}).click();
    await sheet.waitFor({state: 'detached'});
    await add('89520', '', '', '');
    await sheet.getByText('Mã bưu điện này đã có trong danh sách.').waitFor();
    await sheet.getByLabel('Mã bưu điện (PLZ)').fill('89518');
    await sheet.getByRole('button', {name: 'Xong'}).click();
    await sheet.waitFor({state: 'detached'});
    assert.deepEqual((await page.locator('.ow-areas li').allInnerTexts()).map(x => x.replace(/\s+/g, ' ')), ['89518 Heidenheim miễn phí', '89520 Heidenheim phí 3,50 € · đơn từ 20,00 €']);
    await tidy();
    if (process.env.SHOTS) await page.locator('.ow-areas').screenshot({path: process.env.SHOTS + `/admin-delivery-areas-${width}.png`});
    await page.getByRole('button', {name: 'Lưu cài đặt'}).click();
    await page.getByRole('button', {name: 'Lưu cài đặt'}).waitFor({state: 'detached'});
    const [[, , {delivery, deliveryAreas}]] = sent.splice(0);
    assert.deepEqual([delivery, deliveryAreas], [true, [{zip: '89518', place: 'Heidenheim', feeCents: 0, minOrderCents: 0, freeFromCents: null, minutes: 15}, {zip: '89520', place: 'Heidenheim', feeCents: 350, minOrderCents: 2000, freeFromCents: 4500, minutes: 15}]]);
    // Saved again for another reason: the switch is not sent, a driver sent home meanwhile stays there.
    await page.getByLabel('Thời gian chuẩn bị (phút)').fill('25');
    await page.getByRole('button', {name: 'Lưu cài đặt'}).click();
    await page.getByRole('button', {name: 'Lưu cài đặt'}).waitFor({state: 'detached'});
    assert.equal('delivery' in sent.splice(0)[0][2], false);
    await page.context().close();
  };

  // The operator sees which shop leaves its guests waiting, calls it, and can be told on the phone.
  const operator = async width => {
    const sent = [];
    let signedIn = true;
    const setup = {contact: true, menu: true, allergens: false, hours: true, password: true, alerts: false, legal: false, live: true};
    const tiem = {id: 't1', slug: 'pho-moi', name: 'Phở Mới', domain: null, active: true, flagship: false, created_at: at(-9000), address: 'Test 2', phone: '07321 2', accepting: true, acceptingNow: true,
      closedReason: null, reservations: true, menu_items: 3, orders: 12, orders_today: 2, orders_30d: 12, revenue_30d_cents: 41200, missed_30d: 3, last_order_at: at(-7), setup};
    const page = await open(width, 812, (action, method, body) => {
      if (action === 'super-session') return {authenticated: signedIn, configured: true};
      if (!signedIn) return {status: 401, json: {error: 'Unauthorized'}};
      if (method !== 'GET') { sent.push([action, method, body]); return {ok: true}; }
      return {tenants: [tiem], 'super-push': {key: 'B'.repeat(87)}, 'super-waiting': [{id: 't1', name: tiem.name, phone: tiem.phone, orders: 2, since: at(-7.5), requested: null}]}[action];
    });
    await page.addInitScript(fakePush);
    await page.goto('/superadmin');
    const waiting = page.locator('.sa-waiting');
    await waiting.getByText('2 đơn · khách chờ 7 phút').waitFor();
    assert.equal(await waiting.getByRole('link', {name: 'Gọi tiệm'}).getAttribute('href'), 'tel:07321 2');
    await page.getByText('Lỡ 3 đơn').waitFor();
    assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'), '/api/index?action=manifest&app=superadmin');
    const found = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('button,a,[role=tab]')]
      .filter(el => innerWidth < 700 && el.getClientRects().length && !el.closest('label') && el.getBoundingClientRect().height < 40).map(el => 'small ' + el.innerText.slice(0, 20))]);
    if (found.length > 1 || found[0] > 0) issues.push({id: 'superadmin', width, found});
    await page.getByRole('switch', {name: 'Báo cho máy này'}).click();
    await page.waitForFunction(() => document.querySelector('.sa-alerts [role=switch]').getAttribute('aria-checked') === 'true');
    assert.deepEqual(await page.evaluate(() => window.worker), ['/sw.js?superadmin', '/superadmin/']);
    assert.deepEqual(sent, [['super-push', 'POST', {endpoint: 'https://fcm.googleapis.com/fcm/send/test', p256dh: 'A'.repeat(87), auth: 'A'.repeat(22), hello: true}]]);
    signedIn = false; // the session ran out: the page asks for the key again
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.getByLabel('Khoá superadmin').waitFor();
    await page.context().close();
  };

  // Left open while a newer version went online, a page misses its files: the rest stays usable, and a reload helps.
  const stale = async () => {
    const page = await open(375, 812, action => ({session: {authenticated: true}, restaurant: shop, 'admin-counts': {reservations: 0, forms: 0}})[action] ?? []);
    const files = /\/(src\/Announcements\.tsx|assets\/Announcements-[^/]+\.js)/;
    await page.route(files, route => route.abort());
    await page.goto('/admin#announcements');
    await page.getByText('Trang này chưa mở được').waitFor();
    await page.locator('.ow-nav [data-page=orders]').click();
    await page.getByText('Chưa có đơn mới').waitFor();
    await page.goto('/admin#announcements');
    await page.unroute(files);
    await page.getByRole('button', {name: 'Tải lại'}).click();
    await page.getByText('Trang này chưa mở được').waitFor({state: 'detached'});
    await page.getByRole('button', {name: /Thêm|Tạo/}).first().waitFor();
    await page.context().close();
  };

  // The kitchen's own page: opened by its link, no prices, no phone numbers.
  const kitchen = async () => {
    const sent = [];
    let tickets = [{id: 'o2', number: 2, status: 'PREPARING', tableNumber: null, customer: 'Lan', note: 'Thêm đũa', createdAt: at(-3), requestedAt: null, dueAt: at(12),
      items: [{name: 'Sommerrollen', quantity: 2, options: ['mit Tofu'], note: 'Không hành'}]}];
    const page = await open(390, 812, (action, method, body) => {
      if (method !== 'GET') sent.push([action, method, body]);
      if (action === 'kitchen-login') return body.key === 'good' ? {ok: true} : {status: 401, json: {error: 'Wrong'}};
      if (action === 'kitchen-session') return {authenticated: sent.at(-1)?.[2].key === 'good', name: 'Thiên Long'};
      if (action === 'kitchen-orders') { if (method === 'PATCH') tickets = tickets.map(t => ({...t, status: body.status})); return tickets; }
    });
    await page.goto('/bep#k=old');
    await page.getByText('Link bếp không còn dùng được').waitFor();
    await page.goto('about:blank');
    await page.goto('/bep#k=good');
    const bon = page.locator('.ow-bon');
    await bon.waitFor();
    const text = await bon.innerText();
    for (const part of [/#2/, /Lan/, /còn 1[12] phút/, /2×/, /mit Tofu/, /Không hành/, /Thêm đũa/]) assert.match(text, part);
    assert.doesNotMatch(await page.locator('body').innerText(), /€|0151/);
    const line = bon.locator('li button');
    await line.click();
    assert.equal(await line.getAttribute('aria-pressed'), 'true');
    await bon.getByRole('button', {name: 'Xong', exact: true}).click();
    await page.getByText('Chưa có Bon nào').waitFor();
    await page.getByRole('button', {name: 'Làm lại'}).click();
    await bon.waitFor();
    assert.deepEqual(sent.slice(-2), [['kitchen-orders', 'PATCH', {id: 'o2', status: 'READY'}], ['kitchen-orders', 'PATCH', {id: 'o2', status: 'PREPARING'}]]);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    await page.context().close();
  };

  try {
    await Promise.all([flow(), offers(), guests(), kitchen(), iphone(), stale(), missed(), preorders(), operator(375), operator(1366), ...widths.slice(0, 3).map(layout)]);
    await Promise.all([drives(320), drives(1366), ...widths.slice(3).map(layout)]);
    console.log(JSON.stringify({pages: pages.length, widths, orders: true, pause: true, soldOut: true, settings: true, menuOrder: true, menuEdit: true, allergens: true, offers: true, customers: true, preorders: true, drives: true, overview: true, autoAccepted: true, notices: true, codes: true, stale: true, kitchen: true, print: true, autoPrint: true, csv: true, issues}, null, 1));
    assert.deepEqual(issues, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
