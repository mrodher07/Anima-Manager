/**
 * Las tiradas de Anima.
 *
 * - **Tirada abierta**: con 90 o más se vuelve a tirar y se suma. Cada tirada encadenada
 *   pide un punto más que la anterior (91, 92, 93…), y un 100 se abre siempre.
 * - **Pifia**: con 1, 2 o 3 la acción falla sin remedio. Con maestría —una habilidad de 200
 *   o más en la ficha; los modificadores de la situación no cuentan— sólo con 1 y 2.
 * - **Nivel de pifia**: otro d100, que no se abre, con +15 si el dado fue un 1 y −15 si fue
 *   un 3 (con maestría, 0 con el 1 y −15 con el 2). Dice cuánto de mal ha salido.
 *
 * Los textos del manual en los que se apoya cada número están en `docs/REGLAS-DE-MESA.md`.
 * Los números se calculan con las reglas de la mesa (`reglamento.ts`): cualquiera puede
 * cambiarlos o quitarlos, y si nadie los toca son los del manual.
 */

import { REGLAMENTO_OFICIAL, type Reglamento } from './reglamento';

export type Aleatorio = () => number;

/** Generador por defecto. Se puede sustituir en pruebas para obtener tiradas fijas. */
export const azarReal: Aleatorio = Math.random;

export function d(caras: number, azar: Aleatorio = azarReal): number {
  return Math.floor(azar() * caras) + 1;
}

/** Habilidad a partir de la cual se es maestro y se pifia menos. */
export const MAESTRIA = 200;

/** Lo que ventajas, poderes y conjuros mueven de los rangos de la tirada. */
export interface Suerte {
  /** Puntos que cambia el rango de pifia: Buena suerte −1, Mala suerte +2. */
  pifia?: number;
  /** Puntos que baja el número con el que se abre: 5 es abrir con 85. */
  abierta?: number;
}

export interface OpcionesTirada {
  /** La habilidad de la ficha con la que se tira: con 200 o más hay maestría. */
  habilidad?: number;
  suerte?: Suerte;
  /**
   * `resistencia` ni se abre ni se pifia, y tampoco la tirada del nivel de un crítico: son
   * las excepciones que da el manual a la regla general.
   */
  clase?: 'normal' | 'resistencia';
  /** Las reglas de la mesa. Sin ellas, las del manual. */
  reglamento?: Reglamento;
}

export interface Tirada {
  /** Lo que se suma a la habilidad: los dados o, si es una pifia, lo que resta su nivel. */
  total: number;
  /** Cada dado lanzado, en orden. En una pifia, el segundo es el de su nivel. */
  dados: number[];
  abierta: boolean;
  pifia: boolean;
  /** Cómo de grave ha sido la pifia, si la hubo. */
  nivelPifia: number;
}

/** Número con el que se abre la tirada: 90 la primera, 91 la siguiente… */
export function umbralApertura(vuelta = 0, opciones: OpcionesTirada = {}): number {
  const { habilidad = 0, suerte = {}, reglamento = REGLAMENTO_OFICIAL } = opciones;
  return reglamento.aplicar(
    'tiradaAbierta',
    { vuelta, habilidad, ventaja: suerte.abierta ?? 0 },
    Number.POSITIVE_INFINITY,
  );
}

/** Hasta qué número se pifia: 3, 2 con maestría, y lo que muevan las ventajas. */
export function rangoPifia(opciones: OpcionesTirada = {}): number {
  const { habilidad = 0, suerte = {}, reglamento = REGLAMENTO_OFICIAL } = opciones;
  return reglamento.aplicar('rangoPifia', { habilidad, suerte: suerte.pifia ?? 0 }, 0);
}

/** Un d100 a secas: resistencias, nivel de un crítico, nivel de pifia. */
export function tirarSeco(azar: Aleatorio = azarReal): Tirada {
  const dado = d(100, azar);
  return { total: dado, dados: [dado], abierta: false, pifia: false, nivelPifia: 0 };
}

/**
 * Tira un d100 con las reglas de Anima.
 *
 * `habilidad` sólo sirve para saber si hay maestría; no se suma al total (eso lo hace quien
 * llama, que conoce sus propios modificadores).
 */
export function tirarD100(opciones: OpcionesTirada = {}, azar: Aleatorio = azarReal): Tirada {
  if (opciones.clase === 'resistencia') return tirarSeco(azar);
  const { habilidad = 0, reglamento = REGLAMENTO_OFICIAL } = opciones;

  const primero = d(100, azar);
  const dados = [primero];

  if (primero <= rangoPifia(opciones)) {
    const dado = d(100, azar);
    dados.push(dado);
    const nivelPifia = Math.max(
      0,
      reglamento.aplicar('nivelPifia', { dado, resultado: primero, habilidad }, dado),
    );
    return { total: -nivelPifia, dados, abierta: false, pifia: true, nivelPifia };
  }

  let ultimo = primero;
  let total = primero;
  // Un 100 se abre siempre, así que el único tope es que alguien ponga una fórmula que se
  // abra con cualquier cosa: con cien dados sobra para darse cuenta.
  while (dados.length < 100) {
    const umbral = umbralApertura(dados.length - 1, opciones);
    if (!Number.isFinite(umbral)) break; // La mesa ha quitado las tiradas abiertas.
    if (ultimo < umbral && ultimo !== 100) break;
    ultimo = d(100, azar);
    dados.push(ultimo);
    total += ultimo;
  }

  return { total, dados, abierta: dados.length > 1, pifia: false, nivelPifia: 0 };
}

