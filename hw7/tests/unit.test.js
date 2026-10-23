import test from 'node:test';
import assert from 'node:assert/strict';
import { createTaskStore, normalizeTitle, TaskError } from '../src/tasks.js';

test('標題會去除前後空白', () => {
  assert.equal(normalizeTitle('  寫測試  '), '寫測試');
});

test('空白和過長標題會被拒絕', () => {
  assert.throws(() => normalizeTitle('   '), TaskError);
  assert.throws(() => normalizeTitle('a'.repeat(101)), TaskError);
});

test('任務可以新增、完成與刪除', () => {
  const store = createTaskStore();
  const task = store.add('  讀書  ');
  assert.deepEqual(task, { id: 1, title: '讀書', completed: false });
  assert.deepEqual(store.setCompleted(task.id, true), { ...task, completed: true });
  assert.equal(store.list()[0].completed, true);
  store.remove(task.id);
  assert.deepEqual(store.list(), []);
});

test('不存在的任務與無效完成狀態會回報錯誤', () => {
  const store = createTaskStore();
  const task = store.add('測試');
  assert.throws(() => store.setCompleted(999, true), { status: 404 });
  assert.throws(() => store.setCompleted(task.id, 'yes'), { status: 400 });
  assert.throws(() => store.remove(999), { status: 404 });
});
