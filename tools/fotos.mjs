/**
 * Fotografía las pantallas de la aplicación con la partida de ejemplo.
 *
 *   npm run build -- --outDir /tmp/dist && npx vite preview --outDir /tmp/dist --port 4175 &
 *   node tools/fotos.mjs http://localhost:4175 carpeta [--tema=claro] [--movil] [--ancho=360] [--solo=mesa,ficha]
 *
 * Cada pantalla es una función que llega hasta ella pulsando lo mismo que pulsaría una
 * persona, así que de paso comprueba que se puede llegar. Con `--revisar` mira además lo que
 * una foto no enseña: campos y botones sin nombre para un lector de pantalla, identificadores
 * repetidos, títulos que se saltan un nivel, cifras que no caben en su casilla y, en el
 * móvil, botones demasiado pequeños para un dedo.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { partida } from './partida-de-ejemplo.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [base, carpeta, ...resto] = process.argv.slice(2);
const opcion = (n) => resto.find((x) => x.startsWith(`--${n}`))?.split('=')[1];
const movil = resto.includes('--movil');
const tema = opcion('tema') ?? 'oscuro';
const solo = opcion('solo')?.split(',');
mkdirSync(carpeta, { recursive: true });

/** Mete la partida en las bases del navegador, como si llevara meses usándose. */
export async function sembrar(pagina, datos, temaInicial) {
  await pagina.evaluate(async ({ datos, temaInicial }) => {
    const abrir = (nombre, version, alCrear) => new Promise((ok, mal) => {
      const s = indexedDB.open(nombre, version);
      s.onupgradeneeded = () => alCrear(s.result);
      s.onsuccess = () => ok(s.result);
      s.onerror = () => mal(s.error);
    });
    const guardar = (bd, tienda, filas) => new Promise((ok, mal) => {
      const tx = bd.transaction(tienda, 'readwrite');
      for (const f of filas) tx.objectStore(tienda).put(f);
      tx.oncomplete = ok;
      tx.onerror = () => mal(tx.error);
    });
    const bd = await abrir('anima-manager', 5, (b) => {
      for (const t of ['personajes', 'campanas', 'enemigos', 'tiradas', 'combates']) {
        if (!b.objectStoreNames.contains(t)) b.createObjectStore(t, { keyPath: 'id' });
      }
      if (!b.objectStoreNames.contains('borrados')) b.createObjectStore('borrados', { keyPath: 'clave' });
    });
    for (const t of ['personajes', 'campanas', 'enemigos', 'tiradas', 'combates']) await guardar(bd, t, datos[t]);
    bd.close();

    const bdi = await abrir('anima-manager-imagenes', 1, (b) => {
      const t = b.createObjectStore('imagenes', { keyPath: 'id' });
      t.createIndex('porCampana', 'campanaId');
      t.createIndex('porPersonaje', 'personajeId');
    });
    const filas = [];
    for (const i of datos.imagenes) {
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(i.svg)}`;
      await img.decode();
      const lienzo = Object.assign(document.createElement('canvas'), { width: i.ancho, height: i.alto });
      lienzo.getContext('2d').drawImage(img, 0, 0, i.ancho, i.alto);
      const blob = await new Promise((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.86));
      filas.push({
        id: i.id, tipo: i.tipo, nombre: i.nombre, descripcion: i.descripcion, campanaId: 'abel',
        personajeId: i.personajeId ?? null, anchura: i.ancho, altura: i.alto, bytes: blob.size,
        creadoEn: '2026-12-01T10:00:00Z', datos: blob,
      });
    }
    await guardar(bdi, 'imagenes', filas);
    bdi.close();
    localStorage.setItem('anima-manager:campana', 'abel');
    localStorage.setItem('anima-manager:tema', temaInicial);
  }, { datos, temaInicial });
}

/** Lo que está mal en la pantalla aunque se vea bien. Corre dentro del navegador. */
function defectos(movil) {
  const quejas = new Set();
  const seVe = (e) => {
    const c = e.getBoundingClientRect();
    return c.width > 0 && c.height > 0 && getComputedStyle(e).visibility !== 'hidden';
  };
  const corto = (e) => e.outerHTML.replace(/\s+/g, ' ').slice(0, 110);
  const conAria = (e) =>
    e.getAttribute('aria-label')?.trim() ||
    e.getAttribute('aria-labelledby')?.split(' ').map((i) => document.getElementById(i)?.textContent ?? '').join(' ').trim();

  for (const e of document.querySelectorAll('input, select, textarea')) {
    if (!seVe(e) || e.type === 'hidden') continue;
    if (!conAria(e) && !e.title && ![...(e.labels ?? [])].some((l) => l.textContent.trim())) quejas.add(`campo sin nombre: ${corto(e)}`);
  }
  for (const e of document.querySelectorAll('button, summary, a[href], [role=button]')) {
    if (!seVe(e)) continue;
    const alt = [...e.querySelectorAll('img')].map((i) => i.alt).join('');
    if (!conAria(e) && !e.textContent.trim() && !alt.trim()) quejas.add(`botón sin nombre: ${corto(e)}`);
  }
  for (const e of document.querySelectorAll('img:not([alt])')) quejas.add(`imagen sin alternativa: ${corto(e)}`);

  const vistos = new Set();
  for (const { id } of document.querySelectorAll('[id]')) {
    if (vistos.has(id)) quejas.add(`identificador repetido: ${id}`);
    vistos.add(id);
  }
  for (const e of document.querySelectorAll('label[for]')) {
    if (seVe(e) && !document.getElementById(e.htmlFor)) quejas.add(`etiqueta que no es de nadie: ${corto(e)}`);
  }
  let antes = 0;
  for (const e of document.querySelectorAll('main h1, main h2, main h3, main h4, main h5')) {
    if (!seVe(e)) continue;
    const nivel = Number(e.tagName[1]);
    if (nivel > antes + 1) quejas.add(`título que se salta un nivel (h${antes} → h${nivel}): ${e.textContent.trim().slice(0, 50)}`);
    antes = nivel;
  }
  // Un número a medias es peor que ninguno. Los textos largos no cuentan: ésos se desplazan.
  const lienzo = document.createElement('canvas').getContext('2d');
  for (const e of document.querySelectorAll('input:not([type=checkbox], [type=radio], [type=file], [type=color])')) {
    const texto = e.value || e.placeholder;
    if (!seVe(e) || (e.value && !/^[−-]?[\d.,]+$/.test(texto))) continue;
    const pinta = getComputedStyle(e);
    lienzo.font = `${pinta.fontWeight} ${pinta.fontSize} ${pinta.fontFamily}`;
    const bordes = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'];
    const sitio = bordes.reduce((queda, b) => queda - parseFloat(pinta[b]), e.getBoundingClientRect().width);
    if (lienzo.measureText(texto).width > sitio + 1) quejas.add(`no cabe «${texto}» (${Math.round(sitio)} px): ${corto(e)}`);
  }
  if (movil) {
    for (const e of document.querySelectorAll('button, summary, select, input:not([type=file]), textarea')) {
      if (!seVe(e)) continue;
      const c = e.getBoundingClientRect();
      const x = c.left + c.width / 2;
      const y = c.top + c.height / 2;
      /*
       * Lo que cuenta es hasta dónde responde al dedo, no lo que mide el dibujo: hay botones
       * con la zona agrandada por fuera, y casillas que se marcan tocando toda su línea.
       */
      const zona = (e.closest('label') ?? e).getBoundingClientRect();
      const despues = getComputedStyle(e, '::after');
      const extra = despues.content !== 'none' && despues.position === 'absolute' ? parseFloat(despues.height) || 0 : 0;
      const alto = Math.max(zona.height, extra);
      // En el mapa manda la casilla: 24, el mínimo de la WCAG. Si no se atina, se amplía.
      const minimo = e.closest('.mapa-batalla') ? 24 : 32;
      if (alto < minimo && x >= 0 && x <= innerWidth && y >= 0) quejas.add(`pequeño para un dedo (${Math.round(zona.width)}×${Math.round(alto)}): ${corto(e)}`);
    }
  }
  return [...quejas];
}

const { pantallas } = await import(opcion('guion') ?? './fotos-guion.mjs');

const navegador = await chromium.launch();
const contexto = await navegador.newContext({
  viewport: { width: Number(opcion('ancho') ?? (movil ? 390 : 1440)), height: movil ? 844 : 900 },
  deviceScaleFactor: Number(opcion('escala') ?? 1),
  isMobile: movil,
  hasTouch: movil,
  locale: 'es-ES',
  timezoneId: 'Europe/Madrid',
  reducedMotion: 'reduce',
});
const pagina = await contexto.newPage();
const errores = [];
pagina.on('pageerror', (e) => errores.push(`error: ${e.message}`));
pagina.on('console', (m) => { if (m.type() === 'error') errores.push(`consola: ${m.text()} ${m.location().url ?? ''}`); });
// Un botón que no está no va a aparecer a los treinta segundos.
pagina.setDefaultTimeout(6000);

await pagina.goto(base);
await pagina.waitForLoadState('networkidle');
await sembrar(pagina, partida, tema);

for (const [nombre, ir] of Object.entries(pantallas)) {
  if (solo && !solo.some((s) => nombre.includes(s))) continue;
  try {
    await pagina.goto(base);
    await pagina.waitForLoadState('networkidle');
    await ir(pagina, { movil });
    await pagina.waitForTimeout(250);
    const ancho = await pagina.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    if (ancho[0] > ancho[1] + 1) errores.push(`${nombre}: se desplaza de lado (${ancho[0]} > ${ancho[1]})`);
    if (resto.includes('--revisar')) errores.push(...(await pagina.evaluate(defectos, movil)).map((d) => `${nombre}: ${d}`));
    await pagina.screenshot({ path: `${carpeta}/${nombre}.png`, fullPage: !resto.includes('--ventana') });
    console.log('·', nombre);
  } catch (e) {
    errores.push(`${nombre}: ${String(e.message).split('\n')[0]}`);
  }
}
await navegador.close();
for (const e of new Set(errores)) console.log('!', e);
process.exitCode = errores.length > 0 ? 1 : 0;
