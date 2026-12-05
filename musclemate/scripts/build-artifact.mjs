// Bouwt de artifact-editie van MuscleMate: één HTML-bestand met alle JavaScript, stijlen en letters erin.
//
//   npm run build:artifact
//
// 1. Exporteert de web-app met EXPO_PUBLIC_HS_TARGET=artifact naar dist-artifact/ (met --clear, zodat geen
//    oude transformatie zonder de vlag blijft hangen).
// 2. Zet alles in artifact/index.html: een opstartscript, de reset-stijlen, de letters als data-URI en daarna de
//    scripts in de volgorde runtime, common, elke routechunk, entry.
// 3. Controleert de uitvoer: geen verzoek naar buiten, geen persoonlijke paden, elke chunk aanwezig. Faalt hard
//    als iets niet klopt.
//
// Geen extra afhankelijkheden: alleen Node.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import { userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const exportDir = join(root, 'dist-artifact');
const outDir = join(root, 'artifact');
const outFile = join(outDir, 'index.html');
const jsDir = join(exportDir, '_expo', 'static', 'js', 'web');

const problems = [];
const fail = (message) => problems.push(message);

function stop(message) {
  console.error(`build-artifact: ${message}`);
  process.exit(1);
}

// ---------------------------------------------------------------------------------------------------------------
// 1. Export
// ---------------------------------------------------------------------------------------------------------------

const cli = join(root, 'node_modules', 'expo', 'bin', 'cli');
if (!existsSync(cli)) stop(`expo CLI niet gevonden (${relative(root, cli)}). Draai eerst npm install.`);

console.log('build-artifact: web-export met EXPO_PUBLIC_HS_TARGET=artifact naar dist-artifact/');
const run = spawnSync(process.execPath, [cli, 'export', '--platform', 'web', '--output-dir', 'dist-artifact', '--clear'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_HS_TARGET: 'artifact' },
});
if (run.status !== 0) stop(`expo export faalde (code ${run.status ?? run.signal}).`);

// ---------------------------------------------------------------------------------------------------------------
// 2. Export lezen
// ---------------------------------------------------------------------------------------------------------------

const exportHtml = readFileSync(join(exportDir, 'index.html'), 'utf8');

const scriptSrcs = [...exportHtml.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g)].map((m) => m[1]);
if (scriptSrcs.length !== 3) stop(`verwachtte 3 scripts in de export (runtime, common, entry), vond ${scriptSrcs.length}.`);
const fileOf = (src) => {
  const prefix = '/_expo/static/js/web/';
  if (!src.startsWith(prefix)) stop(`onverwacht scriptpad ${src}`);
  return src.slice(prefix.length);
};
const [runtimeFile, commonFile, entryFile] = scriptSrcs.map(fileOf);
if (!runtimeFile.startsWith('__expo-metro-runtime-')) stop(`eerste script is niet de runtime: ${runtimeFile}`);
if (!commonFile.startsWith('__common-')) stop(`tweede script is niet common: ${commonFile}`);
if (!entryFile.startsWith('entry-')) stop(`laatste script is niet de entry: ${entryFile}`);

const read = (file) => readFileSync(join(jsDir, file), 'utf8');
const runtimeJs = read(runtimeFile);
const commonJs = read(commonFile);
const entryJs = read(entryFile);

// Elke andere .js in de map is een chunk die de entry pas bij navigeren zou ophalen.
const chunkFiles = readdirSync(jsDir)
  .filter((f) => f.endsWith('.js') && ![runtimeFile, commonFile, entryFile].includes(f))
  .sort();
const chunks = chunkFiles.map((file) => ({ file, js: read(file) }));

