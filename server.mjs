import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};
const root = fileURLToPath(new URL('./' + (process.env.WEB_ROOT || 'public') + '/', import.meta.url));
const port = Number(process.env.PORT || 3000);

export const server = createServer(async (request, response) => {
  const path = (request.url || '/').split('?')[0];
  const name = path === '/' ? 'index.html' : path.slice(1);
  const type = types[extname(name)];
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  if (!/^[a-z][a-z0-9-]*\.[a-z]+$/.test(name) || !type) {
    response.writeHead(404).end('Page not found');
    return;
  }
  try {
    const body = await readFile(join(root, name));
    response.writeHead(200, {
      'Content-Type': type,
      'Content-Length': body.length,
      'X-Content-Type-Options': 'nosniff',
      'Permissions-Policy': 'microphone=(self)',
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404).end('Page not found');
  }
}).listen(port, '0.0.0.0', () => console.log('Templore is ready at http://localhost:' + server.address().port));
