import { spawnSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

const imageDir = resolve('docs/images');
const channel = process.env.PLAYWRIGHT_BROWSER_CHANNEL || undefined;
const testEnv = { ...process.env };
delete testEnv.NO_COLOR;
const cases = [
  { name: 'unit', label: '單元測試：伺服器任務邏輯', command: 'node --test tests/unit.test.js', args: ['--test', 'tests/unit.test.js'] },
  { name: 'system', label: '系統測試：Web API', command: 'node --test tests/system.test.js', args: ['--test', 'tests/system.test.js'] },
  { name: 'e2e', label: 'E2E 測試：Playwright 無頭瀏覽器', command: 'node node_modules/@playwright/test/cli.js test', args: ['node_modules/@playwright/test/cli.js', 'test'] }
];

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

await mkdir(imageDir, { recursive: true });
const browser = await chromium.launch({ channel, headless: true });
try {
  for (const item of cases) {
    const result = spawnSync(process.execPath, item.args, {
      cwd: resolve('.'), encoding: 'utf8', env: testEnv, maxBuffer: 1024 * 1024
    });
    if (result.error || result.status !== 0) {
      throw new Error(`${item.label} 執行失敗：\n${result.stdout || ''}\n${result.stderr || result.error || ''}`);
    }
    const output = `${result.stdout || ''}${result.stderr || ''}`.replace(/\u001b\[[0-9;]*m/g, '').trimEnd();
    const height = Math.max(330, 190 + output.split('\n').length * 26);
    const page = await browser.newPage({ viewport: { width: 1200, height }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><style>
      *{box-sizing:border-box}body{margin:0;background:#10151b;color:#e5e9ed;font:18px/1.45 Consolas,'Cascadia Mono','Noto Sans Mono CJK TC',monospace}
      .bar{height:52px;display:flex;align-items:center;padding:0 24px;background:#252c35;border-bottom:1px solid #3a4652;color:#dbe4e9;font:16px system-ui,sans-serif}
      .circle{width:12px;height:12px;border-radius:50%;background:#f26c6c;margin-right:8px}.circle:nth-child(2){background:#e6bd56}.circle:nth-child(3){background:#62c786;margin-right:24px}
      .body{padding:29px 40px 45px}.label{color:#80d9bf;font:600 18px system-ui,sans-serif;margin:0 0 20px}.prompt{color:#92d4e0}.cmd{color:#f6f7f8}
      pre{white-space:pre-wrap;overflow-wrap:anywhere;font:17px/1.52 Consolas,'Cascadia Mono','Noto Sans Mono CJK TC',monospace;margin:20px 0 0}
    </style><div class="bar"><span class="circle"></span><span class="circle"></span><span class="circle"></span>PowerShell · hw7</div>
    <div class="body"><div class="label">${escapeHtml(item.label)}</div><span class="prompt">PS hw7&gt; </span><span class="cmd">${escapeHtml(item.command)}</span><pre>${escapeHtml(output)}</pre></div></html>`);
    const file = resolve(imageDir, `${item.name}-terminal.png`);
    await page.screenshot({ path: file, fullPage: true });
    await page.close();
    console.log(`${item.label} 通過，已儲存 ${file}`);
  }
} finally {
  await browser.close();
}
