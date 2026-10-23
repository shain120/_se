import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createAppServer } from '../src/server.js';

async function withServer(run) {
  const server = createAppServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await run(base); }
  finally { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}

test('HTTP API 可完成任務生命週期', async () => {
  await withServer(async base => {
    let response = await fetch(`${base}/api/tasks`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);

    response = await fetch(`${base}/api/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: '  買牛奶  ' }) });
    assert.equal(response.status, 201);
    const task = await response.json();
    assert.deepEqual(task, { id: 1, title: '買牛奶', completed: false });

    response = await fetch(`${base}/api/tasks/${task.id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ completed: true }) });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).completed, true);

    response = await fetch(`${base}/api/tasks/${task.id}`, { method: 'DELETE' });
    assert.equal(response.status, 204);
    assert.deepEqual(await (await fetch(`${base}/api/tasks`)).json(), []);
  });
});

test('HTTP API 會拒絕無效輸入並回傳正確狀態碼', async () => {
  await withServer(async base => {
    let response = await fetch(`${base}/api/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{broken' });
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, /JSON/);

    response = await fetch(`${base}/api/tasks`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: ' ' }) });
    assert.equal(response.status, 400);

    response = await fetch(`${base}/api/tasks/999`, { method: 'DELETE' });
    assert.equal(response.status, 404);

    response = await fetch(`${base}/not-found`);
    assert.equal(response.status, 404);
  });
});

test('HTTP 伺服器提供網站首頁', async () => {
  await withServer(async base => {
    const response = await fetch(base);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.match(await response.text(), /今日任務/);
  });
});