// De bundel kent de chunks via kaarten moduleId -> pad (of lijst van paden). Elk genoemd pad moet hier zijn.
const referenced = new Set(
  [entryJs, commonJs, ...chunks.map((c) => c.js)].flatMap((js) =>
    [...js.matchAll(/"\/_expo\/static\/js\/web\/([^"]+\.js)"/g)].map((m) => m[1]),
  ),
);
for (const file of referenced) {
  if (!chunkFiles.includes(file)) fail(`de bundel verwijst naar ${file}, maar die chunk ontbreekt in de export`);
}
for (const file of chunkFiles) {
  if (!referenced.has(file)) fail(`chunk ${file} staat in geen enkele padkaart`);
}

// Alleen de entry start modules (__r). Een chunk die zelf iets start, zou vóór de entry draaien.
for (const { file, js } of [{ file: commonFile, js: commonJs }, ...chunks]) {
  if (/^__r\(/m.test(js)) fail(`${file} start zelf een module (__r); alleen de entry mag dat`);
}

// ---------------------------------------------------------------------------------------------------------------
// 3. Het laden van chunks vastzetten
// ---------------------------------------------------------------------------------------------------------------
//
// Expo zet de loader op één plek: expo/src/async-require/index.ts regel 10,
//   globalThis[`${globalThis.__METRO_GLOBAL_PREFIX__ ?? ''}__loadBundleAsync`] = buildAsyncRequire();
// en asyncRequireModule.ts leest hem bij elke import(). Het opstartscript definieert de eigenschap vooraf als
// niet-configureerbare getter met een lege setter: die toewijzing (in een "use strict"-module) doet dan niets en gooit
// niet, en niemand kan hem later terugzetten of verwijderen. De vaste loader haalt niets op en meldt elke lijst
// van chunks als klaar, want alle chunks staan al in de pagina.

const prefixMatch = /__METRO_GLOBAL_PREFIX__='([^']*)'/.exec(runtimeJs);
if (!prefixMatch) fail("de runtime zet __METRO_GLOBAL_PREFIX__ niet zoals verwacht (__METRO_GLOBAL_PREFIX__='')");
const globalPrefix = prefixMatch ? prefixMatch[1] : '';
if (globalPrefix !== '') fail(`onverwacht globaal voorvoegsel '${globalPrefix}'`);

const allBundleJs = [runtimeJs, commonJs, ...chunks.map((c) => c.js), entryJs];
const loaderAssignments = allBundleJs.reduce((n, js) => n + js.split('__loadBundleAsync`]=').length - 1, 0);
if (loaderAssignments !== 1) fail(`verwachtte precies één plek die __loadBundleAsync zet, vond ${loaderAssignments}`);
if (runtimeJs.includes('__loadBundleAsync')) fail('de runtime raakt __loadBundleAsync aan; controleer de vastzetting opnieuw');

// ---------------------------------------------------------------------------------------------------------------
// 4. Letters
// ---------------------------------------------------------------------------------------------------------------
//
// expo-font (web) vindt een letter geladen als <style id="expo-generated-fonts"> een @font-face-regel met die
// familienaam heeft (ExpoFontLoader.web.ts: ID regel 295, isLoaded regel 187-192). useFonts begint dan meteen op
// "geladen" (FontHooks.ts regel 20-24) en laadt niets. De familienaam is de sleutel in useFonts, gelijk aan de
// bestandsnaam tot de eerste punt.

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const assetFiles = walk(join(exportDir, 'assets'));
const fontFiles = assetFiles.filter((f) => f.endsWith('.ttf')).sort();
if (fontFiles.length === 0) fail('geen letters (.ttf) in de export gevonden');
const fonts = fontFiles.map((file) => {
  const family = basename(file).split('.')[0];
  if (!/^[A-Za-z0-9_]+$/.test(family)) fail(`onverwachte familienaam ${family}`);
  if (!allBundleJs.some((js) => js.includes(`"${family}"`))) fail(`de bundel noemt letter ${family} niet`);
  return { family, data: readFileSync(file).toString('base64') };
});
const fontCss = fonts
  .map(({ family, data }) => `@font-face{font-family:"${family}";src:url(data:font/ttf;base64,${data})}`)
  .join('\n');
const otherAssets = assetFiles.filter((f) => !f.endsWith('.ttf')).map((f) => relative(exportDir, f).split(sep).join('/'));

