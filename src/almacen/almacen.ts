/**
 * Persistencia local sobre IndexedDB.
 *
 * La interfaz es asíncrona desde el principio, aunque hoy todo sea local: cuando llegue la
 * sincronización en la nube sólo habrá que cambiar la implementación, no quien la usa.
 * Cada registro lleva `id`, `propietario` y `actualizadoEn` para que esa migración no
 * obligue a rehacer las fichas guardadas.
 */

import { migrarPersonaje, type Personaje } from '../motor/personaje';
import type { AjustesMesa } from '../motor/reglamento';
import type { SistemaCombate } from '../motor/combateAlternativo';
import { guardarImagenCruda, obtenerImagen, type Imagen, type ImagenInfo } from './imagenes';
import {
  listarLapidas,
  ponerLapida,
  quitarLapida,
  transaccion,
  type Coleccion,
  type Lapida,
  type Tienda,
} from './bd';
import type { TipoDano } from '../motor/combate';
import { migrarCombate, type Combate } from '../motor/combatePorTurnos';
import { avisarCambio } from './cambios';
export type { Combate, Participante } from '../motor/combatePorTurnos';
import { PERSONALIZADOS_VACIOS, type Personalizados } from '../datos/paquetes';

export interface NotaSesion {
  id: string;
  fecha: string;
  titulo: string;
  texto: string;
}

/**
 * Ficha reducida de enemigo o PNJ. No es un personaje completo: al máster le basta con
 * lo que necesita para resolver un combate, y el resto lo lleva en la cabeza o en notas.
 */
export interface Enemigo {
  id: string;
  campanaId: string | null;
  actualizadoEn: string;
  nombre: string;
  descripcion?: string;
  imagenId?: string | null;
  /** Nivel o categoría de amenaza, sólo informativo. */
  tipo?: string;
  puntosVida: number;
  /** Los PV que le quedan cuando se le ataca suelto, fuera de un combate. */
  pvActuales?: number;
  /**
   * Los PV que le quedan a cada uno de los que hay en un combate, por su id en él. Tres bandidos
   * son una sola fila del bestiario, y sin esto herir a uno los hería a los tres.
   *
   * Van aquí y no en el combate a propósito: el combate lo lee toda la mesa, y esto es sólo del
   * máster. Lo que no se manda no se puede espiar.
   */
  pvEnCombate?: Record<string, number>;
  turno: number;
  ataque: number;
  defensa: number;
  tipoDefensa: 'Parada' | 'Esquiva';
  dano: number;
  tipoDano: TipoDano;
  /** Tipo de Armadura contra cada tipo de daño. */
  TA: Record<TipoDano, number>;
  notas?: string;
}

export function enemigoVacio(id: string, campanaId: string | null): Enemigo {
  return {
    id,
    campanaId,
    actualizadoEn: new Date().toISOString(),
    nombre: '',
    // Sin inventar nada: los valores arrancan a 0 y los pone el máster.
    puntosVida: 0,
    turno: 0,
    ataque: 0,
    defensa: 0,
    tipoDefensa: 'Parada',
    dano: 0,
    tipoDano: 'FIL',
    TA: { FIL: 0, CON: 0, PEN: 0, CAL: 0, ELE: 0, FRI: 0, ENE: 0 },
  };
}

/**
 * Una tirada del registro de partida.
 *
 * Hasta ahora el registro vivía en un `useState` y desaparecía al recargar o al cambiar de
 * pestaña: en mitad de una sesión, media hora de tiradas se iba porque alguien tocó el
 * botón de atrás. Guardarlas cuesta poco y tiene dos ventajas más: la partida se puede
 * repasar después, y con nube el máster ve lo que han sacado sus jugadores sin que se lo
 * canten.
 *
 * `actualizadoEn` hace también de fecha de la tirada. No es un atajo perezoso: una tirada
 * no se edita nunca, así que las dos fechas serían siempre la misma, y la sincronización
 * necesita ese campo con ese nombre.
 */
