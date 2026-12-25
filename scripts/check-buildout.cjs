const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ baseURL: 'http://127.0.0.1:5174', reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    const requests = [],
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    let admin = true,
      enabled = false,
      preorder = false;
    const article = {
      id: '1',
      slug: 'test-post',
      status: 'published',
      title: { de: 'Testtitel' },
      body: { de: '**Berlin**' },
      seo_title: { de: 'Test SEO' },
    };
    await page.route('**/api/**', (route) => {
      const action = new URL(route.request().url()).searchParams.get('action');
      if (admin) {
        requests.push(action);
        return route.abort();
      }
      const json =
        enabled && action === 'reservation-availability'
          ? {
              lastDate: '2099-12-01',
              max_party: 5,
              preorder,
              slots: [{ at: '2099-10-01T10:00:00.000Z', time: '12:00', remaining: 3 }],
            }
          : action === 'reservations'
            ? { id: 'sample-id' }
            : action === 'announcements'
              ? [
                  {
                    id: '1',
                    kind: 'popup',
                    active: true,
                    dismissible: true,
                    content: { title: { de: 'Hallo Berlin' } },
                  },
                ]
              : action === 'posts'
                ? article
                : action === 'contact'
                  ? { ok: true }
                  : null;
      return route.fulfill({ json, status: !enabled && action === 'reservation-availability' ? 403 : 200 });
    });
    const widths = [1489, 1044, 390, 320];
    const check = async (name) => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.equal(overflow, 0, name + ' overflow ' + overflow);
    };
    await page.goto('/admin/preview');
    await page.locator('.ad-preview').waitFor();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 901 });
      for (let i = 5; i < 12; i++) {
        const key = ['media','reservations','pages','posts','forms','reports','announcements'][i-5];
        if (width <= 960) {
          await page.locator('.ow-manage').click();
          await page.locator('.ow-more [data-page=' + key + ']').click();
          await page.locator('.ow-more').waitFor({ state: 'detached' });
        } else await page.locator('.ad-sidebar [data-page=' + key + ']').click();
        // Phones show the page's name in the top bar instead of a heading.
        const title = page.locator(width <= 960 ? '.ow-bar b' : 'main h1').first();
        await title.waitFor();
        await page.locator(key === 'reservations' ? '.ow-booking' : '.studio').first().waitFor();
        if (i === 5 && width === 1489) {
          const fixture = 'public/restaurant/bun-cha.jpg';
          await page.locator('.studio input[type=file]').setInputFiles([fixture, fixture]);
          await page.locator('.media-grid .tile').nth(2).waitFor();
          const remove = page.locator('.media-grid button[aria-label^="Xóa"]').first();
          await remove.click();
          const confirm = page.getByRole('alertdialog');
          await confirm.waitFor();
          await confirm.getByRole('button', {name:'Hủy'}).click();
          await confirm.waitFor({state:'detached'});
          assert.equal(await page.locator('.media-grid .tile').count(),3);
          await page.locator('.zoom-media').first().click();
          await page.getByRole('dialog').waitFor();
          await page.keyboard.press('Escape');
          await page.getByRole('dialog').waitFor({ state: 'detached' });
        }
        if (i === 7) {
          await page.locator('[aria-label="Thêm khối"]').selectOption('hero');
          await page.locator('[aria-label="Tiêu đề de"]').fill('Willkommen');
        }
        if (i === 8) await page.getByRole('button',{name:'Viết bài'}).click();
        if (i === 11) {
          await page.getByRole('button', { name: 'Tạo thông báo' }).click();
          const sheet = page.getByRole('dialog');
          await sheet.getByRole('button', { name: 'Lưu thông báo' }).waitFor();
          assert(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), 'Announcement editor overflow');
          await page.keyboard.press('Escape');
          await sheet.waitFor({ state: 'detached' });
        }
        if (i === 10) {
          await page.getByText('30 ngày').click();
          if (width === 1489) {
            const download = page.waitForEvent('download');
            await page.getByText('Xuất CSV').click();
            const file = await download;
            assert.match(file.suggestedFilename(), /^bao-cao-/);
            const rows = await require('node:fs/promises').readFile(await file.path(), 'utf8');
            assert.match(rows, /1090/);
            assert.match(rows, /"Mở thực đơn";"148"/);
            assert.deepEqual(await page.locator('.report-path li').allInnerTexts().then(all => all.map(x => x.replace(/\s+/g, ' '))),
              ['Mở thực đơn 148 100%', 'Chọn món 61 41%', 'Tới thanh toán 34 23%', 'Đặt xong 29 20%']);
          }
        }
        if (i === 6) {
          assert.equal(await page.locator('.ow-week button[aria-pressed]').count(), 7);
          await page.getByRole('button', { name: 'Cài đặt', exact: true }).last().click();
          const sheet = page.getByRole('dialog');
          await sheet.getByLabel('Tối đa mấy khách mỗi lượt đặt').waitFor();
          assert(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth + 1), 'Reservation settings overflow');
          await page.keyboard.press('Escape');
          await sheet.waitFor({ state: 'detached' });
        }
        await page.waitForTimeout(120);
        if ([390, 1044].includes(width))
          await page.screenshot({ path: 'output/buildout-' + width + '-' + i + '.png' });
        await check(width + ' ' + (await title.innerText()));
      }
    }
    assert.deepEqual(requests, []);
    admin = false;
    await page.goto('/kontakt/');
    await page.getByRole('dialog').filter({ hasText: 'Hallo Berlin' }).waitFor();
    await page.keyboard.press('Escape');
    await page.getByText('Hallo Berlin').waitFor({ state: 'hidden' });
    await page.reload();
    await page.locator('textarea[name="message"]').waitFor();
    await page.locator('input[name="name"]').fill('Demo');
    await page.locator('input[name="email"]').fill('demo@example.org');
    await page.locator('textarea[name="message"]').fill('Testing');
    await page.locator('form:has(textarea[name="message"]) button').click();
    await page.locator('.rh-panel [role="status"]').waitFor();
    assert.equal(await page.getByText('Hallo Berlin').count(), 0);
    await check('contact');
    await page.goto('/blog/test-post/');
    await page.locator('article strong').filter({ hasText: 'Berlin' }).first().waitFor();
    assert.equal(await page.title(), 'Test SEO');
    await page.goto('/tisch-reservieren/');
    await page.locator('.rh-reserve').first().waitFor();
    assert.equal(await page.locator('form input[type="date"]').count(), 0);
    enabled = true;
    await page.reload();
    const date = page.locator('input[type="date"]');
    await date.fill('2099-10-01');
    await page.locator('.rh-reserve select').selectOption({ index: 1 });
    await page.locator('input[name="name"]').fill('Demo');
    await page.locator('input[name="phone"]').fill('123456789');
    assert.equal(await page.locator('input[name="party_size"]').getAttribute('max'), '3');
    await check('booking');
    await page.locator('.rh-reserve form button').click();
    await page.getByText(/#sample-i/).waitFor();
    // Dishes for the table: offered only where the shop wants them.
    const dishes = page.locator('.rh-reserve a[href*="reservierung="]');
    assert.equal(await dishes.count(), 0);
    preorder = true;
    await page.reload();
    await date.fill('2099-10-01');
    await page.locator('.rh-reserve select').selectOption({ index: 1 });
    await page.locator('input[name="name"]').fill('Demo');
    await page.locator('input[name="phone"]').fill('123456789');
    await page.locator('input[name="party_size"]').fill('3');
    await page.locator('.rh-reserve form button').click();
    await dishes.waitFor();
    await check('booked');
    assert.equal(await dishes.getAttribute('href'), '/online-bestellen/?reservierung=sample-id&um=2099-10-01T10%3A00%3A00.000Z&personen=3');
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        widths,
        adminViews: 7,
        previewRequests: requests.length,
        popupDismissal: true,
        contact: true,
        blog: true,
        disabledBooking: true,
        bookingRequest: true,
        bookingDishes: true,
        mediaMultiUpload: true,
        reportDownload: true,
      }),
    );
  } finally {
    await browser.close();
  }
})();
