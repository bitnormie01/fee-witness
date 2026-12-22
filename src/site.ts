/** Loopback-only web server: static page, the recorded example, and one read-only verify route. */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { exampleClaims, type Proof } from './proof.ts';
import { reconcile, serialize } from './reconcile.ts';

const web = new URL('../web/', import.meta.url);
const routes: Record<string, [string, string]> = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.mjs': ['app.mjs', 'text/javascript; charset=utf-8'],
  '/verify-state.mjs': ['verify-state.mjs', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8']
};
const MAX_BODY = 8192;

function send(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  // Keep draining an oversized body so the client can still read the 413 response.
  for await (const value of req) {
    const chunk = Buffer.from(value as Buffer);
    bytes += chunk.length;
    if (bytes <= MAX_BODY) chunks.push(chunk);
  }
  if (bytes > MAX_BODY) throw Error('Body too large');
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
}

export function site(
  proof: Proof | null,
  allowedOrigin: () => string,
  verify: (claims: unknown) => Promise<string> = async claims => serialize(await reconcile(claims))
): Server {
  const server = createServer(async (req, res) => {
    const path = req.url ?? '';
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('content-security-policy',
      "default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'self'; img-src data:; base-uri 'none'; frame-ancestors 'none'");
    // Only loopback names are accepted, so a DNS-rebinding page cannot reach the local server.
    const { host: address, port } = new URL(allowedOrigin());
    const host = req.headers.host ?? '';
    if (host !== address && host !== `localhost:${port}`) {
      send(res, 403, JSON.stringify({ error: 'Unexpected loopback host' }));
      return;
    }
    if (req.method === 'GET' && Object.hasOwn(routes, path)) {
      const [file, mime] = routes[path];
      try {
        const data = await readFile(new URL(file, web));
        res.writeHead(200, { 'content-type': mime, 'cache-control': 'no-store' });
        res.end(data);
      } catch {
        send(res, 404, JSON.stringify({ error: 'Page asset unavailable' }));
      }
      return;
    }
    if (req.method === 'GET' && path === '/example') {
      send(res, 200, JSON.stringify({ claims: proof ? exampleClaims(proof) : [] }));
      return;
    }
    if (req.method === 'POST' && path === '/verify') {
      if (req.headers.origin !== `http://${host}` || req.headers['content-type'] !== 'application/json') {
        send(res, 403, JSON.stringify({ error: 'Local JSON requests only' }));
        return;
      }
      try {
        send(res, 200, await verify(await readBody(req)));
      } catch (e) {
        const message = e instanceof SyntaxError ? 'Invalid claim JSON'
          : e instanceof Error ? e.message : 'Claims could not be verified';
        send(res, message === 'Body too large' ? 413 : 422, JSON.stringify({ error: message }));
      }
      return;
    }
    send(res, 404, JSON.stringify({ error: 'Route not found' }));
  });
  server.requestTimeout = 15_000;
  return server;
}
