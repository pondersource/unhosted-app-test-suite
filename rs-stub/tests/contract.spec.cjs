// Runs the same steps on the real rs.js and on the stand-in, and expects the same answers.
const { test: base, expect } = require('@playwright/test');
const { FakeStorage } = require('../kit/playwright.cjs');
const { allow, signUp } = require('../kit/real.cjs');

/** How to open the page and connect, for each of the two. */
const kinds = {
  real: async ({ request }) => {
    const account = await signUp(request, 'http://localhost:8121');
    return {
      attach: async () => {}, address: account.address, login: page => allow(page, account),
      /** Runs `mine` while the page has no network, and `theirs` before it is back. */
      meanwhile: async (page, mine, theirs) => {
        await page.context().setOffline(true);
        await mine();
        await theirs();
        await page.context().setOffline(false);
      },
    };
  },
  stub: async () => {
    const storage = new FakeStorage();
    return {
      attach: context => storage.attach(context), address: storage.userAddress, login: async () => {},
      meanwhile: async (page, mine, theirs) => {
        storage.offline = true;
        await mine();
        await expect.poll(() => page.evaluate(() => events)).toContain('network-offline');
        storage.offline = false;
        await theirs();
      },
    };
  },
};

for (const [kind, prepare] of Object.entries(kinds)) {
  const test = base.extend({
    account: async ({ request }, use) => use(await prepare({ request })),
    open: async ({ browser, account, baseURL }, use) => {
      const contexts = [];
      await use(async () => {
        const context = await browser.newContext({ baseURL });
        contexts.push(context);
        await account.attach(context);
        const page = await context.newPage();
        await page.goto(`/${kind}/`);
        return page;
      });
      await Promise.all(contexts.map(context => context.close()));
    },
    connect: async ({ account }, use) => use(async page => {
      await page.locator('.rs-box-initial').click();
      await page.locator('button.rs-choose-rs').click();
      await page.locator('input[name=rs-user-address]').fill(account.address);
      await page.locator('button.rs-connect').click();
      await account.login(page);
      await expect(page.locator('.rs-widget')).toHaveClass(/rs-state-connected/);
      await expect(page.locator('.rs-user')).toHaveText(account.address);
    }),
  });

  test.describe(kind, () => {
    test('stores, lists and removes documents without a connection', async ({ open }) => {
      const page = await open();
      const result = await page.evaluate(async () => {
        const { client } = rs.notes;
        const attempt = async work => { try { return await work(); } catch (error) { return 'failed: ' + (error.error ? error.error.message : error.name || error); } };
        const stored = await client.storeObject('note', 'first', { title: 'One', tags: ['a'] });
        await client.storeFile('text/plain', 'folder/deep/file.txt', 'Some text');
        await client.storeFile('image/png', 'picture', new Uint8Array([1, 2, 255]).buffer);
        const picture = await client.getFile('picture');
        return {
          stored: stored === undefined,
          object: await client.getObject('first'),
          missingObject: await client.getObject('missing'),
          file: await client.getFile('folder/deep/file.txt'),
          missingFile: await client.getFile('missing'),
          picture: [picture.contentType, ...new Uint8Array(picture.data)],
          listing: await client.getListing(''),
          missingListing: await client.getListing('nowhere/'),
          all: await client.getAll('folder/deep/'),
          url: await client.getItemURL('first'),
          invalid: await attempt(() => client.storeObject('note', 'bad', { tags: [] })),
          unknown: await attempt(() => client.storeObject('other', 'bad', { title: 'x' })),
          folder: await attempt(() => client.getObject('folder/')),
          afterRemove: await client.remove('first').then(() => client.getListing('')),
        };
      });
      expect(result).toEqual({
        stored: true,
        object: { '@context': 'http://remotestorage.io/spec/modules/notes/note', title: 'One', tags: ['a'] },
        missingObject: undefined,
        file: { contentType: 'text/plain', data: 'Some text' },
        missingFile: {},
        picture: ['image/png', 1, 2, 255],
        listing: { first: true, 'folder/': true, picture: true },
        missingListing: {},
        all: { 'file.txt': true },
        url: undefined,
        invalid: 'failed: Missing required property: title',
        unknown: 'failed: SchemaNotFound',
        folder: 'failed: Not a document: folder/',
        afterRemove: { 'folder/': true, picture: true },
      });
      expect(await page.evaluate(() => events)).toEqual(['ready', 'not-connected']);
    });

    test('keeps documents and reports them after a reload', async ({ open }) => {
      const page = await open();
      await page.evaluate(() => rs.notes.client.storeObject('note', 'first', { title: 'One' }));
      expect(await page.evaluate(() => changes), 'own changes are not reported').toEqual([]);
      await page.reload();
      await expect.poll(() => page.evaluate(() => changes)).toEqual([{
        origin: 'local', relativePath: 'first', newContentType: 'application/json; charset=UTF-8',
        newValue: { '@context': 'http://remotestorage.io/spec/modules/notes/note', title: 'One' },
      }]);
    });

    test('connects, sends what was saved before, and brings it to another device', async ({ open, connect }) => {
      const page = await open();
      await page.evaluate(() => rs.notes.client.storeObject('note', 'first', { title: 'One' }));
      await connect(page);
      expect(await page.evaluate(() => events)).toContain('connected');

      const other = await open();
      await connect(other);
      expect((await other.evaluate(() => firstRead))?.title, 'the first read waits for the storage').toBe('One');
      expect(await other.evaluate(() => firstLocalRead), 'a local read does not wait').toBeUndefined();
      await expect.poll(() => other.evaluate(() => changes.filter(change => change.newValue)
        .map(({ origin, relativePath, newValue }) => [origin, relativePath, newValue.title]))).toEqual([['remote', 'first', 'One']]);

      await other.evaluate(() => rs.notes.client.storeObject('note', 'first', { title: 'Two' }).then(() => rs.startSync()));
      // The real one looks again at its next poll.
      await expect.poll(() => page.evaluate(() => rs.notes.client.getObject('first').then(note => note.title)),
        { timeout: 20_000 }).toBe('Two');
    });

    for (const [what, act, stored] of [
      ['changed', client => client.storeObject('note', 'first', { title: 'Theirs' }), 'Theirs'],
      ['deleted', client => client.remove('first'), undefined],
    ]) {
      test(`the storage wins when a document was changed here and ${what} there, and only the device that lost is told`, async ({ account, open, connect }) => {
        const save = (page, title) => page.evaluate(title => rs.notes.client.storeObject('note', 'first', { title }), title);
        const title = page => page.evaluate(() => rs.notes.client.getObject('first').then(note => note?.title));
        const conflicts = page => page.evaluate(() => changes.filter(change => change.origin === 'conflict')
          .map(({ relativePath, oldValue, newValue, lastCommonValue }) => [relativePath, oldValue?.title, newValue?.title, lastCommonValue?.title]));
        const page = await open();
        await connect(page);
        await save(page, 'One');
        const other = await open();
        await connect(other);
        await expect.poll(() => title(other), { timeout: 20_000 }).toBe('One');

        await account.meanwhile(page, () => save(page, 'Mine'), async () => {
          await other.evaluate(`(${act})(rs.notes.client).then(() => rs.startSync())`);
        });
        await expect.poll(() => conflicts(page), { timeout: 20_000 }).toEqual([['first', 'Mine', stored, 'One']]);
        expect(await title(page)).toBe(stored);
        expect(await page.evaluate(() => rs.notes.client.getListing(''))).toEqual(stored ? { first: true } : {});
        expect(await conflicts(other), 'the device that won is not told').toEqual([]);

        await save(page, 'Again');
        await page.evaluate(() => rs.startSync());
        await expect.poll(() => title(other), { timeout: 20_000 }).toBe('Again');
      });
    }

    test('stays connected after a reload, and forgets the documents when disconnected', async ({ open, connect }) => {
      const page = await open();
      await connect(page);
      await page.evaluate(() => rs.notes.client.storeObject('note', 'first', { title: 'One' }));
      await page.reload();
      await expect(page.locator('.rs-widget')).toHaveClass(/rs-state-connected/);
      await page.evaluate(() => {
        events.length = 0;
        rs.disconnect();
      });
      await expect(page.locator('.rs-widget')).toHaveClass(/rs-state-initial/);
      await expect.poll(() => page.evaluate(() => rs.notes.client.getListing(''))).toEqual({});
      await expect.poll(() => page.evaluate(() => events)).toEqual(['disconnected', 'ready', 'not-connected']);
    });

    test('reports an address that cannot be used', async ({ open }) => {
      const page = await open();
      await page.evaluate(() => rs.connect('nonsense'));
      await expect.poll(() => page.evaluate(() => events)).toContain('error DiscoveryError');
    });
  });
}
