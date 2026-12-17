import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';

const types = {'.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.webp':'image/webp', '.jpg':'image/jpeg'};
const port = Number(process.env.PORT || 4173);
createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = pathname === '/' ? '/index.html' : pathname;
  try {
    if (!/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(html|js|css|webp|jpg)$/.test(file)) throw Error();
    const bytes = await readFile('dist' + file);
    response.writeHead(200, { 'Content-Type': types[extname(file)], 'Cache-Control': 'no-cache' });
    response.end(bytes);
  } catch {
    response.writeHead(404).end('Unknown resource');
  }
}).listen(port, '127.0.0.1', () => console.log('Skylines at http://127.0.0.1:' + port));