export interface Tirada {
  id: string;
  campanaId: string | null;
  personajeId: string | null;
  /** Quién tiró, en texto, para poder leer el registro sin ir a buscar la ficha. */
  autor: string;
  actualizadoEn: string;
  texto: string;
  detalle: string;
  critico?: boolean;
  /*
   * Una tirada de iniciativa hecha desde la pantalla de un jugador lleva además a qué
   * combate pertenece y cuánto ha salido.
   *
   * Va aquí y no en el combate porque **un jugador no puede escribir el combate del
   * máster**: las políticas sólo dejan escribirlo a quien lo creó, y aflojar eso para que
   * cada uno toque el documento compartido traería pisotones —el máster avanzando el turno
   * mientras otro escribe su número— además de dejar que cualquiera reordenase la
   * iniciativa de los demás. En el registro cada uno escribe lo suyo, que es lo que las
   * políticas ya permiten, y el máster lo recoge de ahí. Y de paso queda apuntado, que es
   * donde una tirada tiene que estar de todas formas.
   */
  combateId?: string;
  iniciativa?: number;
  /** Para qué asalto es la iniciativa: en Anima se vuelve a tirar en cada uno. */
  asalto?: number;
  /** A qué casilla se ha movido, cuando un jugador mueve su ficha en el mapa. */
  movimiento?: { x: number; y: number };
}

/**
 * Cuántas tiradas se guardan por campaña. Una sesión larga son unas decenas; doscientas
 * cubren varias sesiones y evitan que el registro crezca sin fin en un dispositivo que
 * nadie limpia nunca.
 */
export const TIRADAS_GUARDADAS = 200;

export interface Campana {
  id: string;
  propietario: string | null;
  actualizadoEn: string;
  nombre: string;
  descripcion?: string;
  /** Paquetes de contenido activos en esta campaña. */
  paquetes: string[];
  /**
   * Sistema de combate de la mesa. El **dramático** sólo estira la duración de cada asalto
   * para que un duelo entre leyendas se sienta épico; no cambia ninguna otra regla. Se
   * decide por campaña porque el manual pide que todos lo sepan desde el principio.
   * (*Los que Caminaron con Nosotros*, cap. 4.)
   */
  sistemaCombate?: SistemaCombate;
  /**
   * Qué herramientas usa esta mesa.
   *
   * Nada de esto es una regla de Ánima: son ayudas. Hay mesas que llevan la iniciativa en
   * una servilleta y no quieren una pantalla más, y hay muchas que juegan sin cuadrícula
   * —el manual no la usa— y para las que un tablero de casillas sobra. Sin valor puesto se
   * dan por activas, que es lo que había antes de existir este ajuste: apagarle a alguien
   * algo que ya estaba usando sería peor que ofrecerlo de más.
   */
  herramientas?: {
    /** El seguimiento de turnos y el orden de iniciativa. */
    combate?: boolean;
    /** El campo de batalla con cuadrícula. Necesita el combate para tener sentido. */
    mapa?: boolean;
  };
  /** Reglas caseras de la mesa. */
  ajustes: AjustesMesa;
  /** Diario de la campaña: lo que pasó en cada sesión. Lo escribe la mesa. */
  notasSesion: NotaSesion[];
  /** Razas, armas, armaduras y ventajas propias de esta mesa. */
  personalizados?: Personalizados;
}

/**
 * Si una mesa usa el seguimiento de combate. Sin decir nada, sí.
 *
 * Va en una función y no leyendo el campo a pelo porque «sin poner» y «puesto a sí» tienen
 * que significar lo mismo en los cinco sitios donde se pregunta, y con `?? true` repetido
 * es cuestión de tiempo que uno se escriba al revés.
 */
export function usaCombate(campana: Campana | null | undefined): boolean {
  return campana?.herramientas?.combate !== false;
}

/** Si usa además el campo de batalla. Sin el combate no hay mapa que enseñar. */
export function usaMapa(campana: Campana | null | undefined): boolean {
  return usaCombate(campana) && campana?.herramientas?.mapa !== false;
}

function marcar<T extends { actualizadoEn: string }>(registro: T): T {
  return { ...registro, actualizadoEn: new Date().toISOString() };
}

