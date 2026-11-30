import { once } from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';

test('Node serves Templore and browser assets without credentials or an env file', async () => {
  process.env.PORT = '0';
  delete process.env.WEB_ROOT;
  const { server } = await import('../server.mjs');
  if (!server.listening) await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  try {
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.match(await response.text(), /Where would you/);
    for (const asset of ['app.mjs', 'planner.mjs', 'speech.mjs', 'temples.mjs', 'style.css', 'heritage.jpg']) {
      const result = await fetch(url + '/' + asset, { method: 'HEAD' });
      assert.equal(result.status, 200, asset);
      assert.ok(Number(result.headers.get('content-length')) > 0);
    }
    for (const path of ['/.env', '/package.json', '/missing.js']) {
      assert.equal((await fetch(url + path)).status, 404);
    }
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
