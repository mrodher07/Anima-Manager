/**
 * Recorre la aplicación compilada en un navegador de verdad, como lo haría una mesa: monta una
 * campaña, hace una ficha, la tira, pelea, cambia una regla, exporta, importa y restaura.
 *
 *   npm run build && npx vite preview --port 4173 &
 *   node tools/probar-web.mjs http://localhost:4173 [--movil] [--tema=vinetas] [--fotos=carpeta]
 *
 * Los cálculos ya los comprueba la suite; aquí se mira que las pantallas los usen, que lo que
 * se hace en una se vea en las demás y que nada se pierda al recargar. La ficha y el combate se
 * colocan de otra manera en cada estilo, así que hay que pasarla con los tres: sin `--tema` va
 * «Campo de batalla», y con `vinetas` o `vidriera`, los otros dos. Necesita Playwright, que no
 * es dependencia del proyecto (`npm i --no-save playwright`).
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [base = 'http://localhost:4173', ...resto] = process.argv.slice(2);
const movil = resto.includes('--movil');
const fotos = resto.find((x) => x.startsWith('--fotos='))?.split('=')[1];
const tema = resto.find((x) => x.startsWith('--tema='))?.split('=')[1];
if (fotos) mkdirSync(fotos, { recursive: true });

const resultados = [];
const ok = (bien, que) => {
  resultados.push(Boolean(bien));
  console.log(bien ? '  ✓' : '  ✗', que);
};

const navegador = await chromium.launch();
const contexto = await navegador.newContext({
  viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  isMobile: movil,
  hasTouch: movil,
  acceptDownloads: true,
  locale: 'es-ES',
  reducedMotion: 'reduce',
});
const p = await contexto.newPage();
p.setDefaultTimeout(5000);
const problemas = [];
p.on('pageerror', (e) => problemas.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') problemas.push(m.text()); });

const main = p.locator('main');
const boton = (nombre, donde = p) => donde.getByRole('button', { name: nombre }).first();
const pulsar = (nombre, donde = p) => boton(nombre, donde).click();
const seccion = (nombre) => pulsar(nombre, p.getByRole('navigation', { name: 'Secciones' }));
const pestana = (nombre) => main.locator('nav').getByRole('button', { name: nombre, exact: true }).first().click();
/** Si se llega a ver: lo que se guarda o se carga aparte tarda un instante. */
const seVe = (loc) => loc.first().waitFor({ timeout: 8000 }).then(() => true, () => false);
const numeroDe = async (loc) => Number((await loc.innerText()).replace('−', '-').match(/-?\d+/)?.[0]);
const abrir = async (titulo) => {
  const caja = main.locator('details').filter({ has: p.locator('summary', { hasText: titulo }) }).first();
  if (!(await caja.evaluate((d) => d.open))) await caja.locator('> summary').click();
  return caja;
};
/** Deja que se guarde lo escrito: se guarda solo, un momento después de la última tecla. */
const guardado = () => p.waitForTimeout(900);
const foto = async (n) => { if (fotos) await p.screenshot({ path: `${fotos}/${n}.png` }); };
const paso = async (titulo, hacer) => {
  console.log(`== ${titulo}`);
  try {
    await hacer();
  } catch (e) {
    ok(false, `${titulo}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`);
    await foto(`fallo-${resultados.length}`);
  }
};

await p.goto(base);
await p.waitForLoadState('networkidle');
if (tema) {
  await p.evaluate((t) => localStorage.setItem('anima-manager:tema', t), tema);
  await p.reload();
  await p.waitForLoadState('networkidle');
}

await paso('La primera vez', async () => {
  ok(await seVe(main.getByRole('heading', { level: 1, name: 'Personajes' })), 'Se abre en Personajes');
  await foto('1-vacio');
});

await paso('Una campaña', async () => {
  await seccion('Campañas');
  await pulsar('Nueva campaña', main);
  await p.getByLabel('Nombre', { exact: true }).fill('La prueba');
  await p.getByLabel(/Los que Caminaron/i).check();
  await pulsar('Crear campaña');
  await main.getByRole('heading', { level: 1, name: 'La prueba' }).waitFor();
  ok(await seVe(boton('La prueba', p.locator('.franja'))), 'Queda como la campaña activa');
  await foto('2-campana');
});

