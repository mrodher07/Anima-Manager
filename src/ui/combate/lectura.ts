import type { ResultadoAsalto } from '../../motor/combate';
import { numero } from '../texto';
import { cuentaDe, type AsaltoEntero, type Contendiente, type Hecho } from './asalto';

/** Un total, con su nombre y de dónde sale. */
export interface Total {
  rotulo: string;
  total: string;
  cuenta: string;
}

/** Lo que ha pasado en un ataque, contado a quien lo ha tirado. Cada estilo lo pinta a su manera. */
export interface Lectura {
  mio: Total;
  /** Sin valor, falta que el otro lo diga. */
  suyo?: Total;
  titulo: string;
  /** Las frases de después, en orden de importancia. */
  detalles: string[];
  /** `golpe`, he hecho daño; `mal`, me ha salido mal; `bien`, me he librado. */
  tono: 'golpe' | 'mal' | 'bien' | 'neutro';
  critico?: { nivel: number; texto: string };
  /** A quién se le han quitado PV y cuántos: se enseña encima de su ficha. */
  quita?: { id: string; cuantos: number };
  /** El bono con el que puedo devolver el golpe, si puedo. */
  contraataque?: number;
}

const conBono = (n: number) => (n > 0 ? ` con +${n}` : '');

const deMas = (nivel: number) =>
  nivel > 80 ? ['Una pifia de más de 80 tiene consecuencias: las decide el máster.'] : [];

function loQueQueda({ defensor, antes, puesto, r }: AsaltoEntero, soyYo: boolean): string {
  if (!puesto) return `Los PV los apunta quien lleve a ${defensor.nombre}.`;
  const queda = Math.max(0, antes - r.danoInfligido);
  return `${soyYo ? 'Te' : 'Le'} quedan ${queda} de ${defensor.pvMax}.`;
}

function critico(r: ResultadoAsalto, soyYo: boolean): Lectura['critico'] {
  const c = r.detalleCritico;
  if (!c) return undefined;
  const rf = c.totalRF !== undefined ? `${soyYo ? 'Tu' : 'Su'} Resistencia Física llega a ${c.totalRF}. ` : '';
  return { nivel: c.nivel, texto: rf + c.efecto };
}

/** Lo que hay que contarle a `yo` de lo que acaba de pasar. */
export function leer(hecho: Hecho, yo: Pick<Contendiente, 'id'>): Lectura {
  if (hecho.clase === 'medio') {
    const mio: Total = {
      rotulo: hecho.lado === 'ataque' ? 'Tu ataque' : 'Tu defensa',
      total: numero(hecho.total),
      cuenta: hecho.cuenta,
    };
    if (hecho.lado === 'ataque' && hecho.tirada.pifia) {
      const nivel = hecho.tirada.nivelPifia;
      return {
        mio, tono: 'mal', titulo: `Pifia de nivel ${nivel}`,
        detalles: [`Fallas sin remedio. ${hecho.rival.nombre} puede contraatacar${conBono(nivel)}.`, ...deMas(nivel)],
      };
    }
    return {
      mio,
      tono: hecho.tirada.pifia ? 'mal' : 'neutro',
      titulo: hecho.tirada.pifia ? `Pifia de nivel ${hecho.tirada.nivelPifia}` : 'Díselo al máster',
      detalles: [
        hecho.lado === 'ataque'
          ? 'Lo compara con su defensa. Si te la dice, aquí sale el daño.'
          : 'Lo compara con el ataque que te llega. Si te lo dice, aquí sale lo que pierdes.',
      ],
    };
  }

  const { r, atacante, defensor, dano, habilidades } = hecho;
  const ataco = atacante.id === yo.id;
  const ataque: Total = {
    rotulo: ataco ? 'Tu ataque' : 'Su ataque',
    total: numero(r.totalAtaque),
    cuenta: cuentaDe(habilidades[0], r.totalAtaque, r.tiradaAtaque),
  };
  const defensa: Total = {
    rotulo: ataco ? 'Su defensa' : 'Tu defensa',
    total: numero(r.totalDefensa),
    cuenta: cuentaDe(habilidades[1], r.totalDefensa, r.tiradaDefensa),
  };
  const [mio, suyo] = ataco ? [ataque, defensa] : [defensa, ataque];
  const comun = { mio, suyo };
  const bono = r.bonoContraataque;

  if (r.tiradaAtaque.pifia) {
    return {
      ...comun,
      tono: ataco ? 'mal' : 'bien',
      titulo: ataco ? `Pifia de nivel ${bono}` : 'Pifia y falla',
      detalles: [
        ataco
          ? `Fallas sin remedio. ${defensor.nombre} puede contraatacar${conBono(bono)}.`
          : `Puedes contraatacar${conBono(bono)}.`,
        ...deMas(bono),
      ],
      contraataque: ataco ? undefined : bono,
    };
  }
  if (r.danoInfligido > 0) {
    return {
      ...comun,
      tono: ataco ? 'golpe' : 'mal',
      // Con espacio duro: el número y sus PV no se separan al partirse la línea.
      titulo: ataco ? `${r.danoInfligido}\u00a0PV menos` : `Pierdes ${r.danoInfligido}\u00a0PV`,
      detalles: [
        `El ${r.porcentajeDano} % de ${dano}. ${ataco ? 'La' : 'Tu'} armadura absorbe ${r.absorcion}.`,
        loQueQueda(hecho, !ataco),
      ],
      critico: critico(r, !ataco),
      quita: { id: defensor.id, cuantos: r.danoInfligido },
    };
  }
  if (r.impacta) {
    return {
      ...comun,
      tono: ataco ? 'neutro' : 'bien',
      titulo: ataco ? 'La armadura lo para' : 'Tu armadura lo para',
      detalles: [`${ataco ? 'Ganas' : 'Te gana'} por ${r.resultado} y absorbe ${r.absorcion}: hacen falta 10 de más.`],
    };
  }
  if (r.contraataque) {
    return {
      ...comun,
      tono: ataco ? 'neutro' : 'bien',
      titulo: ataco ? 'Se defiende' : 'Te defiendes',
      detalles: [
        ataco
          ? `Te gana por ${-r.resultado} y puede contraatacar${conBono(bono)}.`
          : `Le ganas por ${-r.resultado} y puedes contraatacar${conBono(bono)}.`,
      ],
      contraataque: ataco ? undefined : bono,
    };
  }
  return { ...comun, tono: 'neutro', titulo: 'Empate', detalles: ['Ni daño ni contraataque.'] };
}
