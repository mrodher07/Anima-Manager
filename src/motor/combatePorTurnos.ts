/**
 * El orden de un combate: quién entra, qué saca de iniciativa y a quién le toca.
 *
 * En Anima la iniciativa **se vuelve a tirar en cada asalto** («no es algo fijo, sino que
 * varía en cada asalto gracias al azar», Core Exxet, cap. 9). Así que un asalto tiene dos
 * partes: primero todos tiran, y después cada uno actúa en su orden. La mesa que prefiera
 * tirar una vez y mantener el orden puede quitar la regla, y entonces se salta la primera.
 *
 * Aquí no se decide nada de lo que pasa en el combate. Quién ataca a quién, si alguien
 * retrasa su turno o si una criatura entra a mitad de asalto lo lleva la mesa; esto sólo
 * sostiene el orden para que nadie tenga que apuntarlo en un papel.
 */

import type { Mapa } from './mapaBatalla';

/** De dónde sale un participante: de una ficha de jugador o del bestiario. */
export type TipoParticipante = 'personaje' | 'enemigo';

export interface Participante {
  /** Único dentro del combate. Un enemigo repetido entra tres veces con tres ids. */
  id: string;
  tipo: TipoParticipante;
  /** Id de la ficha o del enemigo del que salió. */
  refId: string;
  nombre: string;
  /**
   * El retrato con el que sale en el mapa, copiado al entrar en el combate.
   *
   * Se guarda aquí, y no se mira en la ficha, **a propósito**: quien pinta el mapa en la
   * pantalla de un jugador no tiene las fichas de los demás en su aparato, así que sin esto
   * sólo podría dibujar la suya con cara y las otras con dos letras. La pantalla del máster
   * lo mantiene al día mientras tenga la ficha delante; si la ficha ya no está —un enemigo
   * borrado del bestiario— se queda con el que se apuntó, que es el que se vio en la mesa.
   */
  retratoId?: string | null;
  /** Turno de partida, antes de tirar. */
  turnoBase: number;
  /** Lo que salió en el d100. Sin valor mientras no haya tirado. */
  tirada?: number;
  /** Turno base + tirada. Se puede escribir a mano: la mesa manda sobre el dado. */
  iniciativa?: number;
  /**
   * Fuera del combate sin salir de la lista: alguien que cae, que huye o que todavía no
   * ha llegado. Se conserva porque el registro de lo que pasó importa más que la lista
   * de quien queda en pie.
   */
  activo: boolean;
  /**
   * Dónde está en el mapa, en casillas. Sin valor mientras no se le haya colocado.
   *
   * En casillas y no en píxeles: así el mapa se ve igual en un monitor grande y en un
   * móvil, y cambiar el tamaño de la ventana no descoloca a nadie.
   */
  x?: number;
  y?: number;
  /**
   * De cuándo es el último movimiento suyo que se recogió del registro. Sin esto, cada vez que
   * se miraba el registro se volvía a poner la ficha donde la dejó el jugador, y si el máster
   * la había movido después —un empujón, una huida— se la llevaba de vuelta.
   */
  movidoEn?: string;
}

export type EstadoCombate = 'preparando' | 'enCurso' | 'terminado';

export interface Combate {
  id: string;
  campanaId: string | null;
  actualizadoEn: string;
  nombre: string;
  estado: EstadoCombate;
  /** Asalto en el que va. Empieza en 1 cuando arranca. */
  asalto: number;
  /**
   * En qué parte del asalto se está: `tirando` mientras salen las iniciativas, `actuando`
   * cuando ya corre el orden. Sin valor es que se actúa: así eran los combates de antes.
   */
  fase?: 'tirando' | 'actuando';
  /**
   * A quién le toca, por su id.
   *
   * Guardaba la **posición** dentro del orden, y eso se rompe en cuanto alguien cae: si el
   * que cae iba antes del que está actuando, la lista se acorta por delante, la posición
   * pasa a señalar al siguiente y a alguien le roban su turno en mitad de la pelea. Con el
   * id no hay ambigüedad, que es la información que de verdad se quiere guardar.
   */
  turnoDe: string | null;
  participantes: Participante[];
  /** El campo de batalla, si la mesa lo usa. Sin él el combate funciona igual. */
  mapa?: Mapa;
  empezadoEn?: string;
  terminadoEn?: string;
}

