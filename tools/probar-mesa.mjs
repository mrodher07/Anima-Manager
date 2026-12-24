/**
 * Una mesa de verdad: la máster en un ordenador y un jugador en su móvil, cada uno con su
 * cuenta, jugando un combate a la vez.
 *
 *   node tools/nube-de-pega.mjs &
 *   VITE_SUPABASE_URL=http://localhost:54329 VITE_SUPABASE_ANON_KEY=de-pega npx vite build
 *   npx vite preview --port 4173 &
 *   node tools/probar-mesa.mjs http://localhost:4173 [--tema=vinetas] [--fotos=carpeta]
 *
 * Mira dos cosas: que lo que hace uno le llegue al otro, y que **nadie vea ni toque lo que no
 * es suyo**. Lo segundo se le pregunta al servidor directamente, saltándose las pantallas, que
 * es lo que haría quien quisiera hacer trampas. Con `--tema`, el jugador juega con ese aspecto.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [base = 'http://localhost:4173', ...resto] = process.argv.slice(2);
const NUBE = resto.find((x) => x.startsWith('--nube='))?.slice(7) ?? 'http://localhost:54329';
const fotos = resto.find((x) => x.startsWith('--fotos='))?.slice(8);
if (fotos) mkdirSync(fotos, { recursive: true });
const tema = resto.find((x) => x.startsWith('--tema='))?.slice(7);

const resultados = [];
const ok = (bien, que) => {
  resultados.push(Boolean(bien));
  console.log(bien ? '  ✓' : '  ✗', que);
};
const problemas = [];
const navegador = await chromium.launch();

/** Alguien delante de su pantalla. */
async function persona(nombre, movil) {
  const contexto = await navigador(movil);
  const p = await contexto.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => problemas.push(`${nombre}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') problemas.push(`${nombre}: ${m.text()}`); });
  await p.goto(base);
  if (movil && tema) {
    await p.evaluate((t) => localStorage.setItem('anima-manager:tema', t), tema);
    await p.reload();
  }
  const main = p.locator('main');
  const boton = (n, donde = p) => donde.getByRole('button', { name: n }).first();
  const yo = {
    p, main, boton,
    /** El medidor de la vida, en su ficha o en su combate. */
    vida: main.getByRole('button', { name: /^Vida: / }),
    pulsar: (n, donde = p) => boton(n, donde).click(),
    seccion: (n) => boton(n, p.getByRole('navigation', { name: 'Secciones' })).click(),
    pestana: (n) => main.locator('nav').getByRole('button', { name: n, exact: true }).first().click(),
    foto: async (n) => { if (fotos) await p.screenshot({ path: `${fotos}/${n}.png` }); },
    /** Entra en su cuenta, haciéndosela si hace falta, y se pone nombre. */
    cuenta: async (correo, clave, hacerla = true) => {
      await yo.seccion('Ajustes');
      if (hacerla) await yo.pulsar('No tengo cuenta', main);
      await main.getByLabel('Correo').fill(correo);
      await main.getByLabel('Contraseña').fill(clave);
      await yo.pulsar(hacerla ? 'Crear cuenta' : 'Entrar', main);
      await main.getByRole('heading', { name: correo }).waitFor();
      if (!hacerla) return;
      const campo = main.getByLabel('Cómo te ve el resto de la mesa');
      // El nombre que pone el servidor llega un poco después, y pisaría lo escrito.
      await p.waitForFunction(() => document.querySelector('#cuenta-nombre')?.value);
      await campo.fill(nombre);
      await campo.blur();
      await p.waitForTimeout(300);
    },
  };
  return yo;
}
const navigador = (movil) => navegador.newContext({
  viewport: movil ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  isMobile: movil,
  hasTouch: movil,
  locale: 'es-ES',
  reducedMotion: 'reduce',
});

const seVe = (loc, cuanto = 6000) => loc.first().waitFor({ timeout: cuanto }).then(() => true, () => false);
const seVa = (loc, cuanto = 6000) => loc.first().waitFor({ state: 'hidden', timeout: cuanto }).then(() => true, () => false);
const paso = async (titulo, hacer) => {
  console.log(`== ${titulo}`);
  try {
    await hacer();
  } catch (e) {
    ok(false, `${titulo}: ${String(e.message).split('\n').slice(0, 3).join(' ')}`);
    await maria?.foto(`fallo-${resultados.length}-master`);
    await luis?.foto(`fallo-${resultados.length}-jugador`);
  }
};

/** Preguntar al servidor sin pasar por las pantallas, con la llave de quien sea. */
async function aPelo(ruta, llave, opciones = {}) {
  const r = await fetch(`${NUBE}${ruta}`, {
    ...opciones,
    headers: { 'content-type': 'application/json', ...(llave ? { authorization: `Bearer ${llave}` } : {}) },
  });
  const cuerpo = await r.text();
  return { estado: r.status, datos: cuerpo ? JSON.parse(cuerpo) : null };
}
const llaveDe = async (correo, clave) =>
  (await aPelo('/auth/v1/token?grant_type=password', null, { method: 'POST', body: JSON.stringify({ email: correo, password: clave }) })).datos.access_token;

const marca = Date.now().toString(36);
const CLAVE = 'una-clave-larga';
const correoDe = (quien) => `${quien}-${marca}@prueba.test`;
let codigo = '';

// Dos navegadores a la vez, como en la mesa.
let maria;
let luis;
[maria, luis] = await Promise.all([persona('María', false), persona('Luis', true)]);

await paso('Las cuentas', async () => {
  await Promise.all([maria.cuenta(correoDe('maria'), CLAVE), luis.cuenta(correoDe('luis'), CLAVE)]);
  await maria.pulsar('Sincronizar ahora', maria.main);
  ok(await seVe(maria.main.getByRole('status').filter({ hasText: /día|sincron/i })), 'Entran los dos y se sincroniza');
  await maria.foto('1-cuenta');
});

await paso('La máster monta la campaña y saca un código', async () => {
  await maria.seccion('Campañas');
  await maria.pulsar(/campaña/i, maria.main.locator('.acciones, .vacio').first());
  await maria.main.getByLabel('Nombre', { exact: true }).fill('La mesa de María');
  await maria.pulsar('Crear campaña', maria.main);
  // Una regla de la casa, para ver que la ficha del jugador se calcula con ella.
  await maria.pestana('Reglas');
  const regla = maria.main.locator('details').filter({ has: maria.p.locator('summary', { hasText: 'Puntos de Vida' }) }).first();
  await regla.locator('> summary').click();
  const formula = regla.locator('textarea').first();
  await formula.fill(`${await formula.inputValue()} + 7`);
  await maria.pulsar('Guardar fórmula', regla);
  await maria.pestana('Jugadores');
  await maria.pulsar('Generar un código', maria.main);
  codigo = (await maria.main.locator('.invitaciones code').first().innerText()).trim();
  ok(/^[A-Z0-9]{6}$/.test(codigo), `El código es ${codigo}`);
});

await paso('El jugador hace su ficha y se une', async () => {
  await luis.seccion('Personajes');
  await luis.pulsar('Nuevo personaje', luis.main);
  await luis.p.locator('#nombre').fill('Drak');
  // Sin un arma no hay con qué atacar.
  await luis.pestana('Equipo');
  await luis.main.locator('summary', { hasText: 'Armas' }).first().click();
  await luis.pulsar('Añadir arma', luis.main);
  await luis.main.getByLabel('Arma', { exact: true }).selectOption('Espada larga');
  await luis.p.waitForTimeout(900);
  await luis.seccion('Ajustes');
  await luis.main.getByLabel('Código de invitación').fill('ZZZZZZ');
  await luis.pulsar('Unirme', luis.main);
  ok(await seVe(luis.main.getByRole('alert')), 'Un código inventado no vale, y se dice');
  await luis.main.getByLabel('Código de invitación').fill(codigo.toLowerCase());
  await luis.pulsar('Unirme', luis.main);
  ok(await seVe(luis.main.getByText('Ya estás en «La mesa de María»')), 'Con el bueno entra, aunque lo escriba en minúsculas');
  await luis.foto('2-unirse');
  await luis.pulsar('Llevar «Drak» a la campaña', luis.main);
  ok(await seVe(luis.boton('La mesa de María', luis.p.locator('.franja'))), 'Y la mesa pasa a ser su campaña activa');
  await luis.seccion('Personajes');
  await luis.pulsar('Drak', luis.main);
  ok(/27\s*\/\s*27/.test(await luis.vida.innerText()), 'Su ficha se calcula con la regla de la casa: 20 + 7 de vida');
});

await paso('La máster lo ve llegar', async () => {
  const fila = maria.main.locator('.cuadro-mesa tr', { hasText: 'Drak' });
  ok(await seVe(fila, 20000), 'Sale solo en la mesa, sin recargar');
  ok(/27\s*\/\s*27/.test(await fila.innerText()), 'Con los mismos números');
  ok(await seVe(maria.main.locator('.gente', { hasText: 'Luis' }), 20000), 'Y Luis entre los que juegan');
  ok(await seVe(maria.main.locator('.invitaciones', { hasText: '1 de 20 usos' })), 'Y que el código ya tiene un uso');
  await maria.foto('3-mesa');
  await maria.pulsar('Drak', fila);
  ok(await seVe(maria.main.getByText('Sólo se lee')), 'Puede abrir su ficha, sólo para leerla');
  ok(await maria.main.locator('input:not([type=search]), textarea').count() === 0, 'Y no hay nada que se pueda escribir');
  await maria.pulsar('Toda la mesa', maria.main);
});

await paso('Se monta un combate', async () => {
  await maria.seccion('Bestiario');
  await maria.pulsar('Nuevo enemigo', maria.main);
  await maria.main.getByLabel('Nombre', { exact: true }).fill('Bandido');
  // Una vida que no se pueda confundir con una iniciativa ni con un trozo de identificador.
  await maria.main.getByLabel('Puntos de Vida', { exact: true }).fill('8133');
  await maria.main.getByLabel('Turno', { exact: true }).fill('40');
  await maria.main.locator('input[type=file][accept="image/*"]').first().setInputFiles({
    name: 'bandido.png', mimeType: 'image/png', buffer: await maria.p.screenshot({ clip: { x: 0, y: 0, width: 300, height: 300 } }),
  });
  await maria.p.waitForTimeout(900);
  await maria.seccion('Campañas');
  await maria.pestana('Combate');
  await maria.pulsar('Nuevo combate', maria.main);
  await maria.main.getByLabel('Drak').first().check();
  await maria.pulsar('Añadir Bandido', maria.main);
  ok(await seVe(luis.p.locator('.aviso-combate'), 25000), 'Al jugador le sale el aviso en su móvil');
  await luis.p.locator('.aviso-combate').click();
  ok(await seVe(luis.main.getByText('Tira tu iniciativa')), 'Que le lleva a tirar su iniciativa');
  await luis.foto('4-iniciativa');
  await luis.pulsar('Tirar mi iniciativa', luis.main);
  ok(await seVe(luis.main.getByText(/Has sacado/)), 'La tira');
  ok(await seVe(maria.main.getByText('Falta 1 por tirar iniciativa'), 12000), 'Y a la máster le llega: ya sólo falta uno');
});

await paso('Se pelea', async () => {
  await maria.pulsar('Tirar por los enemigos', maria.main);
  // Cantada, para que siempre empiece el jugador.
  const suya = maria.main.getByLabel('Iniciativa de Drak', { exact: true });
  await suya.fill('300');
  await suya.blur();
  await maria.pulsar('Empezar', maria.main);
  ok(await seVe(luis.main.getByText('Es tu turno'), 12000), 'Al jugador le sale «Es tu turno»');
  await luis.foto('5-turno');
  const cara = luis.main.getByRole('list', { name: 'Orden de iniciativa' }).locator('li', { hasText: 'Bandido' }).locator('img');
  ok(await seVe(cara, 15000) && await cara.evaluate((i) => i.decode().then(() => i.naturalWidth > 0)), 'Y le ve la cara al Bandido, que la ha puesto la máster');
  const loQueVe = await luis.main.innerText();
  ok(!/8133/.test(loQueVe), 'Y no ve la vida del enemigo por ninguna parte');
  // En su móvil no están los números del Bandido: su total es para cantárselo a la máster.
  await luis.pulsar('Atacar', luis.main);
  ok(await seVe(luis.main.getByText('Díselo al máster')), 'Ataca, y lo que saca es para decírselo a la máster');
  ok(!/8133/.test(await luis.main.innerText()), 'Que sigue siendo la única que sabe la vida del Bandido');
  await luis.foto('5-golpe');
  await luis.p.waitForTimeout(900);
  await luis.pulsar('Listo', luis.main);
  await luis.vida.click();
  await luis.pulsar(/Bajar Vida 10/, luis.main);
  await luis.p.keyboard.press('Escape');
  ok(await seVe(maria.main.locator('.combatientes', { hasText: '17' }), 12000), 'Se baja 10 de vida y la máster lo ve');
  await maria.pulsar(/^Siguiente/, maria.main.locator('.mando-combate'));
  ok(await seVe(luis.main.getByText('Le toca a Bandido'), 12000), 'La máster pasa turno y al jugador le cambia');
  await maria.foto('6-combate');
});

await paso('Trampas', async () => {
  const [deMaria, deLuis] = await Promise.all([llaveDe(correoDe('maria'), CLAVE), llaveDe(correoDe('luis'), CLAVE)]);
  const intruso = (await aPelo('/auth/v1/signup', null, {
    method: 'POST', body: JSON.stringify({ email: correoDe('intruso'), password: CLAVE }),
  })).datos.access_token;
  const lee = async (que, llave) => (await aPelo(`/rest/v1/${que}?select=*`, llave)).datos;

  ok((await lee('enemigos', deLuis)).length === 0, 'El jugador no puede leer el bestiario');
  const combates = await lee('combates', deLuis);
  ok(combates.length === 1 && !/:8133\b|puntosVida|pvEnCombate|pvActuales/.test(JSON.stringify(combates)), 'En el combate que lee no va la vida de los enemigos');
  const [combate] = combates;
  await aPelo('/rest/v1/combates?on_conflict=id', deLuis, {
    method: 'POST', body: JSON.stringify([{ ...combate, datos: { ...combate.datos, asalto: 99 } }]),
  });
  ok((await lee('combates', deMaria))[0]?.datos.asalto !== 99, 'Ni cambiar el combate de la máster');
  const [ficha] = await lee('personajes', deMaria);
  await aPelo('/rest/v1/personajes?on_conflict=id', deMaria, {
    method: 'POST', body: JSON.stringify([{ ...ficha, datos: { ...ficha.datos, nombre: 'Robado' } }]),
  });
  ok((await lee('personajes', deLuis))[0].datos.nombre === 'Drak', 'La máster lee la ficha del jugador, pero no la cambia');
  await aPelo(`/rest/v1/campanas?id=eq.${combate.campana_id}`, deLuis, { method: 'DELETE' });
  ok((await lee('campanas', deMaria)).length === 1, 'El jugador no puede borrar la campaña');
  const [imagen] = await lee('imagenes', deMaria);
  const pedirImagen = async (llave) =>
    (await aPelo(`/storage/v1/object/sign/imagenes/${imagen.ruta}`, llave, { method: 'POST', body: '{"expiresIn":60}' })).estado;
  ok(await pedirImagen(deLuis) === 200 && await pedirImagen(intruso) !== 200, 'La imagen la ve la mesa y nadie más');
  for (const [quien, llave] of [['quien no está en la mesa', intruso], ['quien no tiene cuenta', null]]) {
    const visto = await Promise.all(
      ['campanas', 'personajes', 'enemigos', 'combates', 'tiradas', 'imagenes', 'invitaciones_campana', 'miembros_campana'].map((t) => lee(t, llave)),
    );
    ok(visto.every((v) => !Array.isArray(v) || v.length === 0), `Y ${quien} no ve nada`);
  }
});

await paso('El mismo jugador, en otro aparato', async () => {
  const ordenador = await persona('Luis en el ordenador', false);
  await ordenador.cuenta(correoDe('luis'), CLAVE, false);
  await ordenador.seccion('Personajes');
  ok(await seVe(ordenador.main.getByRole('button', { name: 'Drak' }), 8000), 'Su ficha está ahí al entrar');
  await ordenador.p.locator('.franja').getByRole('button', { name: /^Tema/ }).click();
  await ordenador.p.getByRole('menuitem', { name: /Medieval/ }).click();
  await ordenador.p.waitForTimeout(500);
  await luis.p.reload();
  ok(await luis.p.waitForFunction(() => document.documentElement.dataset.tema === 'medieval').then(() => true, () => false),
    'El tema que elige en uno llega al otro');
  await luis.foto('7-medieval');
  await ordenador.p.context().close();
});

await paso('A Luis se le va la red', async () => {
  const antes = problemas.length;
  const contexto = luis.p.context();
  await contexto.route(`${NUBE}/**`, (r) => r.abort());
  await luis.p.reload();
  ok(await seVe(luis.boton('La mesa de María', luis.p.locator('.franja'))), 'La campaña sigue ahí al recargar');
  ok(await seVe(luis.boton('Sin sincronizar', luis.p.locator('.franja')), 10000), 'Se avisa de que no se está sincronizando');
  await luis.vida.click();
  await luis.pulsar(/Bajar Vida 1$/, luis.main);
  ok(/16\s*\/\s*27/.test(await luis.vida.innerText()), 'Y la ficha, con las reglas de la casa');
  await luis.p.waitForTimeout(900);
  await contexto.unroute(`${NUBE}/**`);
  // Que el navegador diga que ha vuelto la conexión, como haría al volver la wifi.
  await luis.p.evaluate(() => window.dispatchEvent(new Event('online')));
  ok(await seVe(maria.main.locator('.combatientes', { hasText: '16' }), 12000), 'Al volver, lo que ha hecho sin red le llega a la máster');
  await luis.p.keyboard.press('Escape');
  problemas.length = antes;
});

await paso('Se acaba', async () => {
  await maria.pulsar('Combates de la campaña', maria.main);
  await maria.p.getByRole('menuitem', { name: 'Terminar el combate' }).click();
  ok(await seVa(luis.p.locator('.aviso-combate'), 25000), 'La máster lo termina y al jugador se le quita el aviso');
  await luis.seccion('Campañas');
  await luis.boton(/^Otras campañas|^Más cosas/, luis.main).click();
  await luis.p.getByRole('menuitem', { name: 'Salir de esta mesa' }).click();
  await luis.pulsar('Salir de la mesa', luis.p.getByRole('dialog'));
  ok(await seVa(luis.boton('La mesa de María', luis.p.locator('.franja'))), 'El jugador puede salirse');
  await luis.seccion('Personajes');
  ok(await seVe(luis.main.getByRole('button', { name: 'Drak' })), 'Y se lleva su personaje');
});

await paso('Sin errores', async () => {
  ok(problemas.length === 0, `La consola queda limpia${problemas.length ? `: ${[...new Set(problemas)].slice(0, 5).join(' | ')}` : ''}`);
});

await navegador.close();
const bien = resultados.filter(Boolean).length;
console.log(`\n${bien}/${resultados.length} bien`);
process.exit(bien === resultados.length ? 0 : 1);