export const almacen = {
  async listarPersonajes(): Promise<Personaje[]> {
    const todos = await transaccion<Personaje[]>('personajes', 'readonly', (s) => s.getAll());
    return todos.map(migrarPersonaje).sort((a, b) => a.nombre.localeCompare(b.nombre));
  },

  async obtenerPersonaje(id: string): Promise<Personaje | undefined> {
    const p = await transaccion<Personaje | undefined>('personajes', 'readonly', (s) => s.get(id));
    return p ? migrarPersonaje(p) : undefined;
  },

  async guardarPersonaje(p: Personaje): Promise<void> {
    const marcado = marcar(p);
    await transaccion('personajes', 'readwrite', (s) => s.put(marcado));
    await quitarLapida('personajes', p.id);
    avisarCambio({ tipo: 'guardado', tienda: 'personajes', registro: marcado });
  },

  async borrarPersonaje(id: string): Promise<void> {
    await transaccion('personajes', 'readwrite', (s) => s.delete(id));
    await ponerLapida('personajes', id);
    avisarCambio({ tipo: 'otro', tienda: 'personajes' });
  },

  async listarCampanas(): Promise<Campana[]> {
    const todas = await transaccion<Campana[]>('campanas', 'readonly', (s) => s.getAll());
    return todas
      .map((c) => ({ ...c, personalizados: { ...PERSONALIZADOS_VACIOS, ...c.personalizados } }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  },

  async guardarCampana(c: Campana): Promise<void> {
    const marcado = marcar(c);
    await transaccion('campanas', 'readwrite', (s) => s.put(marcado));
    await quitarLapida('campanas', c.id);
    avisarCambio({ tipo: 'guardado', tienda: 'campanas', registro: marcado });
  },

  async borrarCampana(id: string): Promise<void> {
    await transaccion('campanas', 'readwrite', (s) => s.delete(id));
    await ponerLapida('campanas', id);
    avisarCambio({ tipo: 'otro', tienda: 'campanas' });
  },

  async listarEnemigos(campanaId: string | null): Promise<Enemigo[]> {
    const todos = await transaccion<Enemigo[]>('enemigos', 'readonly', (s) => s.getAll());
    return todos
      .filter((e) => campanaId === null || e.campanaId === campanaId || e.campanaId === null)
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  },

  async guardarEnemigo(e: Enemigo): Promise<void> {
    const marcado = marcar(e);
    await transaccion('enemigos', 'readwrite', (s) => s.put(marcado));
    await quitarLapida('enemigos', e.id);
    avisarCambio({ tipo: 'guardado', tienda: 'enemigos', registro: marcado });
  },

  async borrarEnemigo(id: string): Promise<void> {
    await transaccion('enemigos', 'readwrite', (s) => s.delete(id));
    await ponerLapida('enemigos', id);
    avisarCambio({ tipo: 'otro', tienda: 'enemigos' });
  },

  /** Las tiradas de una campaña, de la más reciente a la más antigua. */
  async listarTiradas(campanaId: string | null): Promise<Tirada[]> {
    const todas = await transaccion<Tirada[]>('tiradas', 'readonly', (s) => s.getAll());
    return todas
      .filter((t) => campanaId === null || t.campanaId === campanaId)
      .sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn));
  },

  /**
   * Apunta una tirada y poda las viejas de esa campaña.
   *
   * La poda deja lápida, igual que un borrado a mano: si no, las tiradas podadas aquí
   * volverían del servidor en la siguiente sincronización y el registro no adelgazaría
   * nunca.
   */
  async guardarTirada(t: Tirada): Promise<void> {
    await transaccion('tiradas', 'readwrite', (s) => s.put(t));
    await quitarLapida('tiradas', t.id);

    avisarCambio({ tipo: 'guardado', tienda: 'tiradas', registro: t });

    const suyas = await this.listarTiradas(t.campanaId);
    for (const vieja of suyas.slice(TIRADAS_GUARDADAS)) {
      await transaccion('tiradas', 'readwrite', (s) => s.delete(vieja.id));
      await ponerLapida('tiradas', vieja.id);
    }
  },

  async borrarTirada(id: string): Promise<void> {
    await transaccion('tiradas', 'readwrite', (s) => s.delete(id));
    await ponerLapida('tiradas', id);
    avisarCambio({ tipo: 'otro', tienda: 'tiradas' });
  },

  /**
   * Los combates de una campaña, del más reciente al más viejo.
   *
   * No se podan como las tiradas: un combate es el registro de lo que pasó una noche y
   * son pocos, mientras que las tiradas son cientos. Los borra quien quiera borrarlos.
   */
  async listarCombates(campanaId: string | null): Promise<Combate[]> {
    const todos = await transaccion<Combate[]>('combates', 'readonly', (s) => s.getAll());
    return todos
      .map(migrarCombate)
      .filter((c) => campanaId === null || c.campanaId === campanaId)
      .sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn));
  },

  async guardarCombate(c: Combate): Promise<void> {
    const marcado = marcar(c);
    await transaccion('combates', 'readwrite', (s) => s.put(marcado));
    await quitarLapida('combates', c.id);
    avisarCambio({ tipo: 'guardado', tienda: 'combates', registro: marcado });
  },

  async borrarCombate(id: string): Promise<void> {
    await transaccion('combates', 'readwrite', (s) => s.delete(id));
    await ponerLapida('combates', id);
    avisarCambio({ tipo: 'otro', tienda: 'combates' });
  },

  /** Vaciar el registro de una campaña. Lo pide el máster cuando acaba una sesión. */
  async vaciarTiradas(campanaId: string | null): Promise<number> {
    const suyas = await this.listarTiradas(campanaId);
    for (const t of suyas) await this.borrarTirada(t.id);
    return suyas.length;
  },

  // ── Lo que usa la sincronización ──────────────────────────────────────────
  //
  // Estos métodos existen porque la nube necesita algo que las pantallas no: escribir un
  // registro **sin tocarle la fecha**. `guardarPersonaje` y compañía llaman a `marcar()`,
  // que pone `actualizadoEn` a ahora mismo — es lo correcto cuando quien edita es una
  // persona, y es exactamente lo que no se puede hacer con algo que baja del servidor: le
  // pondría una fecha más nueva que la del servidor y la siguiente sincronización lo
  // volvería a subir, en bucle, para siempre.

  /** Escribe un registro tal cual viene, respetando su `actualizadoEn`. */
  async guardarCrudo(tienda: Tienda, registro: { id: string } & Record<string, unknown>): Promise<void> {
    await transaccion(tienda, 'readwrite', (s) => s.put(registro));
    await quitarLapida(tienda, registro.id);
  },

  /** Borra sin dejar lápida: el borrado ya venía de fuera, no hay que devolvérselo. */
  async borrarCrudo(tienda: Tienda, id: string): Promise<void> {
    await transaccion(tienda, 'readwrite', (s) => s.delete(id));
  },

  /** Todo lo que se ha borrado aquí, para poder comunicárselo a la nube. */
  async listarLapidas(coleccion?: Coleccion): Promise<Lapida[]> {
    return listarLapidas(coleccion);
  },

  /** Una lápida ya comunicada deja de hacer falta. */
  async olvidarLapida(coleccion: Coleccion, registroId: string): Promise<void> {
    await quitarLapida(coleccion, registroId);
  },
};

