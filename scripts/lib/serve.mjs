// Shared by HTTPS device testing and the Playwright harness.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import compression from 'compression';

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
};

export function gameHandler(directory, compress = true) {
  const root = path.resolve(directory);
  const encode = compression();
  return async (req, res) => {
    try {
      const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = path.join(root, url.endsWith('/') ? url + 'index.html' : url);
      if (!file.startsWith(root + path.sep)) return res.writeHead(403).end();
      const data = await readFile(file);
      res.setHeader('Content-Type', CONTENT_TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
      res.setHeader('Content-Length', data.length);
      if (compress) encode(req, res, () => res.end(data));
      else res.end(data);
    } catch {
      res.writeHead(404).end('Not Found');
    }
  };
}