await paso('Una ficha', async () => {
  await seccion('Personajes');
  await pulsar('Nuevo personaje', main);
  await p.locator('#nombre').fill('Drak');
  await p.locator('#raza').selectOption('Turak');
  await p.getByLabel('Categoría 1', { exact: true }).selectOption('Guerrero');
  ok(/^La prueba/.test(await p.locator('#campana-ficha option:checked').textContent()), 'Nace en la campaña activa');
  await pestana('Características');
  for (const [c, v] of Object.entries({ AGI: 8, CON: 11, DES: 8, FUE: 11, INT: 6, PER: 6, POD: 6, VOL: 6 })) {
    await p.locator(`#car-${c}`).fill(String(v));
  }
  await pestana('Habilidades');
  const ataque = main.locator('tr', { hasText: 'Ataque' }).first();
  await ataque.locator('input').first().fill('100');
  // Guerrero: 2 PD el punto de Ataque, +5 de su nivel y +10 de su DES. Es la cuenta de la hoja.
  ok(await numeroDe(ataque.locator('td').last()) === 65, 'Ataque: 100 PD, +5 de categoría y +10 de DES, 65');
  await pestana('Equipo');
  await abrir('Armas');
  await pulsar('Añadir arma', main);
  await p.getByLabel('Arma', { exact: true }).selectOption('Ballesta');
  await p.getByLabel('Munición', { exact: true }).selectOption('Saetas');
  await p.getByLabel('Calidad munición').fill('5');
  ok(/Daño 60/.test(await main.locator('.cuentas-arma').innerText()), 'Ballesta con Saetas de calidad +5: daño 60, como la hoja');
  await pulsar('Añadir arma', main);
  await p.getByLabel('Arma', { exact: true }).nth(1).selectOption('Espada larga');
  await pestana('Ventajas');
  await p.getByPlaceholder('Buscar ventaja').fill('reflejos rapidos');
  await main.locator('.lista-seleccion label').first().click();
  ok(await seVe(boton(/^Quitar Reflejos rápidos/, main)), 'Una ventaja se encuentra sin la tilde y queda puesta');
  await foto('3-editor');
  await guardado();
  await p.reload();
  await p.waitForLoadState('networkidle');
  ok(/editar\/ventajas$/.test(p.url()) && await seVe(boton(/^Quitar Reflejos rápidos/, main)), 'Al recargar sigue donde estaba, con lo hecho');
});

let pvMax = 0;
await paso('La ficha y sus mandos', async () => {
  await pestana('Ficha');
  await main.getByRole('button', { name: /^Tirar Ataque con Espada larga/ }).click();
  const dado = main.locator('.mando .dado-bandeja');
  const total = await numeroDe(dado.locator('.total'));
  const sumandos = await dado.locator('.cuenta').innerText();
  const suma = sumandos.replace(/\(.*?\)/g, '').replace(/ − /g, ' + -').split('+').map((x) => Number(x)).reduce((a, b) => a + b, 0);
  ok(total === suma, `La tirada cuadra: ${sumandos} = ${total}`);
  // El registro está a la vista o detrás de su botón; en el móvil, con los ajustes.
  const registro = main.locator('.cuaderno .registro');
  const guardadoAparte = !(await registro.isVisible());
  if (guardadoAparte) {
    if (!(await boton('Registro', main).isVisible())) await main.locator('.resumen-ajustes').click();
    await pulsar('Registro', main);
  }
  ok(await seVe(registro.getByText('Ataque con Espada larga')), 'Queda en el registro');
  if (guardadoAparte) await pulsar('Cerrar el registro', main);
  const vida = main.getByRole('button', { name: /^Vida: / });
  pvMax = Number((await vida.innerText()).match(/\/\s*(\d+)/)[1]);
  await vida.click();
  await pulsar('Bajar Vida 10', main);
  ok(await numeroDe(vida.locator('.cifra')) === pvMax - 10, `Restar 10 deja la vida en ${pvMax - 10} de ${pvMax}`);
  await foto('4-ficha');
  await p.keyboard.press('Escape');
  await guardado();
});

await paso('Un enemigo del manual y otro a mano', async () => {
  await seccion('Bestiario');
  await pulsar('Traer del manual', main);
  await p.getByRole('dialog').getByRole('searchbox').fill('cadaver');
  await p.getByRole('dialog').getByRole('button', { name: /Cadáver animado/ }).first().click();
  ok(await seVe(main.locator('.enemigo', { hasText: 'Cadáver animado' })), 'La criatura del manual entra en el bestiario');
  await pulsar('Nuevo enemigo', main);
  await guardado();
});

