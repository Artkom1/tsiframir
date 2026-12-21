const { test, expect } = require('@playwright/test');
const reference = require('./calculations.json');
const { events } = require('../../assets/data/events.json');

const sample = {
  day: '4', month: '9', year: '1990', surname: 'Петров', name: 'Иван', patronymic: 'Иванович',
  person1Data: '30.07.1982 Петров Иван Иванович', person2Data: '15.03.1985 Иванова Анна Сергеевна',
  word: 'Мир', series: '6556', number: '8187921'
};

for (const width of [320, 1440]) {
  test('matches all seven pre-redesign results at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await page.locator('.hero .button').first().click();
    await expect(page.locator('.calculator-form input').first()).toBeInViewport();
    await expect(page.locator('.calculator-select')).toHaveValue('personalMatrix');
    await expect(page.locator('.module-tab.active')).toHaveAttribute('data-calculator', 'personalMatrix');
    for (const [id, calculation] of Object.entries(reference)) {
      if (width < 700) await page.locator('.calculator-select').selectOption(id);
      else await page.locator('[data-calculator="' + id + '"]').first().click();
      expect(await page.evaluate(() => CalculatorUI.getCurrentCalculatorId())).toBe(id);
      await expect(page.locator('.module-tab.active')).toHaveAttribute('data-calculator', id);
      for (const input of await page.locator('.calculator-form input:visible').all()) {
        await input.fill(sample[await input.getAttribute('name')]);
      }
      await page.locator('.calculator-form .btn-primary').click();
      await expect(page.locator('.result-area')).toBeVisible();
      expect(await page.evaluate(() => CalculatorUI.getLastResult())).toEqual(calculation);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

test('events recover after failure, list only public records and keep the focused link', async ({ page }) => {
  let recover = false;
  const data = ['past', 'upcoming', 'live', 'cancelled', 'draft'].map((status, i) => ({
    ...events[i % 2], id: 'example-' + i, status, edition: 'Test ' + i
  }));
  await page.route('**/api/events', route => recover
    ? route.fulfill({ json: { events: data } })
    : route.fulfill({ status: 503 }));
  await page.goto('/');
  await expect(page.locator('[data-event-fallback] a')).toHaveCount(2);
  recover = true;
  await page.getByRole('button', { name: 'Повторить загрузку' }).click();
  await expect(page.locator('[data-event-fallback]')).toBeHidden();
  await expect(page.locator('[data-upcoming-events] h3')).toHaveText(['Test 1', 'Test 2']);
  await expect(page.locator('[data-past-events] h3')).toHaveText(['Test 0', 'Test 3']);
  await expect(page.locator('[data-status="cancelled"] .tag')).toContainText('отменён');
  for (const { id, heroImage } of data.slice(0,4)) {
    await expect(page.locator('[data-event-id="' + id + '"] img')).toHaveAttribute('src', heroImage);
  }
  const link = page.locator('[data-status="live"] a');
  await link.focus();
  data[2].edition = 'Updated';
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('[data-status="live"] h3')).toHaveText('Updated');
  await expect(link).toBeFocused();
});

test('static instrument and keyboard menu on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.dial img')).toHaveCount(3);
  expect(await page.locator('.dial').evaluate(d => d.getAnimations({ subtree: true }).length)).toBe(0);
  const toggle = page.locator('[data-menu-toggle]');
  await toggle.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.locator('[data-menu] a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(page.locator('[data-menu]')).toBeHidden();
});

test('navigation and successful calculation send separate anonymous events', async ({ page }) => {
  await page.goto('/');
  const eventsOfInterest = () => page.evaluate(() =>
    (window.dataLayer || []).filter(entry => entry.event.startsWith('calculator_')));
  await page.locator('[data-analytics="calculator_open"]').evaluate(a => {
    a.addEventListener('click', event => event.preventDefault(), { once: true });
    a.click();
  });
  expect(await eventsOfInterest()).toEqual([{ event: 'calculator_open', location: 'home_callout' }]);
  await page.goto('/tools/');
  const submit = page.locator('.calculator-form .btn-primary');
  await submit.click();
  expect(await eventsOfInterest()).toEqual([]);
  for (const name of ['day', 'month', 'year', 'surname', 'name']) {
    await page.locator('.calculator-form input[name="' + name + '"]').fill(sample[name]);
  }
  await submit.click();
  expect(await eventsOfInterest()).toEqual([
    { event: 'calculator_start', calculator_id: 'personalMatrix' },
    { event: 'calculator_complete', calculator_id: 'personalMatrix' }
  ]);
});
