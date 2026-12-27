// Info: The launcher and the two apps end to end, under both templates:
// the launcher opens each app with no page load, Tasks and Notes do their
// work through the library's components, the data is on the device after a
// reload, and the theme bar of an app changes the template while it runs.
import { expect, test } from '@playwright/test';

import { PROFILES, openPage } from './helpers/showcase.js';


for (const profile of PROFILES) {

  test('launcher / ' + profile + ': three cards, each opens its app with no page load, back returns', async function ({ page }) {
    const errors = await openPage(page, '/?profile=' + profile);
    await expect(page.getByTestId('launcher')).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('app-title')).toHaveText('Superloom Demo');
    await expect(page.locator('[data-testid^="launcher-card-"]')).toHaveCount(3);
    await expect(page.getByTestId('app-back')).toHaveCount(0);

    // A page load would drop this mark
    await page.evaluate(function () {
      window.launcherMark = 'kept';
    });
    for (const [shape, root] of [['tasks', 'tasks'], ['notes', 'notes'], ['showcase', 'showcase-index']]) {
      await page.getByTestId('launcher-card-' + shape).click();
      await expect(page.getByTestId(root)).toBeVisible();
      expect(new URL(page.url()).pathname).toBe('/' + shape);
      expect(new URL(page.url()).searchParams.get('profile')).toBe(profile);
      await page.getByTestId('app-back').click();
      await expect(page.getByTestId('launcher')).toBeVisible();
    }
    expect(await page.evaluate(function () {
      return window.launcherMark;
    })).toBe('kept');

    // The back button of the browser follows the same pages
    await page.getByTestId('launcher-card-tasks').click();
    await expect(page.getByTestId('tasks')).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('launcher')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('tasks / ' + profile + ': add, complete, filter, rename, delete, and the data is there after a reload', async function ({ page }) {
    const errors = await openPage(page, '/tasks?profile=' + profile);
    await expect(page.getByTestId('tasks-empty')).toContainText('No tasks yet');
    await expect(page.getByTestId('tasks-add')).toBeDisabled();

    // Add two tasks: the newest is first
    for (const title of ['Buy milk', 'Call the bank']) {
      await page.getByTestId('tasks-draft').fill(title);
      await page.getByTestId('tasks-add').click();
    }
    await expect(page.getByTestId('task-row')).toHaveCount(2);
    await expect(page.getByTestId('task-row').first()).toContainText('Call the bank');
    await expect(page.getByTestId('tasks-draft')).toHaveValue('');
    await expect(page.getByTestId('tasks-filter')).toContainText('All (2)');

    // Complete one, then read each filter
    await page.getByTestId('task-row').filter({ hasText: 'Buy milk' }).getByRole('checkbox').click();
    await expect(page.getByTestId('task-row').filter({ hasText: 'Buy milk' })).toHaveAttribute('data-done', 'true');
    await expect(page.getByTestId('tasks-filter')).toContainText('Open (1)');
    await expect(page.getByTestId('tasks-filter')).toContainText('Done (1)');
    await page.getByTestId('tasks-filter').getByRole('tab').nth(2).click();
    await expect(page.getByTestId('task-row')).toHaveCount(1);
    await expect(page.getByTestId('task-row')).toContainText('Buy milk');
    await page.getByTestId('tasks-filter').getByRole('tab').nth(1).click();
    await expect(page.getByTestId('task-row')).toContainText('Call the bank');
    await page.getByTestId('tasks-filter').getByRole('tab').nth(0).click();

    // The data is on the device: a reload shows the same list
    await page.reload();
    await expect(page.getByTestId('task-row')).toHaveCount(2);
    await expect(page.getByTestId('task-row').filter({ hasText: 'Buy milk' })).toHaveAttribute('data-done', 'true');
    await expect(page.getByTestId('task-row').filter({ hasText: 'Call the bank' })).toHaveAttribute('data-done', 'false');

    // Rename through the menu and the dialog
    await page.getByTestId('task-row').filter({ hasText: 'Call the bank' }).getByTestId('task-menu').getByRole('button').click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await page.getByTestId('tasks-rename-title').fill('Call the bank on Monday');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('task-row').first()).toContainText('Call the bank on Monday');

    // Delete asks first: Cancel keeps the task, Delete removes it
    await page.getByTestId('task-row').filter({ hasText: 'Buy milk' }).getByTestId('task-menu').getByRole('button').click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId('task-row')).toHaveCount(2);
    await page.getByTestId('task-row').filter({ hasText: 'Buy milk' }).getByTestId('task-menu').getByRole('button').click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByTestId('task-row')).toHaveCount(1);
    await page.reload();
    await expect(page.getByTestId('task-row')).toHaveCount(1);
    await expect(page.getByTestId('task-row')).toContainText('Call the bank on Monday');
    expect(errors).toEqual([]);
  });

  test('notes / ' + profile + ': create, edit, search, delete, and the data is there after a reload', async function ({ page }) {
    const errors = await openPage(page, '/notes?profile=' + profile);
    await expect(page.getByTestId('notes-empty')).toContainText('No notes yet');

    // Write two notes
    for (const [title, body] of [['Groceries', 'Milk\nBread'], ['Ideas', 'A walk in the park']]) {
      await page.getByTestId('notes-new').click();
      await expect(page.getByTestId('note-editor')).toBeVisible();
      await expect(page.getByTestId('note-save')).toBeDisabled();
      await page.getByTestId('note-title').fill(title);
      await page.getByTestId('note-body').fill(body);
      await page.getByTestId('note-save').click();
      await expect(page.getByTestId('notes')).toBeVisible();
    }
    await expect(page.getByTestId('note-card')).toHaveCount(2);
    await expect(page.getByTestId('note-card').first()).toContainText('Ideas');
    await expect(page.getByTestId('note-card').nth(1)).toContainText('Milk');

    // Search reads the title and the body
    await page.getByTestId('notes-search').fill('bread');
    await expect(page.getByTestId('note-card')).toHaveCount(1);
    await expect(page.getByTestId('note-card')).toContainText('Groceries');
    await page.getByTestId('notes-search').fill('nothing has this');
    await expect(page.getByTestId('notes-empty')).toContainText('No note has this text');
    await page.getByTestId('notes-search').fill('');

    // Edit a note: it moves to the first place
    await page.getByTestId('note-card').filter({ hasText: 'Groceries' }).click();
    await expect(page.getByTestId('note-title')).toHaveValue('Groceries');
    await page.getByTestId('note-body').fill('Milk\nBread\nEggs');
    await page.getByTestId('note-save').click();
    await expect(page.getByTestId('note-card').first()).toContainText('Groceries');

    // The data is on the device
    await page.reload();
    await expect(page.getByTestId('note-card')).toHaveCount(2);
    await page.getByTestId('note-card').filter({ hasText: 'Groceries' }).click();
    await expect(page.getByTestId('note-body')).toHaveValue('Milk\nBread\nEggs');

    // Delete asks first
    await page.getByTestId('note-delete').click();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId('note-editor')).toBeVisible();
    await page.getByTestId('note-delete').click();
    await page.getByTestId('note-delete-dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByTestId('note-card')).toHaveCount(1);
    await expect(page.getByTestId('note-card')).toContainText('Ideas');
    await page.reload();
    await expect(page.getByTestId('note-card')).toHaveCount(1);

    // An address of a note that is not there says so
    await page.goto('/notes/no-such-note?profile=' + profile);
    await expect(page.getByTestId('note-missing')).toBeVisible();
    expect(errors).toEqual([]);
  });

}


