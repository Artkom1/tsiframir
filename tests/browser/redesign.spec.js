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
  await expect(page.locator('[data-upcoming-events] a').first()).toBeFocused();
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
  recover = false;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('[data-stale]')).toBeVisible();
  await expect(link).toBeFocused();
  await page.locator('[data-stale] button').click();
  await expect(page.locator('[data-stale] p')).toContainText('Повторная попытка не удалась');
  await expect(page.locator('[data-stale] button')).toBeFocused();
  recover = true;
  await page.locator('[data-stale] button').click();
  await expect(page.locator('[data-stale]')).toHaveCount(0);
  await expect(page.locator('[data-upcoming-events] a').first()).toBeFocused();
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

test('archive deep link reaches the event list', async ({ page }) => {
  await page.goto('/#archive-title');
  await expect(page.locator('#archive-title [data-event-id]').first()).toBeInViewport();
});

test('both compatibility dates must exist before tracking or calculating', async ({ page }) => {
  await page.goto('/tools/');
  await page.locator('.module-tab[data-calculator="compatibility"]').click();
  const first = page.locator('input[name="person1Data"]');
  await first.fill('31.02.1990 Иванов Иван');
  await page.locator('input[name="person2Data"]').press('Enter');
  await expect(first).toBeFocused();
  await expect(page.locator('[data-field="person1Data"]')).toHaveText('Некорректная дата');
  for (const invalid of ['person1Data', 'person2Data']) {
    for (const key of ['person1Data', 'person2Data']) {
      await page.locator('input[name="' + key + '"]').fill(key === invalid ? '31.02.1990 Петров Иван' : sample[key]);
    }
    await page.locator('input[name="' + (invalid === 'person1Data' ? 'person2Data' : 'person1Data') + '"]').press('Enter');
    await expect(page.locator('input[name="' + invalid + '"]')).toBeFocused();
    await expect(page.locator('[data-field="' + invalid + '"]')).toHaveText('Некорректная дата');
    expect(await page.evaluate(() => CalculatorUI.getLastResult())).toBeNull();
    expect(await page.evaluate(() => (window.dataLayer || []).some(x => x.event === 'calculator_start'))).toBe(false);
  }
});

test('print view omits calculator inputs and switcher but keeps results', async ({ page }) => {
  await page.goto('/tools/');
  for (const name of ['day', 'month', 'year', 'surname', 'name']) {
    await page.locator('input[name="' + name + '"]').fill(sample[name]);
  }
  await page.locator('.calculator-form .btn-primary').click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.module-selector')).toBeHidden();
  await expect(page.locator('.calculator-form')).toBeHidden();
  await expect(page.locator('.result-area')).toBeVisible();
});

test('late optional analysis cannot enter a newer result or another module', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.fetch;
    window.fetch = (url, options) => {
      if (url !== '/api/ai-interpretation') return original(url, options);
      window.pending = options.signal;
      return new Promise(resolve => {
        window.deliver = () => resolve(Response.json({ success: true, analysis: { text: 'Late' } }));
      });
    };
  });
  await page.goto('/tools/');
  await page.locator('.module-tab[data-calculator="birthDate"]').click();
  for (const key of ['day', 'month', 'year']) await page.locator('input[name="' + key + '"]').fill(sample[key]);
  const submit = page.locator('.calculator-form .btn-primary');
  await submit.click();
  await page.locator('.btn-ai').click();
  const day = page.locator('input[name="day"]');
  const month = page.locator('input[name="month"]');
  await day.fill('31');
  await month.fill('2');
  await submit.click();
  await expect(day).toBeFocused();
  await expect(day).toHaveAttribute('aria-invalid', 'true');
  expect(await page.evaluate(() => {
    window.deliver();
    return window.pending.aborted && CalculatorUI.getLastResult() === null;
  })).toBe(true);
  await expect(page.locator('.result-empty')).toHaveCount(1);
  await month.fill('3');
  await expect(day).toHaveAttribute('aria-invalid', 'false');
  await submit.click();
  for (const action of [submit, page.locator('.module-tab[data-calculator="personalMatrix"]')]) {
    await page.locator('.btn-ai').click();
    await action.click();
    expect(await page.evaluate(() => {
      window.deliver();
      return window.pending.aborted;
    })).toBe(true);
    await expect(page.locator('.ai-analysis-section')).toHaveCount(0);
  }
});

