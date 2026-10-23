import { test, expect } from '@playwright/test';
import { once } from 'node:events';
import { createAppServer } from '../../src/server.js';

let server;
let baseURL;

test.beforeAll(async () => {
  server = createAppServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseURL = `http://127.0.0.1:${server.address().port}`;
});

test.afterAll(async () => {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test('使用者可以新增、完成並刪除任務', async ({ page }) => {
  await page.goto(baseURL);
  await expect(page.getByText('目前沒有任務。新增第一件事吧！')).toBeVisible();

  await page.getByLabel('新增任務').fill('完成作業');
  await page.getByRole('button', { name: '新增' }).click();
  await expect(page.getByText('完成作業', { exact: true })).toBeVisible();
  await expect(page.getByText('0 / 1 已完成')).toBeVisible();

  await page.getByRole('checkbox', { name: '完成 完成作業' }).click({ timeout: 5000 });
  await expect(page.getByText('1 / 1 已完成')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('checkbox', { name: '完成 完成作業' })).toBeChecked();
  await page.getByRole('button', { name: '刪除 完成作業' }).click();
  await expect(page.getByText('目前沒有任務。新增第一件事吧！')).toBeVisible();
});
