/* Serves the game, because browsers do not load ES modules from a page opened straight from disk.
     npm start                      http://localhost:8080 on this computer
     npm run serve:https            https for phones on the same network; motion controls need it
     npm run serve:https -- --www   the packaged game, after npm run build:www
   Set PORT to use another port. */
import http from 'node:http';
import https from 'node:https';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { gameHandler } from './lib/serve.mjs';

const secure = process.argv.includes('--https');
const handler = gameHandler(fileURLToPath(new URL(process.argv.includes('--www') ? '../www' : '..', import.meta.url)));
const port = Number(process.env.PORT) || (secure ? 8443 : 8080);

let server = http.createServer(handler);
if (secure) {
  const { default: selfsigned } = await import('selfsigned');
  const pems = await selfsigned.generate([{ name: 'commonName', value: 'localhost' }], { days: 365, algorithm: 'sha256' });
  server = https.createServer({ key: pems.private, cert: pems.cert }, handler);
}
server.listen(port, secure ? '0.0.0.0' : 'localhost', () => {
  console.log(`Skystrike: ${secure ? 'https' : 'http'}://localhost:${port}/`);
  const lan = secure && Object.values(os.networkInterfaces()).flat().find(net => net.family === 'IPv4' && !net.internal);
  if (lan) console.log(`On a phone: https://${lan.address}:${port}/ (accept the certificate warning)`);
});