// ---------------------------------------------------------------------------------------------------------------
// 5. Opstartscript
// ---------------------------------------------------------------------------------------------------------------
//
// (a) Het frame begint op een onbekend pad. Het adres naar "/" zetten mag mislukken (srcdoc, blob:, een frame dat
//     het adres niet laat aanpassen); dan opent +not-found Vandaag.
// (b) expo-router schrijft elke navigatie met history.pushState/replaceState({ id }, '', pad)
//     (expo-router/build/global-state/browserHistoryAdapter.js regel 24-44). Gooit dat, dan blijft de wachtrij
//     daar (regel 80-93) voorgoed afgewezen. De omhulling probeert een geweigerde adreswijziging opnieuw zonder
//     adres: de toestand (met id) blijft zo bewaard en er komt geen fout. Faalt ook dat, dan gaat de fout door.

const bootJs = `(function(){"use strict";
var g=globalThis;
var noLoad=function(){return Promise.resolve();};
noLoad.isReady=function(){return true;};
try{Object.defineProperty(g,${JSON.stringify(`${globalPrefix}__loadBundleAsync`)},{configurable:false,enumerable:false,get:function(){return noLoad;},set:function(){}});}catch(e){}
var h=null;try{h=g.history||null;}catch(e){}
if(!h)return;
try{h.replaceState(null,"","/");}catch(e){}
["pushState","replaceState"].forEach(function(name){
var original=h[name];
if(typeof original!=="function")return;
var wrapped=function(state,title,url){
try{return original.apply(h,arguments);}
catch(error){if(arguments.length<3||url===undefined||url===null)throw error;return original.call(h,state,title);}
};
try{h[name]=wrapped;}catch(e){}
});
})();`;

// ---------------------------------------------------------------------------------------------------------------
// 6. Samenstellen
// ---------------------------------------------------------------------------------------------------------------

const viewportMatch = /<meta\s+name="viewport"\s+content="([^"]*)"\s*\/?>/.exec(exportHtml);
if (!viewportMatch) stop('geen viewport-meta in de export');
const viewport = viewportMatch[1];
if (viewport.includes('viewport-fit')) fail(`de viewport-meta noemt viewport-fit: ${viewport}`);

const resetMatch = /<style id="expo-reset">([\s\S]*?)<\/style>/.exec(exportHtml);
if (!resetMatch) stop('geen <style id="expo-reset"> in de export');
const resetCss = resetMatch[1]
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith('/*'))
  .join('');

const bgMatch = /\bbg:\s*'(#[0-9A-Fa-f]{6})'/.exec(readFileSync(join(root, 'src', 'theme', 'tokens.ts'), 'utf8'));
if (!bgMatch) stop('kleur bg niet gevonden in src/theme/tokens.ts');

// Een inline script eindigt bij de eerste "</script"; "<!--" kan de HTML-parser in een andere stand zetten. In
// JavaScript-strings, -regexen en -templates betekenen "<\/script" en "<\x21--" hetzelfde.
let escapes = 0;
function inlineScript(js) {
  const safe = js
    .replace(/<\/(script)/gi, (_m, word) => {
      escapes += 1;
      return `<\\/${word}`;
    })
    .replace(/<!--/g, () => {
      escapes += 1;
      return '<\\x21--';
    });
  return `<script>${safe}</script>`;
}

const scripts = [
  inlineScript(runtimeJs),
  inlineScript(commonJs),
  ...chunks.map((c) => inlineScript(c.js)),
  inlineScript(entryJs),
];

const html = [
  '<!DOCTYPE html>',
  '<html lang="nl">',
  '<head>',
  '<meta charset="utf-8">',
  `<meta name="viewport" content="${viewport}">`,
  '<title>MuscleMate</title>',
  inlineScript(bootJs),
  `<style id="expo-reset">${resetCss}</style>`,
  `<style>html,body{background-color:${bgMatch[1]}}</style>`,
  `<style id="expo-generated-fonts">${fontCss}</style>`,
  '</head>',
  '<body>',
  '<noscript>Zet JavaScript aan om MuscleMate te gebruiken.</noscript>',
  '<div id="root"></div>',
  ...scripts,
  '</body>',
  '</html>',
  '',
].join('\n');

