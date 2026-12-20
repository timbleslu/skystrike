// serve-https.mjs — minimal self-signed HTTPS static server for the repo root.

import https from 'node:https';
import { gameHandler } from './lib/serve.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import selfsigned from 'selfsigned';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 8443;

function lanAddress() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) return net.address;
    }
  }
  return null;
}

async function start() {
  const pems = await selfsigned.generate(
    [{ name: 'commonName', value: 'localhost' }],
    { days: 365, algorithm: 'sha256' }
  );

  const server = https.createServer({ key: pems.private, cert: pems.cert }, gameHandler(process.argv.includes('--www') ? path.join(ROOT, 'www') : ROOT));

  server.listen(PORT, '0.0.0.0', () => {
    const lan = lanAddress();
    console.log('SKYSTRIKE HTTPS dev server (secure context for deviceorientation)');
    console.log(`  Local:  https://localhost:${PORT}/`);
    if (lan) {
      console.log(`  LAN:    https://${lan}:${PORT}/   <- open this on your phone`);
      console.log('  (Accept the self-signed certificate warning on the phone.)');
    } else {
      console.log('  LAN:    (no external IPv4 found)');
    }
  });
}

start().catch((err) => {
  console.error('Failed to start HTTPS dev server:', err);
  process.exit(1);
});
