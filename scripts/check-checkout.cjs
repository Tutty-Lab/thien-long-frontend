// Ordering as a guest: choices, basket, pickup time, coupon, sending, and what the restaurant answers. The API is mocked.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const base = process.env.SITE ?? 'http://127.0.0.1:5174';
const widths = [320, 375, 390, 768, 1024, 1366];
const at = minutes => new Date(Date.now() + minutes * 60_000).toISOString();
const berlin = days => new Date(Date.now() + days * 86_400_000).toLocaleDateString('sv-SE', {timeZone: 'Europe/Berlin'});
const size = {id: 'size', name: 'Größe', minSelect: 1, maxSelect: 1, options: [{id: 's', name: 'Klein', price_cents: 0}, {id: 'l', name: 'Groß', price_cents: 150}]};
const extras = {id: 'extra', name: 'Extras', minSelect: 0, maxSelect: 2, options: [{id: 'egg', name: 'Ei', price_cents: 100}, {id: 'beef', name: 'Rindfleisch', price_cents: 250, soldOut: true}]};
const menu = require('./menu-fixture.cjs').map(x => x.id === '1' ? {...x, optionGroups: [size, extras], allergens: ['wheat', 'soy', 'enhancer'], marks: ['halal']} : x.id === '4' ? {...x, soldOut: true} : x);
const shop = {slug: 'thien-long', name: 'Thiên Long', address: 'Olgastraße 5, 89518 Heidenheim', phone: '07321 9251054', logo: '', accent: '', language: 'de', preparation_minutes: 20, acceptSchedule: null, holidays: [],
  acceptingNow: true, closedReason: null, closedMessage: '', opensAt: null, orderAhead: 2, phoneVerification: false, coupons: true, tableOrders: true, reservations: true};