export type { Coleccion, Lapida, Tienda };

// ─────────────────── Exportar / importar (compartir sin nube) ───────────────────

/** Imagen dentro de una exportación: el Blob va como data URI para que quepa en el JSON. */
export interface ImagenExportada extends Omit<ImagenInfo, never> {
  dataUri: string;
}

export interface Exportacion {
  formato: 'anima-manager';
  version: 1;
  exportadoEn: string;
  personajes: Personaje[];
  campanas: Campana[];
  enemigos?: Enemigo[];
  /**
   * Los combates, con su orden de iniciativa y su campo de batalla dentro.
   *
   * Opcional: al compartir una ficha suelta no van, y los archivos de antes no los traen.
   */
  combates?: Combate[];
  /**
   * Las imágenes que hace falta llevarse: los retratos de las fichas, las de los enemigos
   * y las que use el campo de batalla —el mapa de fondo y lo que haya en el suelo—. Sin
   * esto, al compartir llegaría un mapa en gris y unas fichas sin cara.
   */
  imagenes?: ImagenExportada[];
}

function aDataUri(blob: Blob): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result));
    lector.onerror = () => rechazar(lector.error);
    lector.readAsDataURL(blob);
  });
}

async function deDataUri(uri: string): Promise<Blob> {
  return (await fetch(uri)).blob();
}

/** Recoge unas imágenes por su id, sin repetir, para incluirlas en la exportación. */
async function recogerImagenes(
  ids: (string | null | undefined)[],
): Promise<ImagenExportada[]> {
  const salida: ImagenExportada[] = [];
  for (const id of new Set(ids.filter(Boolean) as string[])) {
    const img = await obtenerImagen(id);
    if (!img) continue;
    const { datos, ...info } = img;
    salida.push({ ...info, dataUri: await aDataUri(datos) });
  }
  return salida;
}

/** Las imágenes de las cosas del mapa que la mesa se ha hecho en Contenido propio. */
function imagenesDeCampanas(campanas: Campana[]): (string | null | undefined)[] {
  return campanas.flatMap((c) => (c.personalizados?.cosasMapa ?? []).map((x) => x.imagenId));
}

/** Todo lo que dibuja un combate: el mapa, lo que hay en el suelo y las caras. */
function imagenesDe(combates: Combate[]): (string | null | undefined)[] {
  return combates.flatMap((c) => [
    c.mapa?.imagenId,
    ...(c.mapa?.elementos ?? []).map((e) => e.imagenId),
    ...c.participantes.map((p) => p.retratoId),
  ]);
}

export async function exportarTodo(): Promise<Exportacion> {
  const [personajes, campanas, enemigos, combates] = await Promise.all([
    almacen.listarPersonajes(),
    almacen.listarCampanas(),
    almacen.listarEnemigos(null),
    almacen.listarCombates(null),
  ]);
  return {
    formato: 'anima-manager',
    version: 1,
    exportadoEn: new Date().toISOString(),
    personajes,
    campanas,
    enemigos,
    combates,
    imagenes: await recogerImagenes([
      ...personajes.map((p) => p.retratoId),
      ...enemigos.map((e) => e.imagenId),
      ...imagenesDe(combates),
      ...imagenesDeCampanas(campanas),
    ]),
  };
}

