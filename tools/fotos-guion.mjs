/**
 * Las pantallas que se fotografían, y cómo se llega a cada una.
 *
 * A casi todas se llega por su dirección, que es también lo que prueba que se puede volver a
 * ellas desde un marcador. A las que no tienen, pulsando lo que pulsaría una persona.
 */
const ir = (ruta) => async (p) => {
  await p.evaluate((r) => { location.hash = `#/${r}`; }, ruta);
  await p.waitForTimeout(500);
};

/** Pulsa un número que se tira, para que la bandeja no salga vacía. */
const tirar = async (p, nombre) => {
  await p.locator('main').getByRole('button', { name: nombre }).first().click();
  await p.waitForTimeout(350);
};

export const pantallas = {
  personajes: ir('personajes'),
  ficha: async (p) => {
    await ir('personajes/meir')(p);
    await tirar(p, /^Tirar Ataque con/);
  },
  'ficha-mago': ir('personajes/nerea'),
  'combate-personaje': ir('personajes/meir/combate'),
  'editar-identidad': ir('personajes/meir/editar/identidad'),
  'editar-caracteristicas': ir('personajes/meir/editar/caracteristicas'),
  'editar-habilidades': ir('personajes/meir/editar/habilidades'),
  'editar-ventajas': ir('personajes/meir/editar/ventajas'),
  'editar-poderes': ir('personajes/nerea/editar/poderes'),
  'editar-ki': ir('personajes/ryo/editar/ki'),
  'editar-equipo': ir('personajes/meir/editar/equipo'),
  campana: ir('campanas'),
  combate: ir('campanas/combate'),
  diario: ir('campanas/diario'),
  reglas: ir('campanas/reglas'),
  propio: ir('campanas/propio'),
  'ajustes-campana': ir('campanas/ajustes'),
  campanas: ir('campanas/todas'),
  'campana-nueva': ir('campanas/nueva'),
  bestiario: ir('bestiario'),
  galeria: ir('galeria'),
  arcana: ir('arcana'),
  encarnaciones: async (p) => {
    await ir('arcana/encarnaciones')(p);
    await p.locator('#elige-encarnacion').selectOption({ index: 1 });
    await p.waitForTimeout(200);
  },
  teoremas: ir('arcana/teoremas'),
  nodos: ir('arcana/nodos'),
  cuenta: ir('ajustes'),
  aspecto: ir('ajustes/aspecto'),
  copia: ir('ajustes/copia'),
};
