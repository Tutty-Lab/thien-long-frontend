const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
  const widths = [320, 390, 768, 961, 1169, 1489];
  const errors = [];
  let saved;
  try {
    const p = await browser.newPage({
      baseURL: 'http://127.0.0.1:5174',
      viewport: { width: 1169, height: 901 },
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(9500);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem('tl-language', 'vi');
      localStorage.setItem('tl-consent', JSON.stringify({ at: Date.now() }));
    });
    await p.route('**/api/**', (r) => {
      const req = r.request(),
        a = new URL(req.url()).searchParams.get('action');
      if (a === 'admin-posts' && ['POST', 'PATCH'].includes(req.method())) {
        saved = { ...req.postDataJSON(), id: '00000000-0000-4000-8000-000000000002' };
        return r.fulfill({ json: { id: saved.id } });
      }
      if (req.method() !== 'GET') {
        errors.push(a);
        return r.abort();
      }
      const fixtures = {
        session: { authenticated: true },
        'admin-counts': { forms: 0, reservations: 0 },
        'admin-posts': saved ? [saved] : [],
        posts: saved?.status === 'published' ? saved : null,
      };
      return r.fulfill({ json: fixtures[a] ?? (a.startsWith('admin-') ? [] : null) });
    });
    const check = async (screen) => {
      await p.evaluate(() => document.fonts.ready);
      for (const width of widths) {
        await p.setViewportSize({ width, height: 901 });
        const overflow = await p.evaluate(() => {
          const els = [
            document.documentElement,
            ...document.querySelectorAll(
              '.article-editor,.post-preview,.post-scroll,.post-studio,.post-row,.post-options,.article-copy',
            ),
          ];
          return els
            .filter((e) => e.scrollWidth > e.clientWidth + 1)
            .map((e) => e.className + ' ' + (e.scrollWidth - e.clientWidth));
        });
        assert.deepEqual(overflow, [], screen + ' ' + width + ': ' + overflow);
      }
    };
    const editor = p.locator('.article-editor [contenteditable]');
    const button = (name) => p.getByRole('button', { name, exact: true });
    const paste = async (text, html = '') => {
      await editor.focus();
      await editor.evaluate(
        (el, [t, h]) => {
          const data = new DataTransfer();
          data.setData('text/plain', t);
          if (h) data.setData('text/html', h);
          el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
        },
        [text, html],
      );
    };
    await p.goto('/admin/preview');
    await p.locator('.ad-sidebar [data-page=pages]').click();
    await p.locator('[aria-label="Chọn trang"]').waitFor();
    assert.equal(await p.locator('[aria-label="Chọn trang"] option').count(), 5);
    await p.locator('[aria-label="Thêm khối"]').selectOption('richtext');
    await paste('## Thực đơn\n\n- Phở bò\n- Bún chả');
    await button('Xem trước').click();
    await p.locator('.public-blocks .article-copy h2').waitFor();
    assert.equal(await p.locator('.public-blocks li').count(), 2);
    await p.goto('/admin');
    await p.locator('.ad-sidebar [data-page=posts]').click();
    const first = p.locator('.post-row').first();
    await first.waitFor();
    await check('list');
    await first.click();
    await editor.locator('h2').first().waitFor();
    assert.doesNotMatch(await editor.innerText(), /^## /m);
    await button('Danh sách bài viết').click();
    await button('Viết bài').click();
    await editor.waitFor();
    await p
      .locator('.post-draft [value=vi], .post-draft [data-slot=toggle-group-item]')
      .filter({ hasText: 'VI' })
      .click();
    await paste(
      '```markdown\n# Ăn gì ở Đức?\n\nMời **bạn** ghé.\n\n## Món ngon\n- Bún chả\n- Phở bò\n\n[Đặt món](/online-bestellen/)\n```',
    );
    assert.equal(await p.locator('.post-title').inputValue(), 'Ăn gì ở Đức?');
    assert.equal(await p.locator('.post-options input').first().inputValue(), 'an-gi-o-duc');
    assert.equal(await editor.locator('li').count(), 2);
    assert.equal(await editor.locator('strong').innerText(), 'bạn');
    await editor.press('Control+End');
    await paste(' Mở cửa');
    assert.equal(await editor.locator('p').last().innerText(), 'Đặt món Mở cửa');
    await check('editor');
    await button('Xem trước').click();
    const preview = p.locator('.post-preview');
    await preview.waitFor();
    assert.equal(saved, undefined);
    assert.equal(await preview.locator('article h1').innerText(), 'Ăn gì ở Đức?');
    assert.equal(await preview.locator('article h2').innerText(), 'Món ngon');
    assert.equal(await preview.locator('li').count(), 2);
    assert.equal(await preview.locator('.article-copy a').getAttribute('href'), '/online-bestellen/');
    await check('preview');
    await p.keyboard.press('Escape');
    await preview.waitFor({ state: 'hidden' });
    await p.locator('.post-draft [data-slot=toggle-group-item]').filter({ hasText: 'DE' }).click();
    await paste(
      'Willkommen\nHallo Gast\n1. Pho\n2. Tee',
      '<h1>Willkommen</h1><p style="font:50px Georgia;color:red">Hallo <strong>Gast</strong></p><ol><li>Pho</li><li>Tee</li></ol><script>window.bad=true</script>',
    );
    assert.equal(await editor.locator('strong').innerText(), 'Gast');
    assert.equal(await editor.locator('ol li').count(), 2);
    assert.equal(await editor.locator('[style],script').count(), 0);
    assert.match(
      await editor
        .locator('p')
        .first()
        .evaluate((e) => getComputedStyle(e).fontFamily),
      /Be Vietnam Pro/,
    );
    await button('Lưu nháp').click();
    await first.filter({ hasText: 'Bản nháp' }).waitFor();
    assert.equal(saved.status, 'draft');
    assert.match(saved.body.vi, /\*\*bạn\*\*/);
    assert.doesNotMatch(saved.body.de, /font:|Georgia|script/);
    await first.click();
    await editor.locator('strong').waitFor();
    assert.equal(await editor.locator('strong').innerText(), 'Gast');
    await button('Xuất bản').click();
    await first.filter({ hasText: 'Đã đăng' }).waitFor();
    await p.goto('/blog/' + saved.slug + '/');
    await p.locator('.live-article').waitFor();
    assert.equal(await p.locator('.live-article strong').innerText(), 'bạn');
    await check('published');
    assert.deepEqual(errors, []);
    console.log(
      JSON.stringify({
        task_id: 'TL-F22-EDITOR',
        widths,
        mocked: true,
        markdown: true,
        html: true,
        preview: true,
        draft: true,
        publish: true,
        errors,
      }),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
