// Serves the same page with the real rs.js (/real/) and with the stand-in (/stub/).
const { readFileSync } = require('node:fs');
const { createServer } = require('node:http');

const scripts = {
  '/real/rs.js': require.resolve('remotestoragejs/release/remotestorage.js'),
  '/stub/rs.js': require.resolve('../kit/browser.js'),
  '/widget.js': require.resolve('remotestorage-widget'),
};

createServer(({ url }, response) => {
  const path = new URL(url, 'http://localhost').pathname;
  response.setHeader('content-type', scripts[path] ? 'text/javascript' : 'text/html');
  response.end(scripts[path] ? readFileSync(scripts[path]) : `<!doctype html><title>Test page</title><body>
<script src="rs.js"></script><script src="/widget.js"></script><script>
  const notes = {
    name: 'notes',
    builder(privateClient, publicClient) {
      privateClient.declareType('note', {
        type: 'object', properties: { title: { type: 'string' }, tags: { type: 'array', items: { type: 'string' } } }, required: ['title'],
      });
      return { exports: { client: privateClient, publicClient } };
    },
  };
  const rs = window.rs = new RemoteStorage({ modules: [notes] });
  window.events = [];
  window.changes = [];
  for (const name of ['ready', 'connected', 'not-connected', 'disconnected', 'error', 'network-offline', 'network-online']) {
    rs.on(name, value => events.push(value && value.name ? name + ' ' + value.name : name));
  }
  rs.access.claim('notes', 'rw');
  rs.caching.enable('/notes/');
  rs.on('connected', () => {
    window.firstRead = rs.notes.client.getObject('first');
    window.firstLocalRead = rs.notes.client.getObject('first', false);
  });
  rs.setSyncInterval(2000);
  rs.setApiKeys({ dropbox: 'key' });
  rs.notes.client.on('change', ({ origin, relativePath, oldValue, newValue, newContentType, lastCommonValue }) => {
    changes.push({ origin, relativePath, oldValue, newValue, newContentType, lastCommonValue });
  });
  new Widget(rs, { leaveOpen: true }).attach();
</script>`);
}).listen(8120, '127.0.0.1');
