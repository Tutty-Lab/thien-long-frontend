const {chromium} = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  const checks = [];
  try {
    const page = await browser.newPage({baseURL:'http://127.0.0.1:5174', reducedMotion:'reduce'});
    page.setDefaultTimeout(8000);
    await page.addInitScript(() => {
      localStorage.setItem('tl-language','vi');
      localStorage.setItem('tl-consent',JSON.stringify({at:Date.now()}));
    });
    await page.goto('/speisekarte/#huhn',{waitUntil:'domcontentloaded'});
    const trigger = page.locator('.rh-language');
    await trigger.filter({hasText:'VI'}).waitFor();
    for (const width of [1044, 1001, 768, 390, 320]) {
      await page.setViewportSize({width,height:901});
      const next = (await trigger.innerText()) === 'EN' ? 'VI' : 'EN';
      await page.evaluate(() => document.fonts.ready);
      await trigger.click();
      const popup = page.getByRole('listbox');
      await popup.waitFor();
      await page.waitForFunction(() => document.querySelector('[role=listbox]')?.getBoundingClientRect().top >= document.querySelector('.rh-language').getBoundingClientRect().bottom);
      await popup.evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
      const box = await popup.boundingBox();
      const button = await trigger.boundingBox();
      assert(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= 901);
      assert(Math.abs(box.x + box.width - button.x - button.width) <= 1);
      assert.equal(await popup.getByRole('option').count(),3);
      assert(await popup.evaluate(el => el.scrollHeight <= el.clientHeight && el.querySelector('[role=option]:last-child').getBoundingClientRect().bottom <= el.getBoundingClientRect().bottom));
      await page.keyboard.press('Escape');
      await popup.waitFor({state:'hidden'});
      await trigger.click();
      await page.getByRole('option',{name:next,exact:true}).click();
      await trigger.filter({hasText:next}).waitFor();
      checks.push({width,gap:box.y-button.y-button.height,options:3,escape:true,languageChange:true});
    }
    console.log(JSON.stringify({task_id:'TL-language-popup',specification:'Language popup on /speisekarte/#huhn',acceptance:'Below trigger, right aligned, in viewport, all options visible, Escape and language switch work',checks},null,2));
  } finally {
    await browser.close();
  }
})();