test('interest form starts even with legacy media query listeners', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = query => Object.defineProperty(original(query), 'addEventListener', { value: undefined });
  });
  await page.goto('/forums/');
  await expect(page.locator('[data-interest-form] [name="startedAt"]')).toHaveValue(/^\d+$/);
});

test('missing calculator assets allow retry without a script exception', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  for (const asset of ['calculator-core', 'calculator-registry', 'calculator-validation', 'calculator-ui', 'calculators']) {
    await page.route('**/' + asset + '.js*', route => route.abort(), { times: 1 });
    await page.goto('/tools/');
    await expect(page.getByRole('alert')).toContainText('Не удалось загрузить');
    await page.getByRole('link', { name: 'Повторить загрузку' }).click();
    await expect(page.locator('.calculator-select')).toHaveValue('personalMatrix');
  }
  expect(errors).toEqual([]);
});

test('archive and dates remain accessible when event scripts fail', async ({ page }) => {
  for (const script of ['forums', 'events']) {
    const pattern = new RegExp('/assets/js/' + script + '[.]js');
    await page.route(pattern, route => route.abort());
    for (const path of ['/', '/forums/']) {
      await page.goto(path);
      await expect(page.locator('[data-upcoming-events]')).toContainText('обновите страницу');
      await expect(page.locator('[data-past-events]')).not.toContainText('Загружаем');
      const archive = page.locator('[data-event-fallback]');
      await expect(archive).toBeVisible();
      await expect(archive.locator('a')).toHaveCount(2);
      await expect(archive).toContainText('1 ноября 2026');
      await expect(archive).toContainText('13–14 июня 2026');
    }
    await page.unroute(pattern);
  }
});

test('resubmitting with an invalid month clears the previous day error', async ({ page }) => {
  await page.goto('/tools/');
  await page.locator('.module-tab[data-calculator="birthDate"]').click();
  const day = page.locator('input[name="day"]');
  const month = page.locator('input[name="month"]');
  await day.fill('31');
  await month.fill('2');
  await page.locator('input[name="year"]').fill('1990');
  await month.press('Enter');
  await expect(day).toBeFocused();
  for (const value of ['13', '1.5', '2e0']) {
    await month.fill(value);
    await month.press('Enter');
    await expect(month).toBeFocused();
    await expect(day).toHaveAttribute('aria-invalid', 'false');
    await expect(month).toHaveAttribute('aria-invalid', 'true');
  }
});

test('archive day headings remain available in keyboard disclosures', async ({ page }) => {
  await page.goto('/forums/2026-saint-petersburg/');
  const summaries = page.locator('.schedule-day summary');
  await expect(summaries.locator('h3')).toHaveCount(2);
  const day = page.locator('.schedule-day ol').first();
  await summaries.first().press('Enter');
  await expect(day).toBeHidden();
  await summaries.first().press('Space');
  await expect(day).toBeVisible();
});

test('archive keeps keyboard focus if an event disappears', async ({ page }) => {
  const data = [{ ...events[0], id: 'future', status: 'upcoming' }, ...events.map(e => ({ ...e, status: 'past' }))];
  await page.route('**/api/events', route => route.fulfill({ json: { events: data } }));
  await page.goto('/forums/');
  const archive = page.locator('[data-past-events]');
  const links = archive.locator('a');
  await expect(links).toHaveCount(2);
  await links.first().focus();
  for (const count of [1, 0]) {
    data.splice(1, 1);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(links).toHaveCount(count);
    await expect(count ? links.first() : archive).toBeFocused();
  }
});

test('late poster downloads keep mobile event text in place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/img/*.webp', async route => {
    await gate;
    await route.continue();
  });
  await page.goto('/forums/', { waitUntil: 'domcontentloaded' });
  const posters = page.locator('.forum-card-image');
  await expect(posters).toHaveCount(2);
  await page.evaluate(() => document.fonts.ready);
  const positions = () => page.locator('.forum-card-copy').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().top + scrollY));
  const before = await positions();
  const frames = page.locator('.forum-art');
  const backgrounds = await frames.evaluateAll(nodes => nodes.map(n => getComputedStyle(n).backgroundImage));
  release();
  expect(backgrounds).toEqual(['none', 'none']);
  for (const poster of await posters.all()) {
    await poster.scrollIntoViewIfNeeded();
    await poster.evaluate(img => img.decode());
  }
  await expect(frames.first()).toHaveCSS('background-image', /seminar-kuznetsov-cover/);
  expect(await positions()).toEqual(before);
});