const days = [{date: berlin(1), times: [at(1440), at(1455), at(1470)]}, {date: berlin(2), times: [at(2880), at(2895)]}];
const id = '00000000-0000-4000-8000-000000000001';

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  const issues = [];
  /** `answers` overrides single actions; every request that changes something ends up in `sent`, what is only counted in `steps`. */
  const open = async (width, answers = {}, language = 'vi') => {
    const sent = [], steps = [];
    const context = await browser.newContext({baseURL: base, viewport: {width, height: width < 700 ? 780 : 900}, reducedMotion: 'reduce', serviceWorkers: 'block'});
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror', error => issues.push(width + ' ' + error.message));
    await page.addInitScript(lang => { if (lang) localStorage.setItem('tl-language', lang); localStorage.setItem('tl-consent', JSON.stringify({at: Date.now()})); }, language);
    await page.route('**/api/**', route => {
      const request = route.request(), query = new URL(request.url()).searchParams, action = query.get('action');
      const body = request.method() === 'GET' ? null : request.postDataJSON();
      if (action === 'visit') { steps.push(body.step); return route.fulfill({json: {ok: true}}); }
      if (body) sent.push([action, body]);
      const answer = answers[action] ?? {restaurant: shop, menu, 'pickup-times': {days}, promotions: []}[action] ?? [];
      const {status = 200, json} = typeof answer === 'function' ? answer(body, query) : {json: answer};
      return route.fulfill({status, json});
    });
    return {page, sent, steps};
  };
  const fits = async (page, name) => {
    await page.evaluate(() => document.fonts.ready);
    const wrong = await page.evaluate(() => {
      const found = [];
      if (document.documentElement.scrollWidth > innerWidth) found.push('overflow ' + (document.documentElement.scrollWidth - innerWidth));
      for (const el of document.querySelectorAll('.om-tabs button, .om-pay, .om-sheet-add, .pc-submit, .om-soldout, .qty-add-label'))
        if (el.clientWidth && el.getBoundingClientRect().width && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2)) found.push('clipped ' + el.innerText);
      for (const el of document.querySelectorAll('.order-menu :is(h1,h2,h3,strong,p,button,label,input)')) {
        const {fontFamily, fontWeight} = getComputedStyle(el);
        if (el.getClientRects().length && (!fontFamily.startsWith('"Inter Variable"') || Number(fontWeight) > 800)) found.push('font ' + el.tagName + ' ' + el.innerText.slice(0, 20) + ' ' + fontFamily.slice(0, 20) + ' ' + fontWeight);
      }
      // iPhones zoom in on a field with smaller text, and fingers need the height.
      if (innerWidth < 744) for (const el of document.querySelectorAll('.pickup-checkout :is(input:not([type=radio],[type=checkbox]),select,textarea)')) {
        const {height} = el.getBoundingClientRect(), size = parseFloat(getComputedStyle(el).fontSize);
        if (height && (size < 16 || height < 43.5)) found.push(`field ${el.id || el.getAttribute('aria-label') || el.tagName} ${size}px text, ${Math.round(height)}px high`);
      }
      return found;
    });
    if (wrong.length) issues.push({name, width: page.viewportSize().width, wrong: [...new Set(wrong)].slice(0, 6)});
  };
  const dish = (page, name) => page.locator('.om-dish').filter({hasText: name}).first();
  const openBasket = async page => { if (await page.locator('.om-mobile').isVisible()) await page.locator('.om-mobile button').click(); };

  // The same order at every width.
  const layout = async width => {
    const {page} = await open(width, {orders: () => ({json: {id, number: 7, total: 24.9, discount: 0, status: 'NEW', dueAt: null}}),
      order: {id, number: 7, status: 'NEW', totalCents: 2490, discountCents: 0, tableNumber: null, createdAt: at(0), requestedAt: null, dueAt: null, cancelReason: '', items: []}});
    await page.goto('/online-bestellen/');
    await page.locator('.om-dish').first().waitFor();
    await fits(page, 'menu');
    await dish(page, 'Phở bò').locator('.add').click();
    await page.locator('.om-sheet').waitFor();
    await fits(page, 'dish');
    await page.locator('.om-sheet-add').click();
    await openBasket(page);
    await page.locator('.om-line:visible').first().waitFor();
    await fits(page, 'basket');
    await page.locator('.om-basket-pay:visible').click();
    await page.locator('.pc-form').waitFor();
    await page.getByText('Hẹn giờ khác').click();
    await fits(page, 'checkout');
    await page.locator('#pc-name').fill('Lan');
    await page.locator('#pc-phone').fill('0151 23456789');
    await page.locator('.pc-submit').click();
    await page.locator('.pc-status').waitFor();
    await fits(page, 'confirmation');
    await page.goto('/checkout');
    await page.locator('.pc-empty').waitFor();
    await fits(page, 'empty');
    await page.context().close();
  };

  // One order on a phone from the first dish to the restaurant's answer.
  const flow = async () => {
    let order = {id, number: 7, status: 'NEW', totalCents: 4305, discountCents: 0, tableNumber: null, createdAt: at(0), requestedAt: days[1].times[1], dueAt: null, cancelReason: '', items: []};
    const {page, sent, steps} = await open(390, {
      coupon: ({code}) => code === 'HANOI10' ? {json: {code, discountCents: 335}} : {status: 409, json: {error: 'Coupon', reason: 'coupon-invalid'}},
      orders: () => ({json: {id, number: 7, total: 30.15, discount: 3.35, status: 'NEW', dueAt: null}}),
      order: () => ({json: order}),
    });
    await page.goto('/online-bestellen/');
    const tabs = page.locator('.om-tabs button');
    await tabs.nth(3).waitFor();
    await tabs.filter({hasText: 'Khai vị'}).click();
    await page.locator('.om-tabs button[aria-current]').filter({hasText: 'Khai vị'}).waitFor();
    // Where allergens are to be found is said before the first dish.
    assert.match(await page.locator('.om-catalog').innerText(), /^Chất gây dị ứng/);
    // Sold out: visible, but nothing to tap.
    await page.locator('.om-search input').fill('com ga');
    assert.match(await dish(page, 'Cơm gà').innerText(), /Hết món/);
    assert.equal(await dish(page, 'Cơm gà').locator('.add').count(), 0);
    // A dish with choices opens its sheet; the free size is chosen already, the price follows every tap.
    await page.locator('.om-search input').fill('pho bo');
    assert.match(await dish(page, 'Phở bò').innerText(), /từ\s*11,50/);
    await dish(page, 'Phở bò').locator('.add').click();
    const sheet = page.locator('.om-sheet'), add = sheet.locator('.om-sheet-add');
    assert(await sheet.getByRole('radio').first().isChecked());
    assert.match(await add.innerText(), /11,50/);
    assert.match(await sheet.innerText(), /Halal[^]*Chất gây dị ứng: gluten \(lúa mì\), đậu nành\s+Phụ gia: chất điều vị/);
    await sheet.getByRole('radio').nth(1).check({force: true});
    await sheet.getByRole('checkbox').first().check({force: true});
    assert(await sheet.getByRole('checkbox').nth(1).isDisabled());
    await sheet.locator('.qty button').last().click();
    assert.match(await add.innerText(), /28,00/);
    await add.click();
    await page.locator('.om-search input').fill('bun cha');
    // Nothing stated is not the same as nothing in it: the guest is sent to the restaurant.
    await dish(page, 'Bún chả').locator('.om-copy').click();
    assert.match(await sheet.locator('.om-facts').innerText(), /^Quán chưa khai/);
    assert.equal(await sheet.locator('.om-facts a').getAttribute('href'), 'tel:073219251054');
    await page.keyboard.press('Escape');
    await dish(page, 'Bún chả').locator('.add').click();
    // Changing a choice from the basket keeps the line and its quantity.
    await openBasket(page);
    const basket = page.locator('.om-cart-panel');
    await basket.locator('.om-line-options').click();
    await sheet.getByRole('checkbox').first().uncheck({force: true});
    await add.click();
    assert.match(await basket.locator('.om-total').innerText(), /36,90/);
    await basket.locator('.om-basket-pay').click();

    const pay = page.locator('.pc-submit');
    await pay.waitFor();
    await pay.click();
    await page.locator('#pc-name-error').waitFor();
    await page.waitForFunction(() => document.activeElement?.id === 'pc-name');
    await page.locator('#pc-name').fill('Lan');
    await page.locator('#pc-phone').fill('12');
    await pay.click();
    await page.locator('#pc-phone-error').waitFor();
    assert.equal(sent.length, 0);
    await page.locator('#pc-phone').fill('0151 23456789');
    await page.locator('.pc-note-toggle').click();
    await page.locator('.pc-note textarea').fill('Không hành');
    await page.locator('.pc-summary-toggle').click();
    await page.locator('.pc-item-notebtn').first().click();
    await page.locator('.pc-item-editor textarea').fill('Ít cay');
    // A later time: the hour stays when the other day has it too, else the first free one.
    await page.getByText('Hẹn giờ khác').click();
    await page.getByRole('combobox', {name: 'Ngày'}).selectOption(berlin(2));
    await page.getByRole('combobox', {name: 'Giờ'}).selectOption(days[1].times[1]);
    await page.getByText('Nhập mã giảm giá').click();
    await page.getByLabel('Mã giảm giá').fill('nope');
    await page.keyboard.press('Enter');
    await page.getByText('Mã này không dùng được cho đơn của bạn.').waitFor();
    await page.getByLabel('Mã giảm giá').fill('hanoi10');
    await page.getByRole('button', {name: 'Áp dụng'}).click();
    await page.locator('.pc-coupon-set').getByText('−3,35').waitFor();
    assert.match(await page.locator('.pc-form-total').innerText(), /33,55/);
    sent.length = 0;
    await pay.click();
    await page.locator('.pc-status[data-status=new]').waitFor();
    const {key, ...body} = sent[0][1];
    assert.match(key, /^[0-9a-f-]{36}$/);
    assert.deepEqual([sent[0][0], body], ['orders', {name: 'Lan', phone: '0151 23456789', note: 'Không hành', pickupAt: days[1].times[1], coupon: 'HANOI10', expectedCents: 3355,
      items: [{id: '1', quantity: 2, options: ['l'], note: 'Ít cay'}, {id: '3', quantity: 1, options: []}]}]);
    assert.equal(sent.length, 1);
    assert.deepEqual(steps, ['menu', 'basket', 'checkout'], 'each step is counted once, whatever else the guest taps');
    // The confirmation shows the total the restaurant calculated and follows the order live.
    assert.match(await page.locator('.pc-grand').innerText(), /30,15/);
    assert.match(await page.locator('.pc-done-head').innerText(), /#7[\s\S]*Lan/);
    const wake = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    order = {...order, status: 'PREPARING', dueAt: days[1].times[1]};
    await wake();
    await page.locator('.pc-status[data-status=preparing]').getByText(/Món xong lúc/).waitFor();
    order = {...order, status: 'READY'};
    await wake();
    await page.getByText('Bạn có thể đến lấy ngay.').waitFor();
    // Reloading shows the order in the guest's list, not an empty checkout.
    await page.reload();
    assert.equal(new URL(page.url()).pathname, '/konto/');
    await page.getByText('#7').first().waitFor();
    assert.equal(await page.evaluate(() => sessionStorage.getItem('pickup-cart')), '{}');
    await page.context().close();
  };

  // A QR code on the table opens the page with ?tisch=; no name or phone needed.
  const table = async () => {
    const {page, sent} = await open(375, {
      orders: () => ({json: {id, number: 8, total: 10.9, status: 'NEW', dueAt: null}}),
      order: {id, number: 8, status: 'CANCELLED', totalCents: 1090, discountCents: 0, tableNumber: 'A2', createdAt: at(0), requestedAt: null, dueAt: null, cancelReason: 'no-answer', items: []},
    }, 'de');
    await page.goto('/online-bestellen/?tisch=A2');
    await page.getByText('Du bestellst an Tisch A2.').waitFor();
    await page.locator('.om-search input').fill('bún chả');
    await dish(page, 'Bún chả').locator('.add').click();
    await openBasket(page);
    assert.match(await page.locator('.om-cart-panel .om-basket-note').innerText(), /A2/);
    await page.locator('.om-cart-panel .om-basket-pay').click();
    assert.equal(await page.locator('#pc-table').inputValue(), 'A2');
    assert.equal(await page.locator('#pc-phone').count(), 0);
    assert.equal(await page.getByText('Abholzeit').count(), 0);
    await page.locator('.pc-submit').click();
    await page.getByText('Das Restaurant hat nicht geantwortet.').waitFor();
    const [[, {key, ...body}]] = sent;
    assert.deepEqual(body, {mode: 'table', tableNumber: 'A2', note: '', expectedCents: 1090, items: [{id: '3', quantity: 1, options: []}]});
    assert.equal(await page.locator('.pc-done-check').count(), 0);
    await page.context().close();

    // The restaurant switches table orders off while the guest is choosing: said once, then only pickup is left.
    let live = shop;
    const late = await open(375, {restaurant: () => ({json: live}), orders: () => { live = {...shop, tableOrders: false}; return {status: 409, json: {error: 'No', reason: 'table-off'}}; }}, 'de');
    await late.page.addInitScript(() => sessionStorage.setItem('pickup-cart', '{"3":1}'));
    await late.page.goto('/checkout?tisch=A2');
    await late.page.locator('#pc-table').waitFor();
    await late.page.locator('.pc-submit').click();
    await late.page.locator('[data-sonner-toast]').filter({hasText: 'Am Tisch kannst du hier gerade nicht bestellen.'}).waitFor();
    await late.page.locator('#pc-phone').waitFor();
    assert.equal(await late.page.locator('input[value=table], #pc-table').count(), 0);
    await late.page.context().close();
  };

  // A booked table: opened with the booking, dishes for that evening even while the shop is closed; no name, phone or pickup time.
  const booked = async () => {
    const booking = '00000000-0000-4000-8000-0000000000b1', evening = days[1].times[1];
    const link = '/online-bestellen/?' + new URLSearchParams({reservierung: booking, um: evening, personen: '5'});
    const shut = {...shop, acceptingNow: false, closedReason: 'hours', opensAt: at(600), orderAhead: 0};
    let order = {id, number: 9, status: 'NEW', totalCents: 1090, discountCents: 0, tableNumber: null, guests: 5, createdAt: at(0), requestedAt: evening, dueAt: null, cancelReason: '', items: []};
    const {page, sent} = await open(375, {restaurant: shut, 'pickup-times': {days: []}, orders: () => ({json: {id, number: 9, total: 10.9, status: 'NEW', dueAt: null}}), order: () => ({json: order})}, 'de');
    await page.goto(link);
    await page.getByText(/Du wählst Gerichte für deinen reservierten Tisch/).first().waitFor();
    await fits(page, 'booked menu');
    await page.locator('.om-search input').fill('bún chả');
    await dish(page, 'Bún chả').locator('.add').click();
    await openBasket(page);
    assert.match(await page.locator('.om-cart-panel .om-basket-note').innerText(), /Zu deinem reservierten Tisch/);
    await page.locator('.om-cart-panel .om-basket-pay').click();
    await page.locator('input[value=booking]:checked').waitFor({state: 'attached'});
    assert.match(await page.locator('.pc-options').innerText(), /5 Personen/);
    assert.equal(await page.locator('#pc-name, #pc-phone, #pc-table, .pc-closed').count(), 0);
    await fits(page, 'booked checkout');
    await page.locator('.pc-note-toggle').click();
    await page.locator('.pc-note textarea').fill('Kinderstuhl');
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + '/booked-checkout.png', fullPage: true});
    await page.locator('.pc-submit').click();
    await page.getByText(/bestätigt Tisch und Essen zusammen/).waitFor();
    const [[, {key, ...body}]] = sent;
    assert.deepEqual(body, {mode: 'booking', booking, note: 'Kinderstuhl', expectedCents: 1090, items: [{id: '3', quantity: 1, options: []}]});
    assert.match(await page.locator('.pc-details').innerText(), /Reservierter Tisch\s+5 Personen/);
    const wake = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    order = {...order, status: 'PREPARING', dueAt: evening};
    await wake();
    await page.getByText('Tisch und Essen sind bestätigt').waitFor();
    await fits(page, 'booked confirmation');
    order = {...order, status: 'CANCELLED', cancelReason: 'booking'};
    await wake();
    await page.getByText('Deine Reservierung wurde abgesagt').waitFor();
    // The next order is an ordinary one.
    assert.deepEqual(await page.evaluate(() => [sessionStorage.getItem('order-booking'), sessionStorage.getItem('order-mode')]), [null, 'pickup']);
    await page.context().close();

    // Called off in the meantime: said once, the basket stays, and only the usual ways are left. The guest may also change to pickup.
    const late = await open(375, {orders: () => ({status: 409, json: {error: 'No', reason: 'booking'}})}, 'de');
    await late.page.addInitScript(() => sessionStorage.setItem('pickup-cart', '{"3":1}'));
    await late.page.goto('/checkout' + link.slice(link.indexOf('?')));
    await late.page.locator('input[value=pickup]').check({force: true});
    await late.page.locator('#pc-phone').waitFor();
    await late.page.locator('input[value=booking]').check({force: true});
    await late.page.locator('.pc-submit').click();
    await late.page.locator('[data-sonner-toast]').filter({hasText: 'Für diesen Tisch kannst du hier keine Gerichte mehr bestellen.'}).waitFor();
    await late.page.locator('#pc-phone').waitFor();
    assert.equal(await late.page.locator('input[value=booking]').count(), 0);
    // A link whose evening is over, or that is no booking, is an ordinary visit.
    for (const query of [{reservierung: booking, um: at(-60), personen: '5'}, {reservierung: 'x', um: evening, personen: '5'}, {reservierung: booking, um: evening, personen: '0'}]) {
      await late.page.goto('/checkout?' + new URLSearchParams(query));
      await late.page.locator('#pc-phone').waitFor();
      assert.equal(await late.page.locator('input[value=booking]').count(), 0);
    }
    await late.page.context().close();
  };

  // The shop's own language greets a new guest; a language the guest has chosen stays.
  const language = async () => {
    const restaurant = {...shop, language: 'vi'};
    const [first, returning] = await Promise.all([open(375, {restaurant}, ''), open(375, {restaurant}, 'en')]);
    await first.page.goto('/online-bestellen/');
    await first.page.locator('html[lang=vi]').waitFor({state: 'attached'});
    await first.page.getByPlaceholder(/Tìm món/).waitFor();
    assert.equal(await first.page.evaluate(() => localStorage.getItem('tl-language')), null);
    await returning.page.goto('/online-bestellen/');
    await returning.page.locator('.om-dish').first().waitFor();
    assert.equal(await returning.page.locator('html').getAttribute('lang'), 'en');
    await Promise.all([first.page.context().close(), returning.page.context().close()]);
  };

  // Closed: with free times later the guest can still order, without them the page only shows the menu.
  const closed = async () => {
    const shut = {...shop, acceptingNow: false, closedReason: 'hours', opensAt: at(1440)};
    const {page, sent} = await open(390, {restaurant: shut, orders: () => ({json: {id, number: 9, total: 10.9, status: 'NEW', dueAt: null}}), order: () => ({status: 404, json: {}})}, 'de');
    await page.goto('/online-bestellen/');
    await page.getByText(/Du kannst schon für später bestellen/).first().waitFor();
    await page.locator('.om-search input').fill('bún chả');
    await dish(page, 'Bún chả').locator('.add').click();
    await openBasket(page);
    await page.locator('.om-cart-panel .om-basket-pay').click();
    await page.getByRole('combobox', {name: 'Uhrzeit'}).waitFor();
    assert.equal(await page.getByText('So schnell wie möglich').count(), 0);
    assert.equal(await page.locator('input[value=table]').count(), 0);
    await page.locator('#pc-name').fill('Lan');
    await page.locator('#pc-phone').fill('0151 23456789');
    await page.locator('.pc-submit').click();
    await page.locator('.pc-status').waitFor();
    assert.equal(sent.at(-1)[1].pickupAt, days[0].times[0]);
    await page.context().close();

    const off = await open(390, {restaurant: {...shop, acceptingNow: false, closedReason: 'off', orderAhead: 0}, 'pickup-times': {days: []}}, 'de');
    await off.page.goto('/online-bestellen/');
    await off.page.getByText('Wir nehmen derzeit keine Online-Bestellungen an.').first().waitFor();
    await off.page.locator('.om-dish').first().waitFor();
    assert(await off.page.locator('.om-dish .add:enabled').count() === 0);
    await off.page.context().close();
  };

  // Brought to the door: only where the shop goes, for its fee and from its minimum on; then followed until the driver is there.
  const delivered = async () => {
    const near = {zip: '89518', place: 'Heidenheim', feeCents: 200, minOrderCents: 1500, freeFromCents: 4000, minutes: 15}, far = {zip: '89520', place: 'Heidenheim', feeCents: 350, minOrderCents: 0, freeFromCents: null, minutes: 30};
    const drives = {...shop, delivery: [near, far]};
    let order = {id, number: 9, status: 'NEW', totalCents: 2380, discountCents: 0, tableNumber: null, createdAt: at(0), requestedAt: null, dueAt: null, cancelReason: '', items: [], deliveryFeeCents: 200, deliveryMinutes: 15, leftAt: null};
    let now = drives, answer = {json: {id, number: 9, total: 23.8, status: 'NEW', dueAt: null}};
    const asked = [];
    const {page, sent} = await open(375, {restaurant: () => ({json: now}), orders: () => answer, order: () => ({json: order}),
      'pickup-times': (_, query) => { asked.push(query.get('zip')); return {json: {days: query.has('zip') ? [{date: berlin(1), times: [at(1460), at(1475)]}] : days}}; }}, 'de');
    const plain = async locator => (await locator.innerText()).replace(/\u00a0/g, ' ').replace(/\s*\n+\s*/g, ' | ');
    const everyWidth = async name => { for (const width of [320, 768, 1366, 375]) { await page.setViewportSize({width, height: 800}); await fits(page, name); } };
    const home = page.locator('.pc-section').filter({has: page.locator('#pc-address-title')}), pay = page.locator('.pc-submit'), total = page.locator('.pc-form-total'), help = page.locator('#pc-zip-help');
    await page.goto('/online-bestellen/');
    await page.getByText('Abholung und Lieferung').filter({visible: true}).first().waitFor();
    await page.getByRole('button', {name: 'Adresse', exact: true}).click();
    assert.equal(await plain(page.locator('.om-drives')), 'Lieferung | 89518 Heidenheim | 2,00 € · ab 15,00 € Bestellwert | 89520 Heidenheim | 3,50 €');
    await fits(page, 'delivery areas');
    await page.getByRole('button', {name: 'Bestellen', exact: true}).click();
    await page.locator('.om-search input').fill('bún chả');
    await dish(page, 'Bún chả').locator('.add').click();
    await openBasket(page);
    await page.locator('.om-cart-panel .om-basket-pay').click();
    // Pickup unless the guest asks for more.
    await page.locator('input[value=pickup]:checked').waitFor({state: 'attached'});
    assert.match(await plain(page.locator('.pc-option').filter({hasText: 'Lieferung'})), /ab 2,00 €$/);
    await page.locator('input[value=delivery]').check({force: true});
    assert.match(await plain(page.locator('.pc-paybox')), /Bezahlung bei Lieferung \| Du bezahlst bar an der Haustür/);
    await pay.click();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'pc-street');
    assert.match(await plain(home), /Bitte gib Straße und Hausnummer ein[^]*Bitte gib deine Postleitzahl ein[^]*Wir liefern nach: 89518 Heidenheim, 89520 Heidenheim/);
    await page.locator('#pc-street').fill('Hauptstraße 7');
    await page.locator('#pc-zip').fill('10115');
    await help.getByText('Nach 10115 liefern wir leider nicht.').waitFor();
    await everyWidth('delivery not there');
    await pay.click();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'pc-zip');
    assert.deepEqual(asked.filter(Boolean), []);
    // The postcode is enough to know the price.
    await page.locator('#pc-zip').fill('89518');
    await help.getByText('89518 Heidenheim').waitFor();
    assert.equal(await plain(help), '89518 Heidenheim · 2,00 € · in etwa 35 Minuten · ab 15,00 € Bestellwert · kostenlos ab 40,00 €');
    assert.match(await plain(home), /Es fehlen noch 4,10 € bis zum Mindestbestellwert von 15,00 €\. Gerichte hinzufügen/);
    assert.match(await plain(total), /12,90 €/);
    await page.locator('#pc-extra').fill('2. OG');
    await page.locator('#pc-name').fill('Kim');
    await page.locator('#pc-phone').fill('0170 5550001');
    await pay.click();
    assert.deepEqual(sent, [], 'below the minimum nothing is sent');
    await everyWidth('delivery checkout');
    // Back for one more dish; the address is still there.
    await page.getByRole('link', {name: 'Gerichte hinzufügen'}).click();
    await page.locator('.om-mobile').waitFor();
    await openBasket(page);
    const foot = page.locator('.om-cart-panel .om-basket-foot');
    assert.match(await plain(foot), /Zwischensumme \| 10,90 € \| Lieferung \| 2,00 € \| Gesamt \| 12,90 € \| Es fehlen noch 4,10 €[^]*Lieferung · 89518 Heidenheim/);
    await page.locator('.om-cart-panel .om-line .qty button').last().click();
    await fits(page, 'delivery basket');
    await page.locator('.om-cart-panel .om-basket-pay').click();
    await help.getByText('89518 Heidenheim').waitFor();
    assert.deepEqual([await page.locator('#pc-street').inputValue(), await page.locator('#pc-extra').inputValue()], ['Hauptstraße 7', '2. OG']);
    assert.equal(await page.locator('#pc-delivery-stop').count(), 0);
    // Times are those of the driver. The other postcode has its own fee.
    assert.match(await plain(page.locator('.pc-section').filter({has: page.locator('#pc-time-title')})), /Lieferzeit \| So schnell wie möglich \| Bei dir in etwa 35 Minuten/);
    await page.locator('#pc-zip').fill('89520');
    await help.getByText('89520 Heidenheim').waitFor();
    assert.match(await plain(total), /25,30 €/);
    await page.locator('#pc-zip').fill('89518');
    await page.waitForFunction(() => /23,80/.test(document.querySelector('.pc-form-total').innerText));
    await page.getByText('Für später bestellen').click();
    await page.locator('.pc-time select').last().waitFor();
    assert.equal(await page.locator('.pc-time select').last().locator('option').count(), 2);
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + '/delivery-checkout.png', fullPage: true});
    await page.getByText('So schnell wie möglich').click();
    await page.locator('#pc-name').fill('Kim');
    await page.locator('#pc-phone').fill('0170 5550001');
    // Switched off a moment ago: said plainly, and pickup is what is left.
    answer = {status: 409, json: {error: 'No', reason: 'delivery-off'}};
    now = {...drives, delivery: []};
    await pay.click();
    await page.getByText('Wir liefern gerade nicht.').waitFor();
    await page.locator('input[value=pickup]:checked').waitFor({state: 'attached'});
    assert.equal(await page.locator('input[value=delivery]').count(), 0);
    answer = {json: {id, number: 9, total: 23.8, status: 'NEW', dueAt: null}};
    now = drives;
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.locator('input[value=delivery]:checked').waitFor({state: 'attached'});
    await pay.click();
    await page.locator('.pc-status').waitFor();
    const [, {key, ...body}] = sent.at(-1);
    assert.deepEqual(body, {name: 'Kim', phone: '0170 5550001', note: '', mode: 'delivery', street: 'Hauptstraße 7', zip: '89518', extra: '2. OG', expectedCents: 2380, items: [{id: '3', quantity: 2, options: []}]});
    assert.match(await plain(page.locator('.pc-details')), /Lieferadresse \| Hauptstraße 7 \| 89518 Heidenheim \| 2\. OG[^]*Du bezahlst bar an der Haustür/);
    assert.match(await plain(page.locator('.pc-aside')), /Zwischensumme \| 21,80 € \| Lieferung \| 2,00 € \|[^]*23,80 €/);
    await everyWidth('delivery confirmation');
    const wake = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    const due = at(20), left = at(22), clock = (value, plus) => new Date(Date.parse(value) + plus * 60_000).toLocaleTimeString('de-DE', {timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit'});
    order = {...order, status: 'PREPARING', dueAt: due};
    await wake();
    // Near midnight the arrival names the day as well.
    await page.locator('.pc-status h2').filter({hasText: clock(due, 15)}).waitFor();
    assert.match(await plain(page.locator('.pc-status')), /^Bei dir: etwa [^]*bringt sie dir\.$/);
    order = {...order, status: 'READY'};
    await wake();
    await page.getByText('macht sich gleich auf den Weg').waitFor();
    order = {...order, leftAt: left};
    await wake();
    await page.getByText('Unterwegs zu dir').waitFor();
    assert.match(await plain(page.locator('.pc-status')), new RegExp('Ankunft etwa ' + clock(left, 15)));
    if (process.env.SHOTS) await page.screenshot({path: process.env.SHOTS + '/delivery-status.png', fullPage: true});
    assert.deepEqual([...new Set(asked)], [null, '89518', '89520']);
    // Nothing about where the guest lives stays behind.
    assert.equal(await page.evaluate(() => sessionStorage.getItem('order-address')), null);
    await page.goto('/konto/');
    await page.getByText('Unterwegs zu dir').waitFor();
    await page.context().close();
  };

  // Offers: named above the menu and on their dishes, taken off in the basket, and never more charged than shown.
  const offers = async () => {
    const promo = {description: '', percent: 0, amount_cents: 0, min_order_cents: 0, dishes: [], categories: [], orderMode: 'any', customer: 'any', oncePerCustomer: false,
      display: 'always', days: [], fromTime: '10:00', toTime: '15:00', startsOn: null, endsOn: null, coupon: ''};
    let live = [
      {...promo, id: 'pair', name: '2 für 1', type: 'bogo', percent: 100, dishes: ['3']},
      {...promo, id: 'gift', name: 'Gratis dazu', type: 'free_item', dishes: ['6'], min_order_cents: 3000},
      {...promo, id: 'new', name: 'Willkommen', type: 'cart_percent', percent: 50, customer: 'new', endsOn: berlin(0)},
      {...promo, id: 'gone', name: 'Weg', type: 'item_percent', percent: 30, dishes: ['deleted']},
    ], refuse = true;
    const {page, sent} = await open(390, {promotions: () => ({json: live}),
      orders: ({expectedCents}) => {
        if (!refuse) return {json: {id, number: 7, total: expectedCents / 100, discount: 0, status: 'NEW', dueAt: null}};
        live = []; refuse = false;
        return {status: 409, json: {error: 'No', reason: 'total', totalCents: 2180}};
      }, order: () => ({status: 404, json: {}})}, 'de');
    const plain = text => text.replace(/\u00a0/g, ' ').replace(/\s*\n+\s*/g, ' | ');
    await page.goto('/online-bestellen/');
    await page.locator('.om-offers li').nth(2).waitFor();
    assert.deepEqual((await page.locator('.om-offers li').allInnerTexts()).map(plain),
      ['2 für 1 | Bún chả vom Holzkohlegrill', 'Gratis dazu | Gratis: Mandelgelee mit Chiasamen · ab 30 €', 'Willkommen | −50 % · nur noch heute · für neue Gäste']);
    const search = page.locator('.om-search input'), foot = page.locator('.om-cart-panel .om-basket-foot'), hint = foot.locator('.om-hint');
    await search.fill('krabbenrollen');
    const nem = dish(page, 'Krabbenrollen');
    await nem.waitFor();
    assert.equal(await nem.locator('.om-offer').count(), 0);
    await nem.locator('.add').click();
    for (let i = 0; i < 2; i++) await nem.locator('.qty button').last().click();
    await openBasket(page);
    assert.equal(plain(await hint.innerText()), 'Noch 4,50 € bis „Gratis dazu“.');
    await page.locator('.om-cart-panel .om-line .qty button').last().click();
    assert.match(plain(await hint.innerText()), /^Gratis dazu: \| Mandelgelee mit Chiasamen$/);
    await hint.getByRole('button').click();
    assert.match(plain(await foot.innerText()), /Zwischensumme \| 38,50 € \| Gratis dazu \| −4,50 € \| Gesamt \| 34,00 €/);
    assert.equal(await hint.count(), 0);
    // Another basket: a second one makes the pair.
    await page.evaluate(() => sessionStorage.setItem('pickup-cart', '{"3":1}'));
    await page.reload();
    await search.fill('bún chả');
    assert.equal(plain(await dish(page, 'Bún chả').locator('.om-offer').innerText()), '2 für 1');
    await openBasket(page);
    assert.equal(await hint.innerText(), 'Leg noch eins dazu: Das günstigere ist gratis.');
    await page.locator('.om-cart-panel .om-line .qty button').last().click();
    assert.match(plain(await foot.innerText()), /21,80 € \| 2 für 1 \| −10,90 € \| Gesamt \| 10,90 €/);
    await foot.locator('.om-basket-pay').click();
    await page.locator('#pc-name').fill('Lan');
    await page.locator('#pc-phone').fill('0151 23456789');
    const pay = page.locator('.pc-submit');
    // The offer ended while the guest was typing: the new total is shown first, a second tap orders at it.
    await pay.click();
    await page.locator('[data-sonner-toast]').filter({hasText: 'Ein Preis oder Angebot hat sich gerade geändert.'}).first().waitFor();
    await page.locator('.pc-form-total').getByText('21,80').waitFor();
    await pay.click();
    await page.locator('.pc-status').waitFor();
    assert.deepEqual(sent.map(([, body]) => body.expectedCents), [1090, 2180]);
    await page.context().close();
  };

  // What the API refuses is explained, and the basket stays.
  const refusals = async () => {
    let live = menu, answer = {reason: 'pickup-time'};
    const {page, sent} = await open(390, {menu: () => ({json: live}), orders: () => ({status: 409, json: {error: 'No', ...answer}})}, 'en');
    await page.addInitScript(() => { if (!sessionStorage.getItem('pickup-cart')) sessionStorage.setItem('pickup-cart', JSON.stringify({'3': 1, '2': 2})); });
    await page.goto('/checkout');
    await page.locator('#pc-name').fill('Lan');
    await page.locator('#pc-phone').fill('0151 23456789');
    const toast = text => page.locator('[data-sonner-toast]').filter({hasText: text}).first().waitFor();
    const pay = page.locator('.pc-submit');
    await pay.click();
    await toast(/time/i);
    // The dish sold out meanwhile: it leaves the basket, the rest can still be ordered.
    answer = {reason: 'item-unavailable'};
    live = menu.map(x => x.id === '2' ? {...x, soldOut: true} : x);
    await pay.click();
    await toast(/no longer available|sold out/i);
    await page.waitForFunction(() => sessionStorage.getItem('pickup-cart') === '{"3":1}');
    // The same key again with other contents counts as another order.
    answer = {};
    await pay.click();
    await page.waitForFunction(count => window.performance.getEntriesByType('resource').filter(x => x.name.includes('action=orders')).length >= count, 3);
    await pay.click();
    await page.waitForFunction(count => window.performance.getEntriesByType('resource').filter(x => x.name.includes('action=orders')).length >= count, 4);
    const keys = sent.filter(([action]) => action === 'orders').map(([, body]) => body.key);
    assert.equal(keys[0], keys[2]);
    assert.notEqual(keys[2], keys[3]);
    assert.match(await page.locator('.pc-form-total').innerText(), /10,90/);
    await page.context().close();
  };

  try {
    await Promise.all([flow(), table(), booked(), delivered(), language(), closed(), refusals(), offers()]);
    await Promise.all(widths.map(layout));
    console.log(JSON.stringify({widths, choices: true, basket: true, pickupTime: true, coupon: true, table: true, booked: true, delivered: true, language: true, closed: true, refusals: true, offers: true, live: true, issues}, null, 1));
    assert.deepEqual(issues, []);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
