// Proefomgeving voor artifact/index.html: bootst het frame van de artifact-viewer na.
//
//   node halterstang/scripts/serve-artifact.mjs      (poort 8090; of via .claude/launch.json "halterstang-artifact")
//
//   /          Normaal frame: iframe met sandbox="allow-scripts allow-same-origin allow-forms" op een diep pad, met
//              een strenge CSP. Elk ander pad onder /nested/ geeft een zichtbare 404.
//   /hostile   Vijandig frame: dezelfde HTML via srcdoc met sandbox="allow-scripts". Geen eigen origin, dus geen
//              localStorage en geen adres dat de app mag aanpassen. Dezelfde CSP staat daar als meta-tag.
//
// Elk verzoek komt met zijn status in het log. In het frame zit één klein waarnemersscript (alleen in deze
// proefomgeving) dat fouten, afgewezen promises, CSP-blokkades en console.error/warn aan de omringende pagina
// doorgeeft; die zet ze in het log van deze server. Lees ze met de previewlogs.

import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 8090;
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const artifactFile = join(root, 'artifact', 'index.html');
const FRAME_PATH = '/nested/deep/path/index.html';

// De CSP van de opdracht.
const CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'";
// Als header voor het normale frame; report-uri voegt alleen meldingen toe, het staat niets extra toe.
const FRAME_CSP = `${CSP}; report-uri /csp-report`;
// Een srcdoc-frame heeft geen eigen headers: daar staat dezelfde CSP als meta-tag bovenin het document.
const META_CSP = `<meta http-equiv="Content-Security-Policy" content="${CSP}">`;

// Waarnemer in het frame. Het geeft alleen door; het verandert niets aan de app.
const OBSERVER = `<script>(function(){
var send=function(kind,text){try{parent.postMessage({harness:true,kind:kind,text:String(text).slice(0,500)},"*");}catch(e){}};
addEventListener("error",function(e){send("error",(e.message||"")+" @"+(e.filename||"")+":"+(e.lineno||""));});
addEventListener("unhandledrejection",function(e){var r=e.reason;send("unhandledrejection",r&&r.stack?r.stack:r);});
addEventListener("securitypolicyviolation",function(e){send("csp",e.effectiveDirective+" "+e.blockedURI);});
["error","warn"].forEach(function(level){var original=console[level];console[level]=function(){send("console."+level,Array.prototype.map.call(arguments,function(a){return a&&a.stack?a.stack:typeof a==="object"?JSON.stringify(a):String(a);}).join(" "));return original.apply(console,arguments);};});
send("start",location.href);
})();</script>`;

function artifactHtml(head) {
  if (!existsSync(artifactFile)) return null;
  // Waarnemer vóór het opstartscript, zodat ook een fout daarin gemeld wordt.
  return readFileSync(artifactFile, 'utf8').replace('<title>Halterstang</title>', (title) => `${title}\n${head}`);
}

const escapeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

function wrapper(mode, frame) {
  const other = mode === 'normaal' ? '<a href="/hostile">vijandig frame</a>' : '<a href="/">normaal frame</a>';
  return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<title>Proef: ${mode} frame</title>
<style>
html,body{margin:0;height:100%;background:#111;color:#ddd;font:13px/1.4 system-ui,sans-serif}
#bar{height:28px;display:flex;align-items:center;gap:12px;padding:0 8px;box-sizing:border-box}
#bar a{color:#9cf}
#count{margin-left:auto}
iframe{display:block;border:0;width:100%;height:calc(100% - 28px);background:#fff}
#log{display:none;position:fixed;left:0;right:0;bottom:0;max-height:40%;overflow:auto;margin:0;padding:8px;background:#000;color:#f88;white-space:pre-wrap}
body.open #log{display:block}
</style>
</head>
<body>
<div id="bar"><strong>${mode} frame</strong>${other}<button id="count" type="button">0 meldingen</button></div>
${frame}
<pre id="log"></pre>
<script>
var log=document.getElementById("log"),count=document.getElementById("count"),n=0;
count.onclick=function(){document.body.classList.toggle("open");};
addEventListener("message",function(e){
var d=e.data;if(!d||d.harness!==true)return;
if(d.kind!=="start"){n+=1;count.textContent=n+" meldingen";log.textContent+=d.kind+": "+d.text+"\\n";}
fetch("/harness-log",{method:"POST",headers:{"content-type":"text/plain"},body:"[${mode}] "+d.kind+": "+d.text}).catch(function(){});
});
</script>
</body>
</html>`;
}

function send(res, status, headers, body) {
  res.writeHead(status, { 'cache-control': 'no-store', ...headers });
  res.end(body);
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const path = url.pathname;
  // Met bestemming en verwijzer, zodat te zien is of een verzoek uit het frame komt of van de browser zelf.
  const done = (status) =>
    console.log(
      `${status} ${req.method} ${req.url} (dest ${req.headers['sec-fetch-dest'] ?? '-'}, referer ${req.headers.referer ?? '-'})`,
    );

  if (req.method === 'POST' && (path === '/harness-log' || path === '/csp-report')) {
    let body = '';
    req.on('data', (c) => {
      body += c;
    });
    req.on('end', () => {
      console.log(path === '/csp-report' ? `CSP-melding ${body}` : `frame ${body}`);
      send(res, 204, {}, '');
    });
    return;
  }

  if (path === '/' || path === '/hostile') {
    if (path === '/') {
      const frame = `<iframe title="Halterstang" sandbox="allow-scripts allow-same-origin allow-forms" src="${FRAME_PATH}"></iframe>`;
      send(res, 200, { 'content-type': 'text/html; charset=utf-8' }, wrapper('normaal', frame));
      done(200);
      return;
    }
    const html = artifactHtml(`${META_CSP}\n${OBSERVER}`);
    if (html === null) {
      send(res, 404, { 'content-type': 'text/plain; charset=utf-8' }, 'artifact/index.html bestaat niet. Draai npm run build:artifact.');
      done(404);
      return;
    }
    const frame = `<iframe title="Halterstang" sandbox="allow-scripts" srcdoc="${escapeAttr(html)}"></iframe>`;
    send(res, 200, { 'content-type': 'text/html; charset=utf-8' }, wrapper('vijandig', frame));
    done(200);
    return;
  }

  if (path === FRAME_PATH) {
    const html = artifactHtml(OBSERVER);
    if (html === null) {
      send(res, 404, { 'content-type': 'text/plain; charset=utf-8' }, 'artifact/index.html bestaat niet. Draai npm run build:artifact.');
      done(404);
      return;
    }
    send(res, 200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': FRAME_CSP }, html);
    done(200);
    return;
  }

  // De browser zelf (niet het frame: geen verwijzer, bestemming "empty") vraagt om een favicon. Geen 404-ruis.
  if (path === '/favicon.ico' && !req.headers.referer) {
    send(res, 204, {}, '');
    done(204);
    return;
  }

  // Alles anders, ook elk ander pad onder /nested/: een zichtbare 404.
  send(
    res,
    404,
    { 'content-type': 'text/html; charset=utf-8' },
    `<!DOCTYPE html><html lang="nl"><body style="font:32px system-ui;color:#c00;background:#fee">404: ${escapeAttr(path)}</body></html>`,
  );
  done(404);
});

server.listen(PORT, () => {
  console.log(`Proefomgeving op http://localhost:${PORT}/ (normaal) en http://localhost:${PORT}/hostile (vijandig)`);
});
