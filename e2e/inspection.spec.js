// Info: Evidence for a review by a person: one image of each app page at
// three widths, under both templates, light and dark, with some data in
// Tasks and Notes. It asserts nothing but that each page draws. It runs only
// with INSPECTION=1, so the suite of each day does not pay for it:
//   INSPECTION=1 npm run test:e2e -- e2e/inspection.spec.js
// The images are in test-results/inspection/.
import { expect, test } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

import { openPage, waitForSettled } from './helpers/showcase.js';

const OUT = join(process.cwd(), 'test-results', 'inspection');
const WIDTHS = [375, 768, 1280];
const SELECTIONS = [
  { name: 'default-light', query: 'profile=default&scheme=light' },
  { name: 'default-dark', query: 'profile=default&scheme=dark' },
  { name: 'carbon-white', query: 'profile=carbon&scheme=white' },
  { name: 'carbon-g100', query: 'profile=carbon&scheme=g100' }
];
const PAGES = [
  { name: 'launcher', path: '/', root: 'launcher' },
  { name: 'tasks', path: '/tasks', root: 'tasks-list' },
  { name: 'notes', path: '/notes', root: 'notes-list' },
  { name: 'note-editor', path: '/notes/note-1', root: 'note-editor' },
  { name: 'showcase', path: '/showcase', root: 'showcase-index' },
  { name: 'highlights', path: '/showcase/highlights', root: 'highlights' }
];

// Some data for Tasks and Notes, in the form the apps store it
const DATA = {
  'superloom-demo:tasks': [
    { id: 'task-1', title: 'Review the component showcase', done: false, created_at: 1798329600000 },
    { id: 'task-2', title: 'Try both templates in dark and light', done: false, created_at: 1798329500000 },
    { id: 'task-3', title: 'Rename this task', done: true, created_at: 1798329400000 }
  ],
  'superloom-demo:notes': [
    { id: 'note-1', title: 'What to look at', body: 'The launcher, then each app.\nThe theme button changes template, scheme and brand.', updated_at: 1798329600000 },
    { id: 'note-2', title: 'Groceries', body: 'Milk\nBread\nEggs', updated_at: 1798243200000 }
  ]
};

test.skip(process.env.INSPECTION !== '1', 'evidence only: set INSPECTION=1');


for (const selection of SELECTIONS) {
  for (const width of WIDTHS) {
    test('inspection / ' + selection.name + ' / ' + width, async function ({ page }) {
      test.slow();
      mkdirSync(OUT, { recursive: true });
      await page.setViewportSize({ width: width, height: 800 });

      // Put the data on the device before the first page reads it
      await page.addInitScript(function (data) {
        for (const key of Object.keys(data)) {
          window.localStorage.setItem(key, JSON.stringify(data[key]));
        }
      }, DATA);
      for (const entry of PAGES) {
        const errors = await openPage(page, entry.path + '?' + selection.query);
        await expect(page.getByTestId(entry.root).first()).toBeVisible({ timeout: 20000 });
        await waitForSettled(page);
        await page.screenshot({ path: join(OUT, entry.name + '-' + selection.name + '-' + width + '.png'), fullPage: entry.name !== 'highlights' && entry.name !== 'showcase' });
        expect(errors, entry.name).toEqual([]);
      }

      // The theme bar of an app, open
      await openPage(page, '/tasks?' + selection.query);
      await page.getByTestId('app-theme').click();
      await expect(page.getByTestId('explorer')).toBeVisible();
      await page.screenshot({ path: join(OUT, 'tasks-theme-bar-' + selection.name + '-' + width + '.png') });
    });
  }
}