// ---------------------------------------------------------------------------------------------------------------
// 7. Controleren
// ---------------------------------------------------------------------------------------------------------------

if (!html.startsWith('<!DOCTYPE html>')) fail('begint niet met <!DOCTYPE html>');

// Persoonlijke gegevens en lokale paden mogen er niet in.
for (const needle of ['gmail', 'Users\\', 'Users/', 'scratch-workspaces']) {
  if (html.includes(needle)) fail(`de uitvoer bevat "${needle}"`);
}
const userName = userInfo().username;
if (userName.length >= 3 && html.toLowerCase().includes(userName.toLowerCase())) fail('de uitvoer bevat je gebruikersnaam');

// Niets mag een bestand van de server vragen.
for (const needle of ['src="/', "src='/", 'href="/', "href='/"]) {
  if (html.includes(needle)) fail(`de uitvoer bevat ${needle}`);
}
// Het HTML-geraamte (zonder de inhoud van scripts en stijlen) heeft geen enkel src- of href-attribuut.
const shell = html.replace(/<script>[\s\S]*?<\/script>/g, '<script></script>').replace(/<style([^>]*)>[\s\S]*?<\/style>/g, '<style$1></style>');
if (/\s(src|href)\s*=/i.test(shell)) fail('het HTML-geraamte laadt iets via src of href');
if (/https?:\/\//i.test(shell)) fail('het HTML-geraamte noemt een http(s)-adres');
// Stijlen laden alleen data-URI's.
const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
if (/@import/i.test(css)) fail('een stijl gebruikt @import');
for (const m of css.matchAll(/url\(\s*(['"]?)([^'")]*)/g)) {
  if (!m[2].startsWith('data:')) fail(`een stijl laadt ${m[2].slice(0, 60)}`);
}
// Precies de verwachte scripts, allemaal inline.
// Geteld in het geraamte: de tekst "<script>" kan ook in een JavaScript-string staan.
const scriptCount = shell.split('<script></script>').length - 1;
if (scriptCount !== 4 + chunks.length) fail(`verwachtte ${4 + chunks.length} scripts, vond ${scriptCount}`);
if (/<script\s[^>]*src=/i.test(html)) fail('een script heeft een src');
if (!html.trimEnd().endsWith(`${scripts[scripts.length - 1]}\n</body>\n</html>`)) fail('de entry is niet het laatste script');

// De vlag zit echt in deze bundel.
if (!html.includes('De productdatabase is in deze versie niet beschikbaar.')) fail('de artifact-teksten ontbreken: is de vlag meegekomen?');

if (problems.length) {
  console.error('\nbuild-artifact: de uitvoer klopt niet:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(outFile, html, 'utf8');

const bytes = Buffer.byteLength(html, 'utf8');
const httpStrings = allBundleJs.reduce((n, js) => n + (js.match(/https?:\/\//g) ?? []).length, 0);
console.log('');
console.log(`build-artifact: ${relative(root, outFile).split(sep).join('/')} geschreven`);
console.log(`  grootte          ${bytes} bytes (${(bytes / 1024 / 1024).toFixed(2)} MB)`);
console.log(`  scripts          runtime, common, ${chunks.length} chunks, entry (plus het opstartscript)`);
console.log(`  letters          ${fonts.map((f) => f.family).join(', ')}`);
console.log(`  ontsnapt         ${escapes} keer "</script" of "<!--" in de scripts`);
console.log(`  niet ingevoegd   ${otherAssets.length} bestanden (${otherAssets.map((f) => basename(f)).join(', ') || 'geen'})`);
console.log(`  http(s) in JS    ${httpStrings} keer als tekst (links en foutmeldingen, geen verzoek)`);