test('the theme bar of an app changes template, scheme and brand while the app runs', async function ({ page }) {
  const errors = await openPage(page, '/tasks?profile=default');
  await expect(page.getByTestId('explorer')).toHaveCount(0);
  const before = await page.getByTestId('tasks').evaluate(function (node) {
    return window.getComputedStyle(node).backgroundColor;
  });
  await page.getByTestId('app-theme').click();
  await expect(page.getByTestId('explorer-template')).toBeVisible();
  await expect(page.getByTestId('explorer-scheme')).toBeVisible();
  await expect(page.getByTestId('explorer-brand')).toBeVisible();
  await expect(page.getByTestId('explorer-form')).toHaveCount(0);

  // Select the carbon template, then its darkest scheme
  await page.getByTestId('explorer-template').click();
  await page.getByRole('option', { name: 'carbon' }).click();
  expect(new URL(page.url()).searchParams.get('profile')).toBe('carbon');
  await page.getByTestId('explorer-scheme').click();
  await page.getByRole('option', { name: 'g100' }).click();
  expect(new URL(page.url()).searchParams.get('scheme')).toBe('g100');
  const after = await page.getByTestId('tasks').evaluate(function (node) {
    return window.getComputedStyle(node).backgroundColor;
  });
  expect(after).toBe('rgb(22, 22, 22)');
  expect(before).not.toBe(after);

  // The selection goes with the user to the launcher
  await page.getByTestId('app-back').click();
  await expect(page.getByTestId('launcher')).toBeVisible();
  expect(new URL(page.url()).searchParams.get('profile')).toBe('carbon');
  expect(new URL(page.url()).searchParams.get('scheme')).toBe('g100');
  expect(errors).toEqual([]);
});


