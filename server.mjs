import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 4173);
const HOST = '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const safeResolve = (requestPath) => {
  const normalized = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(__dirname, normalized);
  if (!fullPath.startsWith(__dirname)) return null;
  return fullPath;
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  let pathname = decodeURIComponent(url.pathname);

  if (pathname === '/') pathname = '/index.html';

  const ext = path.extname(pathname).toLowerCase();
  const target = safeResolve(pathname);

  if (!target) {
    console.log(`[403] ${req.method} ${pathname}`);
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(target, (err, stats) => {
    if (!err && stats.isFile()) {
      const mime = MIME_TYPES[ext] || 'application/octet-stream';
      const cacheHeader = ext === '.html' || ext === '.js' || ext === '.css'
        ? 'no-cache'
        : 'public, max-age=86400';
      console.log(`[200] ${req.method} ${pathname} (${stats.size}b)`);
      res.writeHead(200, {
        'Content-Type': mime,
        'Cache-Control': cacheHeader,
        'X-Content-Type-Options': 'nosniff',
      });
      fs.createReadStream(target).pipe(res);
      return;
    }

    // Return 404 only for missing static asset files (paths with extensions)
    if (ext) {
      console.log(`[404] ${req.method} ${pathname}`);
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    // SPA fallback to index.html for clean client-side routes
    const indexPath = path.join(__dirname, 'index.html');
    fs.readFile(indexPath, (readErr, data) => {
      if (readErr) {
        console.log(`[500] ${req.method} ${pathname}`);
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal server error');
        return;
      }
      console.log(`[200-SPA] ${req.method} ${pathname}`);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(data);
    });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`saidur.dev portfolio running at http://localhost:${PORT}`);
});