/**
 * Adapta un combate guardado con el modelo viejo, que apuntaba la **posición** de quien
 * actuaba en vez de su id. Se traduce una vez al leerlo y no se pierde el combate.
 */
export function migrarCombate(c: Combate & { turno?: number }): Combate {
  if (c.turnoDe !== undefined) return c;
  const { turno, ...resto } = c;
  const lista = orden(resto.participantes ?? []).filter((p) => p.activo);
  return { ...resto, turnoDe: lista[turno ?? 0]?.id ?? null };
}

export function combateVacio(id: string, campanaId: string | null, nombre = 'Combate'): Combate {
  return {
    id,
    campanaId,
    actualizadoEn: new Date().toISOString(),
    nombre,
    estado: 'preparando',
    asalto: 0,
    turnoDe: null,
    participantes: [],
  };
}

/**
 * El orden de actuación: de más iniciativa a menos.
 *
 * Los empates se rompen por el turno de partida, que es lo que dice el manual —quien tiene
 * mejores reflejos actúa antes—, y si también empatan, por nombre, para que el orden sea
 * el mismo cada vez que se pinta la lista en vez de bailar entre repintados.
 *
 * Quien no ha tirado todavía va al final: no es que tenga cero, es que no tiene número.
 */
export function orden(participantes: Participante[]): Participante[] {
  return [...participantes].sort((a, b) => {
    const ia = a.iniciativa;
    const ib = b.iniciativa;
    if (ia === undefined && ib === undefined) return a.nombre.localeCompare(b.nombre);
    if (ia === undefined) return 1;
    if (ib === undefined) return -1;
    if (ib !== ia) return ib - ia;
    if (b.turnoBase !== a.turnoBase) return b.turnoBase - a.turnoBase;
    return a.nombre.localeCompare(b.nombre);
  });
}

/** Los que siguen en pie, en orden. Es sobre esta lista sobre la que avanza el turno. */
export function enJuego(combate: Combate): Participante[] {
  return orden(combate.participantes).filter((p) => p.activo);
}

/**
 * A quién le toca ahora mismo, o `undefined` si no hay combate en curso.
 *
 * Si a quien le tocaba ha caído —pasa: alguien muere en su propio turno— le toca al
 * siguiente que siga en pie, no a nadie.
 */
export function actuando(combate: Combate): Participante | undefined {
  if (combate.estado !== 'enCurso' || combate.fase === 'tirando') return undefined;
  const lista = enJuego(combate);
  if (lista.length === 0) return undefined;
  return lista.find((p) => p.id === combate.turnoDe) ?? lista[0];
}

/** Si es el momento de tirar iniciativa: antes de empezar y al abrir cada asalto. */
export function tirandoIniciativa(combate: Combate): boolean {
  return combate.estado === 'preparando' || (combate.estado === 'enCurso' && combate.fase === 'tirando');
}

/** El asalto para el que valen las iniciativas que se tiren ahora. */
export function asaltoDeIniciativa(combate: Combate): number {
  return combate.estado === 'preparando' ? 1 : combate.asalto;
}

/**
 * Echa a andar el asalto: el turno pasa al primero del orden.
 *
 * Vale para el primero, que es el que arranca el combate, y para los que se abren después
 * con las iniciativas nuevas.
 *
 * No se comprueba que todo el mundo haya tirado. Es normal empezar con una criatura cuya
 * iniciativa lleva escrita el máster y que aparecerá dentro de dos asaltos, y negarse a
 * empezar por eso sería la aplicación decidiendo por la mesa.
 */
export function empezar(combate: Combate): Combate {
  return {
    ...combate,
    estado: 'enCurso',
    fase: 'actuando',
    asalto: Math.max(1, combate.asalto),
    turnoDe: enJuego(combate)[0]?.id ?? null,
    empezadoEn: combate.empezadoEn ?? new Date().toISOString(),
    actualizadoEn: new Date().toISOString(),
  };
}

/** Si quien actúa ahora es el último: el siguiente paso cierra el asalto. */
export function esElUltimo(combate: Combate): boolean {
  const lista = enJuego(combate);
  const actual = actuando(combate);
  return Boolean(actual) && lista[lista.length - 1]?.id === actual?.id;
}

