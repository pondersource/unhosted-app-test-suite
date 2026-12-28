// What only the stand-in offers: control over the storage from the test.
const { test: base, expect } = require('@playwright/test');
const { fixtures } = require('../kit/playwright.cjs');

const test = base.extend(fixtures);
const title = page => page.evaluate(() => rs.notes.client.getObject('first').then(note => note && note.title));
const save = (page, value) => page.evaluate(value => rs.notes.client.storeObject('note', 'first', { title: value }), value);

test('starts connected, and the test sees and changes the storage', async ({ page, storage }) => {
  await page.goto('/stub/');
  await expect(page.locator('.rs-widget')).toHaveClass(/rs-state-connected/);
  await save(page, 'One');
  await expect.poll(() => storage.json('/notes/first')?.title).toBe('One');
  expect(storage.contentType('/notes/first')).toBe('application/json; charset=UTF-8');

  await storage.write('/notes/first', { title: 'From elsewhere' });
  expect(await title(page)).toBe('From elsewhere');
  expect(await page.evaluate(() => changes.map(change => change.origin))).toEqual(['remote']);

  await storage.remove('/notes/first');
  expect(await title(page)).toBeUndefined();
});

test('a new device gets the documents and later changes', async ({ page, newDevice, storage }) => {
  await storage.write('/notes/first', { title: 'One' });
  await page.goto('/stub/');
  const other = await newDevice();
  await other.goto('/stub/');
  await expect.poll(() => title(other)).toBe('One');
  await save(other, 'Two');
  await expect.poll(() => title(page)).toBe('Two');
});

test('saves offline and syncs later', async ({ page, storage }) => {
  await page.goto('/stub/');
  await expect.poll(() => page.evaluate(() => events)).toContain('connected');
  storage.offline = true;
  await save(page, 'Offline');
  await expect.poll(() => page.evaluate(() => events)).toContain('error SyncError');
  expect(storage.paths()).toEqual([]);
  storage.offline = false;
  await storage.notify();
  expect(storage.paths()).toEqual(['/notes/first']);
  expect(await page.evaluate(() => events)).toContain('network-online');
});

test('reports withdrawn access', async ({ page, storage }) => {
  await page.goto('/stub/');
  await expect.poll(() => page.evaluate(() => events)).toContain('connected');
  storage.unauthorized = true;
  await save(page, 'One');
  await expect(page.locator('.rs-widget')).toHaveClass(/rs-state-error/);
});

test('the version in the storage wins a conflict', async ({ page, storage }) => {
  await storage.write('/notes/first', { title: 'One' });
  await page.goto('/stub/');
  await expect.poll(() => title(page)).toBe('One');
  storage.offline = true;
  await save(page, 'Mine');
  await storage.write('/notes/first', { title: 'Theirs' });
  storage.offline = false;
  await storage.notify();
  expect(await title(page)).toBe('Theirs');
  const conflict = await page.evaluate(() => changes.find(change => change.origin === 'conflict'));
  expect([conflict.oldValue.title, conflict.newValue.title, conflict.lastCommonValue.title]).toEqual(['Mine', 'Theirs', 'One']);
});

test('a document that changes again while it is being saved ends up in the storage', async ({ page, storage }) => {
  await page.goto('/stub/');
  await page.evaluate(async () => {
    for (const title of ['One', 'Two', 'Three']) {
      await rs.notes.client.storeObject('note', 'first', { title });
      const sync = rs.startSync();
      await rs.notes.client.storeObject('note', 'first', { title: title + ' again' });
      await sync;
    }
  });
  await expect.poll(() => storage.json('/notes/first').title).toBe('Three again');
  expect(await page.evaluate(() => changes)).toEqual([]);
});

test('serves public files, and only those', async ({ page, storage }) => {
  await page.goto('/stub/');
  await storage.write('/public/notes/hello.txt', 'Hello');
  await storage.write('/notes/secret.txt', 'Secret');
  await expect.poll(() => page.evaluate(() => rs.notes.publicClient.getItemURL('hello.txt'))).toBe('https://storage.test/tester/public/notes/hello.txt');
  const fetched = path => page.evaluate(async url => { const response = await fetch(url); return [response.status, await response.text()]; }, storage.href + path);
  expect(await fetched('/public/notes/hello.txt')).toEqual([200, 'Hello']);
  expect((await fetched('/notes/secret.txt'))[0]).toBe(401);
});

test('works without the fixtures, for trying an app by hand', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL });
  await page.goto('/stub/');
  await page.evaluate(() => rs.connect('anyone@example.org'));
  await save(page, 'One');
  await page.reload();
  await expect(page.locator('.rs-widget')).toHaveClass(/rs-state-connected/);
  expect(await title(page)).toBe('One');
  await page.close();
});