let pvEnemigo = 0;
await paso('Un combate', async () => {
  await seccion('Campañas');
  await pestana('Combate');
  await pulsar('Nuevo combate', main);
  const entran = await abrir('Quién entra');
  await entran.getByLabel('Drak').check();
  await entran.locator('.opcion', { hasText: 'Cadáver animado' }).getByRole('button', { name: /Añadir/ }).click();
  await pulsar(/Tirar por los 2 que faltan/, main);
  await pulsar('Empezar', main);
  const mando = main.locator('.mando-combate');
  const primero = await mando.locator('strong').innerText();
  ok(['Drak', 'Cadáver animado'].includes(primero), `Empieza ${primero}`);
  // Un ataque cantado, para que salga siempre lo mismo.
  const lados = main.locator('.lados > section');
  await lados.first().getByRole('combobox').first().selectOption({ label: 'Drak' });
  const victima = lados.nth(1);
  await victima.getByRole('combobox').first().selectOption({ label: 'Cadáver animado' });
  const pvAntes = Number((await victima.innerText()).match(/PV\s+(\d+)/)[1]);
  pvEnemigo = pvAntes;
  await main.getByLabel('Total, si ya ha tirado').first().fill('300');
  await main.getByLabel('Total, si ya ha tirado').nth(1).fill('10');
  await pulsar('Resolver el ataque', main);
  const dano = await numeroDe(main.locator('.desenlace .cifra', { hasNotText: /^(300|10)$/ }).first());
  const pvDespues = Number((await victima.innerText()).match(/PV\s+(\d+)/)[1]);
  ok(dano > 0 && pvDespues === Math.max(0, pvAntes - dano), `El golpe quita ${dano}: de ${pvAntes} a ${pvDespues}`);
  await foto('5-combate');
  await pulsar('Deshacer', main);
  ok(Number((await victima.innerText()).match(/PV\s+(\d+)/)[1]) === pvAntes, 'Deshacer lo devuelve');
  await pulsar(/^Siguiente/, mando);
  ok((await mando.locator('strong').innerText()) !== primero, 'Pasar turno le toca al otro');
  await seccion('Personajes');
  ok(await p.locator('.aviso-combate').isVisible(), 'Fuera del combate, la franja avisa de que hay uno en marcha');
  await p.locator('.aviso-combate').click();
  await pulsar(/Cerrar el asalto/, main);
  await guardado();
});

await paso('El jugador, desde su ficha', async () => {
  await seccion('Personajes');
  await main.getByRole('button', { name: 'Drak' }).first().click();
  await pestana('Combate');
  const orden = main.getByRole('list', { name: 'Orden de iniciativa' });
  ok(await seVe(orden.getByRole('button', { name: 'Cadáver animado' })), 'Ve el combate en marcha desde su personaje');
  // Lo del registro no cuenta: ahí está el daño que se ha hecho, que lo sabe todo el mundo.
  const aLaVista = await main.evaluate((m) => {
    const copia = m.cloneNode(true);
    copia.querySelector('.registro')?.remove();
    return copia.textContent;
  });
  ok(!/\bPV\b/.test(aLaVista) && !aLaVista.includes(pvEnemigo), 'Y no ve la vida de los enemigos');
  await pulsar('Tirar mi iniciativa', main);
  ok(await seVe(main.getByText(/Has sacado/)), 'Al cerrarse el asalto le pide la iniciativa otra vez, y la tira');
  const atacar = boton('Atacar', main);
  const [caja, secciones] = await Promise.all([atacar.boundingBox(), p.locator('nav.carril').boundingBox()]);
  const suelo = movil ? secciones.y : 900;
  ok(caja.y > 0 && caja.y + caja.height <= suelo, '«Atacar» está a la vista sin desplazarse');
  await foto('6-jugador');
  await atacar.click();
  const queda = main.locator('.en-que-queda .titular');
  ok(await seVe(queda), `Ataca, y se dice en qué queda: «${await queda.textContent()}»`);
  await foto('7-golpe');
  // Tras tirar, los botones se hacen un momento los sordos: no se deshace por tocar dos veces.
  await p.waitForTimeout(900);
  await pulsar('Deshacer', main);
  ok(await seVe(atacar), 'Y deshacerlo lo deja como estaba');
  await guardado();
});

await paso('Terminar', async () => {
  await seccion('Campañas');
  await pestana('Combate');
  await pulsar('Combates de la campaña', main);
  await p.getByRole('menuitem', { name: 'Terminar el combate' }).click();
  ok(/Terminado/.test(await main.locator('.mando-combate').innerText()), 'El combate queda terminado y a la vista');
  await p.waitForTimeout(200);
  ok(!(await p.locator('.aviso-combate').isVisible()), 'Y la franja deja de avisar');
});