export async function exportarPersonaje(p: Personaje): Promise<Exportacion> {
  return {
    formato: 'anima-manager',
    version: 1,
    exportadoEn: new Date().toISOString(),
    personajes: [p],
    campanas: [],
    imagenes: await recogerImagenes([p.retratoId]),
  };
}

/**
 * Valida y carga una exportación. No sobrescribe en silencio: devuelve qué entraría en
 * conflicto para que sea el usuario quien decida.
 */
export async function analizarImportacion(
  datos: unknown,
): Promise<{ ok: true; exportacion: Exportacion; conflictos: string[] } | { ok: false; error: string }> {
  if (typeof datos !== 'object' || datos === null) {
    return { ok: false, error: 'El archivo no contiene datos válidos.' };
  }
  const e = datos as Partial<Exportacion>;
  if (e.formato !== 'anima-manager') {
    return { ok: false, error: 'Este archivo no es una exportación de Anima Manager.' };
  }
  if (e.version !== 1) {
    return { ok: false, error: `Versión de formato no soportada: ${String(e.version)}.` };
  }
  const personajes = Array.isArray(e.personajes) ? e.personajes : [];
  const campanas = Array.isArray(e.campanas) ? e.campanas : [];
  const enemigos = Array.isArray(e.enemigos) ? e.enemigos : [];
  const combates = Array.isArray(e.combates) ? e.combates : [];

  const existentes = new Set((await almacen.listarPersonajes()).map((p) => p.id));
  const conflictos = personajes.filter((p) => existentes.has(p.id)).map((p) => p.nombre || p.id);

  return {
    ok: true,
    exportacion: { ...(e as Exportacion), personajes, campanas, enemigos, combates },
    conflictos,
  };
}

export async function importar(
  exportacion: Exportacion,
  sobrescribir: boolean,
  opciones: {
    /** Adonde va una ficha que no traiga campaña, o que traiga una que aquí no existe. */
    campanaPorDefecto?: string | null;
    /** Las campañas que ya hay en este aparato, además de las que trae el archivo. */
    campanasConocidas?: string[];
  } = {},
): Promise<number> {
  const conocidas = new Set([
    ...(opciones.campanasConocidas ?? []),
    ...exportacion.campanas.map((c) => c.id),
  ]);
  const existentes = new Set((await almacen.listarPersonajes()).map((p) => p.id));
  const importadas = new Set<string>();
  let importados = 0;

  for (const bruto of exportacion.personajes) {
    const p = migrarPersonaje(bruto);
    if (existentes.has(p.id) && !sobrescribir) continue;
    /*
     * Una ficha que llega de otro aparato puede traer una campaña que aquí no existe, o
     * ninguna. Las dos cosas la dejaban fuera de cualquier mesa y el máster no la veía; va
     * a la campaña activa, que es en la que se va a jugar.
     */
    if (!p.campanaId || !conocidas.has(p.campanaId)) p.campanaId = opciones.campanaPorDefecto ?? null;
    await almacen.guardarPersonaje(p);
    if (p.retratoId) importadas.add(p.retratoId);
    importados++;
  }
  for (const c of exportacion.campanas) {
    await almacen.guardarCampana(c);
    for (const id of imagenesDeCampanas([c])) if (id) importadas.add(id);
  }
  for (const e of exportacion.enemigos ?? []) {
    await almacen.guardarEnemigo(e);
    if (e.imagenId) importadas.add(e.imagenId);
  }
  /*
   * Los combates entran enteros y traducidos, igual que las fichas: uno guardado con el
   * modelo viejo apuntaba la **posición** del que actuaba en vez de su id, y meterlo tal
   * cual dejaría el turno señalando a quien no era.
   */
  for (const bruto of exportacion.combates ?? []) {
    const c = migrarCombate(bruto);
    await almacen.guardarCombate(c);
    for (const id of imagenesDe([c])) if (id) importadas.add(id);
  }

  // Sólo se restauran las imágenes de lo que de verdad ha entrado.
  for (const img of exportacion.imagenes ?? []) {
    if (!importadas.has(img.id)) continue;
    const { dataUri, ...info } = img;
    const completa: Imagen = { ...info, datos: await deDataUri(dataUri) };
    // Con su identificador de origen: es por el que la buscan las fichas.
    await guardarImagenCruda(completa);
  }

  return importados;
}
