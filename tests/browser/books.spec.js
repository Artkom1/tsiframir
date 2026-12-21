const { test, expect } = require('@playwright/test');

test('each book opens its own description before any email action', async ({ page }) => {
  await page.goto('/#books');
  const books = page.locator('.book');
  await expect(books).toHaveCount(5);
  const descriptions = new Set();
  for (const [index, book] of (await books.all()).entries()) {
    const title = await book.locator('strong').innerText();
    const cover = await book.locator('img').evaluate(image => image.src);
    if (index % 2) await book.press('Enter');
    else await book.locator('img').click();
    const dialog = page.getByRole('dialog', { name: title });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('img')).toHaveJSProperty('src', cover);
    const description = await dialog.locator('p').innerText();
    expect(description.length).toBeGreaterThan(80);
    descriptions.add(description);
    await expect(dialog.getByRole('link')).toHaveAttribute('href', /^mailto:kisl506@mail\.ru\?subject=Книга /);
    if (index === 0) await page.mouse.click(5, 5);
    else if (index % 2) await page.keyboard.press('Escape');
    else await dialog.getByRole('button', { name: 'Закрыть' }).click();
    await expect(dialog).toBeHidden();
    await expect(book).toBeFocused();
    await expect(page).toHaveURL(/\/#books$/);
  }
  expect(descriptions.size).toBe(5);
});

test('book descriptions remain available without scripts', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, reducedMotion: 'reduce' });
  await page.goto(baseURL + '/#books');
  await page.locator('summary.book').first().press('Enter');
  await expect(page.locator('.book-info p').first()).toBeVisible();
  await page.close();
});

for (const path of ['/', '/forums/']) {
  test('posters occupy equal frames on ' + path, async ({ page }) => {
    await page.goto(path);
    const posters = page.locator('.forum-card-image');
    await expect(posters).toHaveCount(2);
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const sizes = await posters.evaluateAll(items => items.map(item => [
        item.clientWidth, item.clientHeight, getComputedStyle(item).objectFit
      ]));
      expect(sizes[0][1]).toBeGreaterThan(0);
      expect(sizes[0][2]).toBe('contain');
      expect(sizes[0]).toEqual(sizes[1]);
    }
  });
}