test('the accessible controls of the launcher and of Tasks are the same under both templates', async function ({ page }) {
  const trees = {};
  for (const profile of PROFILES) {
    trees[profile] = [];
    for (const path of ['/', '/tasks']) {
      await openPage(page, path + '?profile=' + profile);
      await expect(page.getByTestId('app-header')).toBeVisible({ timeout: 15000 });
      if (path === '/tasks') {
        // Start each template with no stored task
        await page.evaluate(function () {
          window.localStorage.clear();
        });
        await page.reload();
        await page.getByTestId('tasks-draft').fill('One task');
        await page.getByTestId('tasks-add').click();
        await expect(page.getByTestId('task-row')).toHaveCount(1);
      }
      trees[profile].push(await page.evaluate(function () {
        return Array.from(document.querySelectorAll('[role], input, a')).filter(function (node) {
          return node.getAttribute('aria-hidden') !== 'true' && node.getAttribute('role') !== 'img';
        }).map(function (node) {
          return (node.getAttribute('role') || node.tagName.toLowerCase()) + ':' + (node.getAttribute('aria-label') || node.textContent || '').trim();
        });
      }));
    }
  }
  expect(trees.default[0].length).toBeGreaterThan(3);
  expect(trees.default[1]).toContain('list:One task');
  expect(trees.default[1].filter(function (line) {
    return line.startsWith('checkbox:');
  }).length).toBe(1);
  expect(trees.default).toEqual(trees.carbon);
});


for (const profile of PROFILES) {

  test('layout at 375 / ' + profile + ': the card text clears the arrow, the buttons have the height of their field, the placeholder fits', async function ({ page }) {
    await page.setViewportSize({ width: 375, height: 800 });

    // Launcher: no line of a card runs under the arrow of the card
    const errors = await openPage(page, '/?profile=' + profile);
    await expect(page.locator('[data-testid^="launcher-card-"]')).toHaveCount(3);
    const overlaps = await page.locator('[data-testid^="launcher-card-"]').evaluateAll(function (cards) {
      return cards.map(function (card) {
        const icons = card.querySelectorAll('svg');
        const arrow = icons[icons.length - 1].getBoundingClientRect();
        const range = document.createRange();
        let right = 0;
        const walker = document.createTreeWalker(card, window.NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          range.selectNodeContents(walker.currentNode);
          for (const rect of range.getClientRects()) {
            right = Math.max(right, rect.right);
          }
        }
        return right > arrow.left;
      });
    });
    expect(overlaps).toEqual([false, false, false]);

    // Tasks and Notes: the button has the top and the height of the field beside it
    for (const entry of [{ path: '/tasks', button: 'tasks-add' }, { path: '/notes', button: 'notes-new' }]) {
      await openPage(page, entry.path + '?profile=' + profile);
      await expect(page.getByTestId(entry.button)).toBeVisible({ timeout: 15000 });
      const boxes = await page.getByTestId(entry.button).evaluate(function (button) {
        const field = button.previousElementSibling.getBoundingClientRect();
        const own = button.getBoundingClientRect();
        return { top: own.top - field.top, height: own.height - field.height };
      });
      expect(boxes, entry.path).toEqual({ top: 0, height: 0 });
    }

    // Notes: the placeholder of the search field is not cut
    const room = await page.getByTestId('notes-search').evaluate(function (input) {
      const style = window.getComputedStyle(input);
      const context = document.createElement('canvas').getContext('2d');
      context.font = style.font;
      const text = context.measureText(input.getAttribute('placeholder')).width;
      return input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - text;
    });
    expect(room >= 0).toBe(true);
    expect(errors).toEqual([]);
  });

}
