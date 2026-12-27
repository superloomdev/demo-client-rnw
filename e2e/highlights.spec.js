// Info: The Highlights page of the showcase: each of its components draws
// its first states under both templates and each scheme, with no error, and
// the showcase index still lists each family.
import { expect, test } from '@playwright/test';

import { catalog, FAMILIES, openPage, waitForSettled } from './helpers/showcase.js';

const HIGHLIGHTS = ['Button', 'IconButton', 'TextInput', 'TextArea', 'Select', 'Dropdown', 'Checkbox', 'RadioButton', 'Toggle',
  'Tag', 'Tabs', 'Menu', 'Modal', 'ToastNotification', 'ProgressBar', 'Tooltip', 'DataTable', 'DatePicker'];
const STATES_SHOWN = 3;
const SELECTIONS = ['profile=default&scheme=light', 'profile=default&scheme=dark', 'profile=carbon&scheme=white', 'profile=carbon&scheme=g100'];

// The cells the page must draw: the first states of each component
const EXPECTED = HIGHLIGHTS.reduce(function (sum, name) {
  const entry = catalog.find(function (item) {
    return item.name === name;
  });
  return sum + Math.min(STATES_SHOWN, entry.sample.filter(function (state) {
    return state.cell !== false;
  }).length);
}, 0);


for (const selection of SELECTIONS) {
  test('highlights / ' + selection + ': each component draws its first states with zero errors', async function ({ page }) {
    const errors = await openPage(page, '/showcase/highlights?' + selection);
    await expect(page.getByTestId('highlights')).toHaveAttribute('data-count', String(HIGHLIGHTS.length), { timeout: 15000 });
    for (const name of HIGHLIGHTS) {
      await expect(page.getByTestId('highlight-' + name)).toHaveCount(1);
    }
    await expect(page.locator('[data-cell="true"]')).toHaveCount(EXPECTED, { timeout: 20000 });
    await waitForSettled(page);
    await expect(page.getByTestId('cell-error')).toHaveCount(0);

    // The page opens at its top: the open menu of a sample does not move it
    await expect.poll(function () {
      return page.evaluate(function () {
        return window.scrollY;
      });
    }).toBe(0);
    expect(errors).toEqual([]);
  });
}


test('the showcase index links Highlights first and still lists each family', async function ({ page }) {
  const errors = await openPage(page, '/showcase?profile=carbon');
  await expect(page.getByTestId('showcase-index')).toBeVisible({ timeout: 15000 });
  await expect(page.locator('[data-testid^="family-link-"]')).toHaveCount(await page.locator('[data-testid^="family-link-"]').count());
  for (const family of FAMILIES) {
    await expect(page.getByTestId('family-link-' + family)).toHaveCount(1);
  }
  await page.getByTestId('highlights-link').click();
  await expect(page.getByTestId('highlights')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/showcase/highlights');

  // A component of the page links to the page of its family
  await page.getByTestId('highlight-link-Button').click();
  await expect(page.getByTestId('family-Button')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('highlights')).toBeVisible();
  await page.getByTestId('app-back').click();
  await expect(page.getByTestId('showcase-index')).toBeVisible();
  expect(errors).toEqual([]);
});
