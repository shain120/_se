import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createTaskStore, TaskError } from './tasks.js';

const pagePath = fileURLToPath(new URL('../public/index.html', import.meta.url));
const scriptPath = fileURLToPath(new URL('../public/app.js', import.meta.url));
const stylePath = fileURLToPath(new URL('../public/style.css', import.meta.url));

function sendJson(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}

async function readJson(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 10_000) throw new TaskError('請求內容過大', 413);
  }
  try {
    return JSON.parse(body);
  } catch {
    throw new TaskError('JSON 格式錯誤');
  }
}

export function createAppServer(store = createTaskStore()) {
  return createHttpServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://localhost').pathname;
      if (req.method === 'GET' && path === '/api/tasks') {
        return sendJson(res, 200, store.list());
      }
      if (req.method === 'POST' && path === '/api/tasks') {
        const data = await readJson(req);
        return sendJson(res, 201, store.add(data?.title));
      }
      const match = path.match(/^\/api\/tasks\/(\d+)$/);
      if (match && req.method === 'PATCH') {
        const data = await readJson(req);
        return sendJson(res, 200, store.setCompleted(Number(match[1]), data?.completed));
      }
      if (match && req.method === 'DELETE') {
        store.remove(Number(match[1]));
        res.writeHead(204);
        return res.end();
      }
      if (req.method === 'GET') {
        const assets = {
          '/': [pagePath, 'text/html; charset=utf-8'],
          '/app.js': [scriptPath, 'text/javascript; charset=utf-8'],
          '/style.css': [stylePath, 'text/css; charset=utf-8']
        };
        if (assets[path]) {
          const [file, type] = assets[path];
          res.writeHead(200, { 'content-type': type });
          return res.end(await readFile(file));
        }
      }
      return sendJson(res, 404, { error: '找不到頁面或 API' });
    } catch (error) {
      if (error instanceof TaskError) return sendJson(res, error.status, { error: error.message });
      console.error(error);
      return sendJson(res, 500, { error: '伺服器發生錯誤' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3000);
  createAppServer().listen(port, () => console.log(`http://localhost:${port}`));
}
