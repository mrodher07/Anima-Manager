import { actuando, enJuego, type Combate, type Participante } from '../../motor/combatePorTurnos';
import { clave, distancia } from '../../motor/mapaBatalla';
import { numero } from '../texto';

/** Lo que un jugador necesita saber de su turno, dicho en dos frases. */
export interface EstadoTurno {
  esMiTurno: boolean;
  /** Quién actúa. Sin valor, se está tirando iniciativa. */
  leToca?: Participante;
  /** Mi sitio en el orden, si es que estoy. */
  yo?: Participante;
  /** Aún no he tirado mi iniciativa y hace falta. */
  faltaLaMia: boolean;
  /** «Es tu turno», «Le toca a Nerea». */
  titulo: string;
  /** «Después vas tú», «Te quedan 2 por delante». */
  detalle?: string;
}

/**
 * En qué punto está el combate para quien juega con ese personaje.
 *
 * Cuántos actúan antes que uno sirve para saber si da tiempo a ir a por agua o si más vale ir
 * pensando lo que se hace.
 */
export function estadoDelTurno(combate: Combate, personajeId: string): EstadoTurno {
  const lista = enJuego(combate);
  const leToca = actuando(combate) ?? undefined;
  const soyYo = (p: Participante) => p.tipo === 'personaje' && p.refId === personajeId;
  const miSitio = lista.findIndex(soyYo);
  const yo = lista[miSitio];
  const esMiTurno = leToca ? soyYo(leToca) : false;
  const faltaLaMia = !leToca && yo !== undefined && yo.iniciativa === undefined;
  const comun = { esMiTurno, leToca, yo, faltaLaMia };

  if (esMiTurno) return { ...comun, titulo: 'Es tu turno' };
  if (leToca) {
    const donde = lista.findIndex((p) => p.id === leToca.id);
    const antes = miSitio > donde ? miSitio - donde : -1;
    return {
      ...comun,
      titulo: `Le toca a ${leToca.nombre}`,
      detalle: miSitio < 0
        ? 'No estás en este combate'
        : antes === 1 ? 'Después vas tú' : antes > 1 ? `Te quedan ${antes} por delante` : undefined,
    };
  }
  if (miSitio < 0) {
    // Antes de empezar hay algo que hacer, tirar, así que se dice eso y no «no ha empezado».
    return {
      ...comun,
      titulo: combate.estado === 'preparando' ? 'Se está montando un combate' : `Empieza el asalto ${combate.asalto}`,
      detalle: 'No estás en él',
    };
  }
  if (faltaLaMia) {
    return { ...comun, titulo: combate.asalto > 1 ? 'Vuelve a tirar tu iniciativa' : 'Tira tu iniciativa' };
  }
  return { ...comun, titulo: `Has sacado ${numero(yo?.iniciativa ?? 0)}`, detalle: 'Faltan los demás' };
}

/** «Asalto 2. Emboscada en el puente». Antes del primero, sólo el nombre. */
export const lugarDelCombate = (combate: Combate): string =>
  combate.asalto > 0 ? `Asalto ${combate.asalto}. ${combate.nombre}` : combate.nombre;

/** Cómo se dice corto lo lejos que está algo: «10 m», o en casillas si no se sabe cuánto miden. */
export function trecho(casillas: number, metrosPorCasilla?: number): string {
  if (!metrosPorCasilla || metrosPorCasilla <= 0) return `${casillas} ${casillas === 1 ? 'casilla' : 'casillas'}`;
  const metros = casillas * metrosPorCasilla;
  return `${Number.isInteger(metros) ? metros : metros.toFixed(1).replace('.', ',')} m`;
}

/**
 * Las casillas que hay de mí a otro, si los dos estamos en el mapa y se le ve. Lo que tapa la
 * niebla no se mide: decir a cuánto está sería decir que está.
 */
export function casillasHasta(
  combate: Combate,
  yo: Participante | undefined,
  otro: Participante | undefined,
): number | undefined {
  if (yo?.x === undefined || yo.y === undefined || otro?.x === undefined || otro.y === undefined) return undefined;
  if (combate.mapa?.niebla?.includes(clave(otro.x, otro.y))) return undefined;
  return distancia({ x: yo.x, y: yo.y }, { x: otro.x, y: otro.y });
}

/** El enemigo en pie que tengo más cerca, de los que se ven. Sin mapa, el primero en actuar. */
export function enemigoMasCerca(combate: Combate, yo: Participante | undefined): Participante | undefined {
  const enemigos = enJuego(combate).filter((p) => p.tipo === 'enemigo');
  const lejos = (p: Participante) => casillasHasta(combate, yo, p) ?? Number.POSITIVE_INFINITY;
  return enemigos.reduce<Participante | undefined>((mejor, p) => (!mejor || lejos(p) < lejos(mejor) ? p : mejor), undefined);
}