await paso('Una regla de la casa', async () => {
  await pestana('Reglas');
  const regla = await abrir('Puntos de Vida');
  const formula = regla.locator('textarea').first();
  const oficial = await formula.inputValue();
  await formula.fill(`(${oficial}) + 7`);
  await pulsar('Guardar fórmula', regla);
  ok(await seVe(regla.getByText('casera')), 'La regla cambiada sale marcada como casera');
  await formula.fill('no existe + 1');
  ok(await boton('Guardar fórmula', regla).isDisabled(), 'Una fórmula rota no se puede guardar');
  await guardado();
  await seccion('Personajes');
  const tarjeta = main.locator('.tarjeta-personaje', { hasText: 'Drak' });
  await p.waitForTimeout(600);
  ok(Number((await tarjeta.innerText()).match(/\/\s*(\d+)/)[1]) === pvMax + 7, `Con ella, la vida de Drak pasa de ${pvMax} a ${pvMax + 7}`);
});

await paso('Contenido propio', async () => {
  await seccion('Campañas');
  await pestana('Contenido propio');
  await p.getByLabel('Qué quieres crear').selectOption({ label: 'Armas' }).catch(() => p.getByLabel('Qué quieres crear').selectOption({ index: 0 }));
  await pulsar(/^(Nueva|Añadir|Crear)/, main);
  await main.getByLabel('Nombre', { exact: true }).last().fill('Colmillo de prueba');
  await guardado();
  await seccion('Personajes');
  await main.getByRole('button', { name: 'Drak' }).first().click();
  await pestana('Editar');
  await pestana('Equipo');
  await abrir('Armas');
  ok((await p.getByLabel('Arma', { exact: true }).first().locator('option').allInnerTexts()).includes('Colmillo de prueba'), 'El arma inventada sale en la lista al hacer una ficha');
});

let json = '';
let xlsx = '';
// Cada pasada en su carpeta: así se pueden lanzar varias a la vez.
const descargas = mkdtempSync(join(tmpdir(), 'probar-web-'));
const descargar = async (hacer, nombre) => {
  const [d] = await Promise.all([p.waitForEvent('download'), hacer()]);
  const ruta = join(descargas, nombre);
  await d.saveAs(ruta);
  return ruta;
};
await paso('Exportar e importar', async () => {
  await seccion('Personajes');
  const tarjeta = main.locator('.tarjeta-personaje', { hasText: 'Drak' });
  const opcion = async (n) => {
    await tarjeta.getByRole('button', { name: /^Más cosas/ }).click();
    await p.getByRole('menuitem', { name: n }).click();
  };
  json = await descargar(() => opcion(/JSON/), 'anima-prueba.json');
  xlsx = await descargar(() => opcion(/Excel/), 'anima-prueba.xlsx');
  ok(readFileSync(json, 'utf8').includes('Drak') && readFileSync(xlsx).subarray(0, 2).toString() === 'PK', 'Se guarda en JSON y en Excel');
  await opcion(/Borrar/);
  await pulsar('Borrar la ficha', p.getByRole('dialog'));
  await p.waitForTimeout(300);
  ok(await main.locator('.tarjeta-personaje').count() === 0, 'Se borra tras confirmarlo');
  await p.locator('input[accept=".xlsx,.xlsm"]').setInputFiles(xlsx);
  await main.locator('.tarjeta-personaje', { hasText: 'Drak' }).waitFor();
  ok(true, 'Vuelve desde el Excel');
  await main.locator('.tarjeta-personaje').getByRole('button', { name: 'Drak' }).first().click();
  ok(await seVe(main.getByText('Espada larga')), 'Con su espada');
  await seccion('Personajes');
  await p.locator('input[accept="application/json,.json"]').setInputFiles(json);
  await main.locator('.tarjeta-personaje', { hasText: 'Drak' }).nth(1).waitFor();
  ok(true, 'Y desde el JSON, que es otra ficha');
});

await paso('Copia de seguridad', async () => {
  await seccion('Ajustes');
  await pestana('Copia de seguridad');
  const copia = await descargar(() => pulsar('Guardar una copia', main), 'anima-copia.json');
  ok(readFileSync(copia, 'utf8').includes('La prueba'), 'La copia lleva la campaña');
  await seccion('Personajes');
  for (let i = 0; i < 2; i++) {
    await main.getByRole('button', { name: /^Más cosas/ }).first().click();
    await p.getByRole('menuitem', { name: /Borrar/ }).click();
    await pulsar('Borrar la ficha', p.getByRole('dialog'));
    await p.waitForTimeout(300);
  }
  await seccion('Ajustes');
  await pestana('Copia de seguridad');
  await p.locator('input[accept="application/json,.json"]').setInputFiles(copia);
  await pulsar(/^Restaurar$/, main);
  await p.getByText(/^Restaurado:/).first().waitFor();
  await seccion('Personajes');
  ok(await seVe(main.locator('.tarjeta-personaje', { hasText: 'Drak' }).nth(1)), 'Restaurarla devuelve lo borrado');
});

