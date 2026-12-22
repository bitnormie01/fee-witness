/** `npm run demo`: serve dist/ on the loopback address only. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const FILES: Record<string, [string, string]> = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/sample.json': ['sample.json', 'application/json; charset=utf-8']
};
const port = Number(process.env.PORT ?? 4173);

const server = createServer(async (req, res) => {
  const route = req.method === 'GET' ? FILES[(req.url ?? '').replace(/\?.*$/, '')] : undefined;
  const data = route && await readFile(new URL(`../dist/${route[0]}`, import.meta.url)).catch(() => null);
  if (!route || !data) { res.writeHead(404).end('Not found'); return; }
  res.writeHead(200, { 'content-type': route[1], 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(data);
});
server.on('error', (e: NodeJS.ErrnoException) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Set PORT to another number.` : e.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => console.log(`Fee Witness: http://127.0.0.1:${port}`));
