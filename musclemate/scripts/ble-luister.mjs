// Luisterpagina voor een Bluetooth-weegschaal, voor Chrome op de pc (Web Bluetooth).
//
//   node musclemate/scripts/ble-luister.mjs      (poort 8091; of via .claude/launch.json "musclemate-ble")
//
// De pagina verbindt met een apparaat dat je zelf kiest, leest de kenmerken uit en luistert naar meldingen. Er wordt
// niets naar het apparaat geschreven. Elke regel staat op de pagina en in musclemate/ble-log/ (staat in .gitignore:
// de regels bevatten je gewicht). Niets gaat het netwerk op: de server luistert alleen op 127.0.0.1.
import { appendFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 8091;
const logDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'ble-log');
mkdirSync(logDir, { recursive: true });
const logFile = join(logDir, `sessie-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`);

// Diensten die Web Bluetooth mag openen; alleen wat hier staat is na het verbinden zichtbaar.
const SERVICES = [
  0xffb0, 0xfff0, 0xffe0, 0xffe5, 0xffc0, 0xffd0, 0xfee7, 0xfec7, 0xfe95, 0xfaa0, 0x181b, 0x181d, 0x180a, 0x180f,
  0x1810, 0x7802, 0x1910, 0xae00, 0xff00, 0xff10, 0xff12, 0xfd00,
];

const PAGE = `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>MuscleMate Bluetooth-luisteraar</title>
<style>
  body { font: 16px/1.5 system-ui, sans-serif; background: #26282b; color: #f2f2f0; margin: 0; padding: 24px; }
  h1 { font-size: 22px; margin: 0 0 8px; }
  p { margin: 0 0 12px; max-width: 70ch; color: #c9cbce; }
  button { font: inherit; font-weight: 600; padding: 12px 20px; border-radius: 10px; border: 0; background: #f2f2f0; color: #17181a; cursor: pointer; }
  button[disabled] { opacity: .5; cursor: default; }
  #status { margin: 16px 0 8px; font-weight: 600; }
  pre { background: #17181a; padding: 16px; border-radius: 10px; overflow: auto; max-height: 60vh; font: 13px/1.5 ui-monospace, Consolas, monospace; white-space: pre-wrap; }
</style>
</head>
<body>
<h1>MuscleMate Bluetooth-luisteraar</h1>
<p>Sluit eerst MuscleMate en Fitdays op je iPhone, of zet Bluetooth op je iPhone uit: een weegschaal praat met een apparaat tegelijk. Zet de weegschaal aan door er kort op te stappen, klik op de knop en kies de weegschaal in de lijst.</p>
<button id="go">Kies weegschaal</button>
<div id="status">Nog niet verbonden</div>
<pre id="out"></pre>
<script>
const SERVICES = ${JSON.stringify(SERVICES)};
const out = document.getElementById('out');
const statusEl = document.getElementById('status');
const hex = (view) => Array.from(new Uint8Array(view.buffer, view.byteOffset, view.byteLength), (b) => b.toString(16).padStart(2, '0')).join(' ');
const short = (uuid) => (/^0000([0-9a-f]{4})-0000-1000-8000-00805f9b34fb$/.exec(uuid) || [null, uuid])[1];
let queue = [];
function log(line) {
  const stamped = new Date().toISOString().slice(11, 23) + '  ' + line;
  out.textContent += stamped + '\\n';
  out.scrollTop = out.scrollHeight;
  queue.push(stamped);
}
setInterval(() => {
  if (!queue.length) return;
  const body = queue.join('\\n') + '\\n';
  queue = [];
  fetch('/log', { method: 'POST', body }).catch(() => {});
}, 300);
const status = (text) => { statusEl.textContent = text; log('# ' + text); };

document.getElementById('go').addEventListener('click', async () => {
  if (!navigator.bluetooth) { status('Deze browser heeft geen Web Bluetooth. Gebruik Chrome of Edge.'); return; }
  try {
    const device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVICES });
    status('Gekozen: ' + (device.name || '(zonder naam)') + ', verbinden');
    device.addEventListener('gattserverdisconnected', () => status('Verbinding verbroken'));
    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();
    for (const service of services) {
      log('dienst ' + short(service.uuid));
      let chars = [];
      try { chars = await service.getCharacteristics(); } catch (e) { log('  kenmerken niet leesbaar: ' + e.message); }
      for (const c of chars) {
        const p = c.properties;
        const props = ['read', 'write', 'writeWithoutResponse', 'notify', 'indicate'].filter((k) => p[k]).join(',');
        log('  kenmerk ' + short(c.uuid) + '  [' + props + ']');
        if (p.read) {
          try { log('    gelezen ' + short(c.uuid) + ': ' + hex(await c.readValue())); } catch (e) { log('    lezen mislukt: ' + e.message); }
        }
        if (p.notify || p.indicate) {
          c.addEventListener('characteristicvaluechanged', (ev) => log('melding ' + short(c.uuid) + ': ' + hex(ev.target.value)));
          try { await c.startNotifications(); log('    luistert naar ' + short(c.uuid)); } catch (e) { log('    luisteren mislukt: ' + e.message); }
        }
      }
    }
    status('Verbonden en aan het luisteren. Ga nu op de weegschaal staan tot hij klaar is.');
  } catch (e) {
    status('Mislukt: ' + e.message);
  }
});
</script>
</body>
</html>`;

const server = createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/log') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) req.destroy();
    });
    req.on('end', () => {
      appendFileSync(logFile, body);
      res.writeHead(204).end();
    });
    return;
  }
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(PAGE);
    return;
  }
  res.writeHead(404).end();
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`ble-luister: http://localhost:${PORT}  log: ${logFile}`);
});