await paso('Diario', async () => {
  await seccion('Campañas');
  await pestana('Diario');
  await p.getByLabel('Título').fill('La llegada');
  await p.getByLabel('Qué pasó').fill('Drak llega a la ciudad.');
  await pulsar('Guardar sesión', main);
  ok(await seVe(main.getByRole('heading', { name: 'La llegada' })), 'La sesión queda apuntada');
});

await paso('Aspecto, teclado y navegación', async () => {
  await seccion('Ajustes');
  await pestana('Aspecto');
  await main.getByText('Medieval', { exact: true }).first().click();
  ok(await p.evaluate(() => document.documentElement.dataset.tema) === 'medieval', 'El tema se cambia al momento');
  await p.reload();
  await p.waitForLoadState('networkidle');
  ok(await p.evaluate(() => document.documentElement.dataset.tema) === 'medieval', 'Y sigue puesto al volver');
  const antes = p.url();
  await seccion('Galería');
  await p.goBack();
  ok(p.url() === antes, 'El botón de atrás del navegador vuelve a la pantalla anterior');
  const menu = p.locator('.franja .campana-activa');
  await menu.focus();
  await p.keyboard.press('Enter');
  await p.keyboard.press('ArrowDown');
  ok(await p.evaluate(() => document.activeElement?.getAttribute('role')?.startsWith('menuitem')), 'Los menús se recorren con las flechas');
  await p.keyboard.press('Escape');
  ok(await p.getByRole('menu').count() === 0 && await menu.evaluate((m) => m === document.activeElement), 'Escape los cierra y devuelve el foco');
});

await paso('Sin sitio donde perderse', async () => {
  await p.goto(`${base}/#/personajes/no-existe`);
  await p.waitForTimeout(400);
  ok((await main.innerText()).trim().length > 0, 'Un enlace a una ficha que no está no deja la pantalla en blanco');
});

await paso('Si falta una parte por cargar', async () => {
  // Otra pestaña a la que no se le deja adelantar nada: así falta lo que tiene que faltar.
  const abrirSin = async (contestar) => {
    const q = await contexto.newPage();
    await q.addInitScript(() => { window.requestIdleCallback = () => 0; });
    await q.goto(base);
    await q.getByRole('heading', { level: 1 }).waitFor();
    const estado = { falla: true };
    await q.route(/\/assets\/VistaGaleria-|\/$/, (r) => (estado.falla ? contestar(r) : r.continue()));
    await q.evaluate(() => { location.hash = '#/galeria'; });
    return { q, estado, galeria: q.getByRole('heading', { level: 1, name: 'Galería' }) };
  };

  const sinRed = await abrirSin((r) => r.abort('internetdisconnected'));
  ok(await seVe(sinRed.q.getByText('Sin conexión, y hay una parte')), 'Sin conexión, lo dice en lugar de dar un fallo');
  ok(await boton('Recargar', sinRed.q).count() === 0, 'Y no aconseja recargar, que sería quedarse sin aplicación');
  await sinRed.q.waitForTimeout(300);
  if (fotos) await sinRed.q.screenshot({ path: `${fotos}/12-sin-red.png` });
  sinRed.estado.falla = false;
  await sinRed.q.evaluate(() => window.dispatchEvent(new Event('online')));
  ok(await seVe(sinRed.galeria) && (await sinRed.q.locator('.recado').count()) === 0, 'Al volver la conexión se abre sola');
  await sinRed.q.close();

  const otra = await abrirSin((r) =>
    r.request().url().endsWith('/')
      ? r.fulfill({ contentType: 'text/html', body: '<script type="module" src="/assets/index-otra.js"></script>' })
      : r.fulfill({ status: 404, body: '' }));
  ok(await seVe(otra.q.getByText('seguramente ha salido una versión nueva')), 'Si se publica una versión nueva con la aplicación abierta, lo dice');
  otra.estado.falla = false;
  await pulsar('Recargar', otra.q);
  ok(await seVe(otra.galeria), 'Y al recargar se sigue en la misma pantalla');
  await otra.q.close();
});

ok(problemas.length === 0, `Sin errores en la consola${problemas.length ? `: ${[...new Set(problemas)].slice(0, 5).join(' | ')}` : ''}`);
await navegador.close();
rmSync(descargas, { recursive: true, force: true });
const mal = resultados.filter((x) => !x).length;
console.log(`\n${resultados.length - mal}/${resultados.length} bien`);
process.exit(mal ? 1 : 0);