/**
 * La tirada de iniciativa.
 *
 * Se abre como cualquier otra, pero la pifia es distinta: no hay nivel de pifia. Quien
 * pifia actúa el último, y a su turno se le resta lo que diga la Tabla 52 (125 con un 1, 100
 * con un 2 y 75 con un 3), que es lo que se mira para saber si alguien le sorprende. Restar
 * ese número ya lo deja el último de la lista, así que el orden sale solo.
 */
export function tirarIniciativa(opciones: OpcionesTirada = {}, azar: Aleatorio = azarReal): Tirada {
  const { reglamento = REGLAMENTO_OFICIAL } = opciones;
  let primero = 0;
  // Sólo hace falta el primer dado de una pifia, así que se mira sin gastar otro.
  const t = tirarD100(opciones, () => {
    const v = azar();
    if (primero === 0) primero = Math.floor(v * 100) + 1;
    return v;
  });
  if (!t.pifia) return t;
  const penalizador = reglamento.aplicar('pifiaIniciativa', { resultado: primero });
  return {
    total: penalizador,
    dados: [primero],
    abierta: false,
    pifia: true,
    nivelPifia: Math.abs(penalizador),
  };
}

export interface ControlCaracteristica {
  /** Lo que ha salido en el dado, de 1 a 10. */
  dado: number;
  /** Lo que cuenta: un 10 vale 13 y un 1, −2. */
  cuenta: number;
  total: number;
  dificultad: number;
  /** Por cuánto se supera (o por cuánto se falla, en negativo). */
  margen: number;
}

/** Lo que cuenta cada cara del dado de diez en un control de característica. */
export const valorDelDado = (dado: number, reglamento: Reglamento = REGLAMENTO_OFICIAL): number =>
  reglamento.aplicar('dadoCaracteristica', { dado }, dado);

/** Un control de característica: 1d10 más la característica contra una dificultad. */
export function tirarCaracteristica(
  opciones: { valor: number; modificador?: number; dificultad?: number; reglamento?: Reglamento },
  azar: Aleatorio = azarReal,
): ControlCaracteristica {
  const { valor, modificador = 0, reglamento = REGLAMENTO_OFICIAL } = opciones;
  const dado = d(10, azar);
  const cuenta = valorDelDado(dado, reglamento);
  const dificultad = opciones.dificultad ?? reglamento.aplicar('dificultadCaracteristica', {}, 10);
  const total = valor + modificador + cuenta;
  return { dado, cuenta, total, dificultad, margen: total - dificultad };
}

/** Las caras del dado con las que un control de característica sale bien, de menor a mayor. */
export function carasQueBastan(
  valor: number,
  dificultad: number,
  reglamento: Reglamento = REGLAMENTO_OFICIAL,
): number[] {
  return Array.from({ length: 10 }, (_, i) => i + 1).filter(
    (cara) => valor + valorDelDado(cara, reglamento) >= dificultad,
  );
}

/** Las dificultades de un control de habilidad, de menor a mayor. */
export const DIFICULTADES: readonly { nombre: string; valor: number }[] = [
  { nombre: 'Rutinaria', valor: 20 },
  { nombre: 'Fácil', valor: 40 },
  { nombre: 'Media', valor: 80 },
  { nombre: 'Difícil', valor: 120 },
  { nombre: 'Muy difícil', valor: 140 },
  { nombre: 'Absurda', valor: 180 },
  { nombre: 'Casi imposible', valor: 240 },
  { nombre: 'Imposible', valor: 280 },
  { nombre: 'Inhumana', valor: 320 },
  { nombre: 'Zen', valor: 440 },
];

/** La dificultad más alta que alcanza un total, o `null` si no llega ni a la rutinaria. */
export function dificultadAlcanzada(total: number): { nombre: string; valor: number } | null {
  let alcanzada: { nombre: string; valor: number } | null = null;
  for (const x of DIFICULTADES) if (total >= x.valor) alcanzada = x;
  return alcanzada;
}

/** La tirada en texto, para el registro: «95 + 91 + 30 (abierta)», «−37 (pifia con un 2)». */
export function describirTirada(t: Tirada): string {
  if (t.pifia) return `${t.total < 0 ? '−' : ''}${Math.abs(t.total)} (pifia con un ${t.dados[0]})`;
  if (t.abierta) return `${t.dados.join(' + ')} (abierta)`;
  return `${t.total}`;
}

/** La cuenta entera, que siempre da el total: «95 + 45», «95 − 37 (pifia con un 2)». */
export function sumarTirada(base: string, t: Tirada): string {
  const tirada = describirTirada(t);
  return tirada.startsWith('−') ? `${base} − ${tirada.slice(1)}` : `${base} + ${tirada}`;
}