/**
 * Pasa al siguiente. Cuando se acaba la vuelta empieza el asalto siguiente.
 *
 * `volverATirar` es lo que diga la regla de la mesa para el asalto que se abre. Si toca, las
 * iniciativas se borran y el asalto se queda esperando a que todos tiren; si no, el orden
 * se mantiene y le toca otra vez al primero.
 */
export function siguiente(
  combate: Combate,
  volverATirar: (asalto: number) => boolean = () => true,
): Combate {
  if (combate.estado !== 'enCurso' || combate.fase === 'tirando') return combate;
  const lista = enJuego(combate);
  if (lista.length === 0) return combate;
  // Quién va después **del que actúa de verdad**, que no siempre es `turnoDe`: si a quien
  // le tocaba ha caído en su propio turno, `actuando` ya señala al siguiente en pie.
  // Partir de `turnoDe` a pelo dejaba el botón sin hacer nada en ese caso.
  const actual = actuando(combate);
  const donde = actual ? lista.findIndex((p) => p.id === actual.id) : -1;
  const ahora = new Date().toISOString();
  if (donde + 1 < lista.length) {
    return { ...combate, turnoDe: lista[donde + 1].id, actualizadoEn: ahora };
  }
  const asalto = combate.asalto + 1;
  if (!volverATirar(asalto)) {
    return { ...combate, asalto, turnoDe: lista[0].id, actualizadoEn: ahora };
  }
  return {
    ...combate,
    asalto,
    fase: 'tirando',
    turnoDe: null,
    participantes: combate.participantes.map((p) => {
      const { tirada: _t, iniciativa: _i, ...resto } = p;
      return resto;
    }),
    actualizadoEn: ahora,
  };
}

/**
 * Si en ese asalto se vuelve a tirar, con la regla de la mesa: cada cuántos asaltos. Con la
 * regla desactivada (0) no se vuelve a tirar nunca.
 */
export function tocaTirar(cadaCuantos: number, asalto: number): boolean {
  const cada = Math.floor(cadaCuantos);
  return cada > 0 && (asalto - 1) % cada === 0;
}

/**
 * A quién coge por sorpresa cada uno: a los que saca tanta iniciativa como diga la regla.
 * Contra él se defienden con −90. Quien no ha tirado no sorprende ni es sorprendido.
 */
export function aQuienSorprende(
  p: Participante,
  todos: Participante[],
  margen: number,
): Participante[] {
  if (p.iniciativa === undefined || !(margen > 0)) return [];
  const suya = p.iniciativa;
  return todos.filter(
    (o) => o.id !== p.id && o.activo && o.iniciativa !== undefined && suya - o.iniciativa >= margen,
  );
}

export function terminar(combate: Combate): Combate {
  return {
    ...combate,
    estado: 'terminado',
    terminadoEn: new Date().toISOString(),
    actualizadoEn: new Date().toISOString(),
  };
}

/** Lo mínimo de una tirada que hace falta aquí, para no arrastrar el almacén al motor. */
export interface TiradaDeIniciativa {
  personajeId: string | null;
  combateId?: string;
  iniciativa?: number;
  /** Para qué asalto es. Sin valor, para el primero: así eran las de antes. */
  asalto?: number;
  actualizadoEn: string;
}

/**
 * La iniciativa que cada jugador ha tirado desde su pantalla para este combate.
 *
 * Se queda con la **última** de cada uno: si alguien repite porque se equivocó de botón o
 * porque en la mesa se decide volver a tirar, manda la de después. Y sólo mira las de este
 * combate y de este asalto: en el registro conviven las de la pelea de hoy con las de la
 * semana pasada, y la del asalto anterior no vale para el que empieza.
 */
export function ultimaIniciativaPorPersonaje(
  tiradas: TiradaDeIniciativa[],
  combateId: string,
  asalto = 1,
): Map<string, number> {
  const fuera = new Map<string, number>();
  for (const t of [...tiradas].sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn))) {
    if (t.combateId !== combateId || t.iniciativa === undefined || !t.personajeId) continue;
    if ((t.asalto ?? 1) !== asalto) continue;
    if (!fuera.has(t.personajeId)) fuera.set(t.personajeId, t.iniciativa);
  }
  return fuera;
}

/** Lo que un jugador apunta en el registro durante un combate. */
export interface TiradaDeCombate extends TiradaDeIniciativa {
  /** A qué casilla se ha movido. */
  movimiento?: { x: number; y: number };
}

/**
 * Pasa al combate lo que los jugadores han hecho desde su pantalla: su iniciativa y a dónde
 * han movido su ficha.
 *
 * Llega por el registro de la partida, que es donde cada uno puede escribir lo suyo; el combate
 * es del máster y ahí no pueden.
 *
 * - La iniciativa sólo **rellena huecos**. Si ya hay un número, lo tiró o lo escribió el
 *   máster, y cambiárselo sería reordenarle la mesa sin que nadie lo haya pedido.
 * - El movimiento sí manda sobre lo que hubiera, porque es el jugador diciendo dónde está,
 *   pero cada uno se recoge una vez.
 *
 * Devuelve **el mismo combate** si no hay nada nuevo, para no guardarlo cada pocos segundos.
 */
export function recogerDelRegistro(combate: Combate, tiradas: TiradaDeCombate[]): Combate {
  const iniciativas = ultimaIniciativaPorPersonaje(tiradas, combate.id, asaltoDeIniciativa(combate));
  const movimientos = new Map<string, TiradaDeCombate>();
  for (const t of tiradas) {
    if (t.combateId !== combate.id || !t.movimiento || !t.personajeId) continue;
    const otro = movimientos.get(t.personajeId);
    if (!otro || t.actualizadoEn > otro.actualizadoEn) movimientos.set(t.personajeId, t);
  }

  let cambia = false;
  const participantes = combate.participantes.map((p) => {
    if (p.tipo !== 'personaje') return p;
    const nuevo = { ...p };
    const iniciativa = iniciativas.get(p.refId);
    if (p.iniciativa === undefined && iniciativa !== undefined) nuevo.iniciativa = iniciativa;
    const mov = movimientos.get(p.refId);
    if (mov?.movimiento && mov.actualizadoEn > (p.movidoEn ?? '')) {
      Object.assign(nuevo, { x: mov.movimiento.x, y: mov.movimiento.y, movidoEn: mov.actualizadoEn });
    }
    if (nuevo.iniciativa === p.iniciativa && nuevo.movidoEn === p.movidoEn) return p;
    cambia = true;
    return nuevo;
  });
  return cambia ? { ...combate, participantes, actualizadoEn: new Date().toISOString() } : combate;
}

/**
 * Pone al día el retrato de cada uno, por `tipo:refId`. A quien ya no esté en la lista —un
 * enemigo borrado del bestiario— se le deja el que tenía. El mismo combate si no cambia nada.
 */
export function conRetratos(combate: Combate, retratos: Map<string, string | null>): Combate {
  let cambia = false;
  const participantes = combate.participantes.map((p) => {
    const suyo = retratos.get(`${p.tipo}:${p.refId}`);
    if (suyo === undefined || suyo === (p.retratoId ?? null)) return p;
    cambia = true;
    return { ...p, retratoId: suyo };
  });
  return cambia ? { ...combate, participantes, actualizadoEn: new Date().toISOString() } : combate;
}

/**
 * Cómo se llaman los que entran: «Bandido» si es el único, y «Bandido 1», «Bandido 2» si
 * vienen varios. Nunca repite el número de uno que ya esté, aunque otro se haya ido.
 */
export function nombresNuevos(base: string, cuantos: number, yaHay: string[]): string[] {
  const usados = yaHay.flatMap((n) => {
    if (n === base) return [1];
    const numero = n.startsWith(`${base} `) ? Number(n.slice(base.length + 1)) : NaN;
    return Number.isInteger(numero) ? [numero] : [];
  });
  const ultimo = Math.max(0, ...usados);
  if (ultimo === 0 && cuantos === 1) return [base];
  return Array.from({ length: cuantos }, (_, i) => `${base} ${ultimo + i + 1}`);
}

/** Cambia un participante sin tocar los demás. */
export function conParticipante(
  combate: Combate,
  id: string,
  cambios: Partial<Participante>,
): Combate {
  return {
    ...combate,
    participantes: combate.participantes.map((p) => (p.id === id ? { ...p, ...cambios } : p)),
    actualizadoEn: new Date().toISOString(),
  };
}

/** Apunta lo que ha salido en el dado: la iniciativa es el turno base más la tirada. */
export function conTirada(combate: Combate, id: string, tirada: number): Combate {
  const p = combate.participantes.find((x) => x.id === id);
  if (!p) return combate;
  return conParticipante(combate, id, { tirada, iniciativa: p.turnoBase + tirada });
}
