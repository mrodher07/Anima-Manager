import { describe, it, expect } from 'vitest';
import type { Aleatorio } from './dados';
import { REGLAMENTO_OFICIAL } from './reglamento';
import {
  combinarArmadura,
  efectoCritico,
  resolverAsalto,
  resolverCritico,
  TIPOS_DANO,
  type TipoDano,
} from './combate';
import armadurasJson from '../../data/reglas/armaduras.json';
import type { Armadura } from '../datos/tipos';

const armaduras = armadurasJson as Armadura[];

/** Azar determinista: devuelve las tiradas indicadas, en orden. */
function azarFijo(...tiradas: number[]): Aleatorio {
  let i = 0;
  return () => {
    const v = tiradas[Math.min(i++, tiradas.length - 1)];
    return (v - 0.5) / 100; // d(100) hace floor(azar*100)+1; el 0.5 evita errores de coma flotante
  };
}

describe('combinación de armaduras', () => {
  const sinTA = Object.fromEntries(TIPOS_DANO.map((t) => [t, 0])) as Record<TipoDano, number>;

  it('sin armadura no hay penalizadores', () => {
    expect(combinarArmadura([], armaduras, 50)).toEqual({
      TA: sinTA, TACabeza: sinTA, requisito: 0, penalizadorNatural: 0, penalizadorNadar: 0,
      penalizadorSigilo: 0, penalizadorPercepcion: 0, penalizadorAccionFisica: 0,
      restriccionMovimiento: 0, presencia: 0,
    });
  });

  it('toma el TA más alto de cada tipo en vez de sumarlos', () => {
    const combinada = combinarArmadura(
      [{ armadura: 'Piezas' }, { armadura: 'Cota de cuero' }],
      armaduras,
      100,
    );
    // Piezas da FIL 4; la cota de cuero da 1. Se queda el 4, no 5.
    expect(combinada.TA.FIL).toBe(4);
  });

  it('dos armaduras: la mejor más la mitad de la otra, y −20 de penalizador por la de más', () => {
    // Ficha v8.7.0, Combate!AY9 y S17. Mallas es blanda (FIL 4), Peto dura (FIL 4).
    const una = combinarArmadura([{ armadura: 'Mallas' }], armaduras, 200);
    const dos = combinarArmadura([{ armadura: 'Mallas' }, { armadura: 'Peto' }], armaduras, 200);
    expect(dos.TA.FIL).toBe(4 + 2);
    expect(una.penalizadorNatural).toBe(0);
    expect(dos.penalizadorNatural).toBe(-20);
  });

  it('la calidad sube el TA y rebaja requerimiento, penalizador y restricción', () => {
    // Combate!I12, BF18, BG18 y R12: +1 de TA, −5 de requerimiento y de penalizador por cada +5.
    const normal = combinarArmadura([{ armadura: 'Mallas' }], armaduras, 0);
    const buena = combinarArmadura([{ armadura: 'Mallas', calidad: 10 }], armaduras, 0);
    expect(buena.TA.FIL).toBe(normal.TA.FIL + 2);
    expect(buena.TA.ENE).toBe(normal.TA.ENE); // a Energía sólo si está encantada
    expect(buena.requisito).toBe(normal.requisito - 10);
    expect(buena.restriccionMovimiento).toBe(Math.max(0, normal.restriccionMovimiento - 2));
  });

  it('suma los requerimientos de las piezas combinadas', () => {
    const una = combinarArmadura([{ armadura: 'Piezas' }], armaduras, 0);
    const dos = combinarArmadura([{ armadura: 'Piezas' }, { armadura: 'Acolchada' }], armaduras, 0);
    expect(dos.requisito).toBe(una.requisito);
  });

  it('penaliza toda acción física si no se llega al requerimiento', () => {
    const p = combinarArmadura([{ armadura: 'Piezas' }], armaduras, 30); // requisito 50
    expect(p.penalizadorAccionFisica).toBe(-20);
  });

  it('el exceso de Llevar Armadura compensa el penalizador natural', () => {
    const justo = combinarArmadura([{ armadura: 'Piezas' }], armaduras, 50);
    expect(justo.penalizadorNatural).toBe(-20);

    const holgado = combinarArmadura([{ armadura: 'Piezas' }], armaduras, 70);
    expect(holgado.penalizadorNatural).toBe(0);
  });

  it('cada 50 puntos de exceso baja un punto la restricción de movimiento', () => {
    expect(combinarArmadura([{ armadura: 'Piezas' }], armaduras, 50).restriccionMovimiento).toBe(2);
    expect(combinarArmadura([{ armadura: 'Piezas' }], armaduras, 100).restriccionMovimiento).toBe(1);
  });
});

describe('resolución de un asalto', () => {
  const TA = { FIL: 4, CON: 3, PEN: 2, CAL: 3, ELE: 2, FRI: 2, ENE: 0 } as Record<TipoDano, number>;
  const atacante = { nombre: 'Meirmeister', habilidadAtaque: 95, dano: 190, tipoDano: 'FIL' as TipoDano };
  const defensor = {
    nombre: 'Guardia', habilidadDefensa: 60, tipoDefensa: 'Parada' as const, TA, pvActuales: 100,
  };

  it('si la defensa gana, el defensor contraataca', () => {
    const r = resolverAsalto(atacante, defensor, undefined, azarFijo(10, 80));
    expect(r.impacta).toBe(false);
    expect(r.contraataque).toBe(true);
    // Ataque 95+10=105, defensa 60+80=140: por 35 puntos, la mitad de cinco en cinco.
    expect(r.resultado).toBe(-35);
    expect(r.bonoContraataque).toBe(15);
    expect(r.descripcion).toContain('contraatacar');
  });

  it('el bono al contraataque es la mitad de la diferencia, hasta +150', () => {
    // Fe de erratas de la editorial: «el bono aplicable por obtener un resultado de −76 es
    // de +35».
    const bono = (diferencia: number) => REGLAMENTO_OFICIAL.aplicar('bonoContraataque', { diferencia });
    expect([9, 10, 76, 100, 301, 500].map(bono)).toEqual([0, 5, 35, 50, 150, 150]);
  });

  it('con un empate no hay ni daño ni contraataque', () => {
    // Ataque 95+15=110, defensa 60+50=110.
    const r = resolverAsalto(atacante, defensor, undefined, azarFijo(15, 50));
    expect([r.resultado, r.impacta, r.contraataque]).toEqual([0, false, false]);
  });

  it('una pifia al atacar falla aunque la defensa sea peor, y su nivel es el bono del otro', () => {
    const torpe = { ...defensor, habilidadDefensa: 0 };
    // Ataque: 2, nivel 40. Defensa: 4.
    const r = resolverAsalto(atacante, torpe, undefined, azarFijo(2, 40, 4));
    expect(r.resultado).toBeGreaterThan(0);
    expect([r.impacta, r.contraataque, r.bonoContraataque]).toEqual([false, true, 40]);
    expect(resolverAsalto(atacante, torpe, undefined, azarFijo(1, 90, 4)).descripcion).toContain('máster');
  });

  it('una pifia al defender resta su nivel de la defensa', () => {
    // Ataque 95+50=145. Defensa: 3, nivel 60−15=45 → 60−45=15.
    const r = resolverAsalto(atacante, defensor, undefined, azarFijo(50, 3, 60));
    expect(r.totalDefensa).toBe(15);
    expect(r.resultado).toBe(130);
  });

  it('cada defensa de más en el asalto penaliza: −30, −50, −70 y −90', () => {
    const con = (numeroDefensa: number) =>
      resolverAsalto(atacante, { ...defensor, numeroDefensa }, undefined, azarFijo(50, 40)).totalDefensa;
    expect([1, 2, 3, 4, 5, 9].map(con)).toEqual([100, 70, 50, 30, 10, 10]);
  });

  it('los modificadores del momento suman pero no dan maestría', () => {
    const r = resolverAsalto(
      { ...atacante, habilidadAtaque: 190, modificador: 30 },
      { ...defensor, modificador: -80 },
      undefined,
      azarFijo(3, 50, 40),
    );
    // 190 + 30 = 220, pero la habilidad de la ficha es 190: el 3 sigue siendo pifia.
    expect(r.tiradaAtaque.pifia).toBe(true);
    expect(r.totalDefensa).toBe(60 - 80 + 40);
  });

  it('un impacto que no supera la absorción no hace daño', () => {
    // Ataque 95+20=115, defensa 60+40=100 → resultado 15. Absorción FIL 4 = 60.
    const r = resolverAsalto(atacante, defensor, undefined, azarFijo(20, 40));
    expect(r.impacta).toBe(true);
    expect(r.absorcion).toBe(60);
    expect(r.margen).toBeLessThan(10);
    expect(r.danoInfligido).toBe(0);
    expect(r.descripcion).toContain('armadura');
  });

  it('calcula el daño porcentual sobre el daño del arma', () => {
    // Ataque 95+85=180, defensa 60+10=70 → resultado 110. Margen 110−60=50 → 50 %.
    const r = resolverAsalto(atacante, defensor, undefined, azarFijo(85, 10));
    expect(r.resultado).toBe(110);
    expect(r.margen).toBe(50);
    expect(r.porcentajeDano).toBe(50);
    expect(r.danoInfligido).toBe(95); // 50 % de 190
  });

  it('marca crítico si el golpe quita la mitad de los PV actuales', () => {
    const r = resolverAsalto(atacante, defensor, undefined, azarFijo(85, 10));
    expect(r.danoInfligido).toBe(95); // el defensor tiene 100 PV
    expect(r.critico).toBe(true);
    expect(r.descripcion).toContain('CRÍTICO');
    // Sin la RF del defensor sólo se sabe el nivel: 95 de daño más el dado, que es otro 10.
    expect(r.detalleCritico).toMatchObject({ nivel: 105, dado: 10 });
    expect(r.detalleCritico?.gravedad).toBeUndefined();
  });

  it('el umbral sobre los PV máximos usa los máximos, no los que quedan', () => {
    const mesa = REGLAMENTO_OFICIAL.conFormula('umbralCritico', 'pvMaximos / 2');
    const herido = { ...defensor, pvActuales: 100, pvMaximos: 300 };
    expect(resolverAsalto(atacante, herido, mesa, azarFijo(85, 10)).critico).toBe(false);
  });

  it('la absorción depende del tipo de daño empleado', () => {
    // Mismas tiradas: ataque 95+50=145, defensa 60+40=100 → resultado 45.
    const conFilo = resolverAsalto(atacante, defensor, undefined, azarFijo(50, 40));
    expect(conFilo.absorcion).toBe(60); // TA FIL 4 → 20 + 40
    expect(conFilo.danoInfligido).toBe(0); // la armadura lo para

    const conEnergia = { ...atacante, tipoDano: 'ENE' as TipoDano };
    const r = resolverAsalto(conEnergia, defensor, undefined, azarFijo(50, 40));
    expect(r.absorcion).toBe(20); // TA ENE 0 → la armadura no cubre la energía
    expect(r.danoInfligido).toBeGreaterThan(0);
  });

  describe('cuando el otro canta su ataque', () => {
    it('no se tira su dado: sólo se defiende uno', () => {
      // Le cantan 165; defensa 60 + 40 = 100 → resultado 65.
      const r = resolverAsalto({ ...atacante, totalCantado: 165 }, defensor, undefined, azarFijo(40));
      expect([r.totalAtaque, r.totalDefensa, r.resultado]).toEqual([165, 100, 65]);
      expect(r.tiradaAtaque.dados).toEqual([]);
    });

    it('y si también canta su defensa el otro, no se tira nada', () => {
      const r = resolverAsalto(
        { ...atacante, totalCantado: 165 },
        { ...defensor, totalCantado: 100, numeroDefensa: 3, modificador: -80 },
        undefined,
        () => { throw new Error('no había que tirar'); },
      );
      expect([r.totalAtaque, r.totalDefensa, r.penalizadorDefensa]).toEqual([165, 100, 0]);
    });

    it('si no llega a la defensa, se puede contraatacar igual', () => {
      const r = resolverAsalto({ ...atacante, totalCantado: 60 }, defensor, undefined, azarFijo(40));
      expect(r.contraataque).toBe(true);
      expect(r.bonoContraataque).toBe(20);
    });
  });
});

describe('críticos', () => {
  it('el nivel es el daño más un d100 que ni se abre ni se pifia', () => {
    expect(resolverCritico({ dano: 90 }, undefined, azarFijo(100, 50)).nivel).toBe(190);
    expect(resolverCritico({ dano: 90 }, undefined, azarFijo(1, 50)).nivel).toBe(91);
  });

  it('de lo que pasa de 200 sólo cuenta la mitad', () => {
    expect(resolverCritico({ dano: 200, bono: 20 }, undefined, azarFijo(40)).nivel).toBe(230);
  });

  it('la gravedad es lo que falta para resistir con RF', () => {
    // Nivel 90+50=140; RF 60+20=80 → falla por 60.
    const c = resolverCritico({ dano: 90, RF: 60 }, undefined, azarFijo(50, 20));
    expect([c.nivel, c.totalRF, c.gravedad]).toEqual([140, 80, 60]);
    expect(resolverCritico({ dano: 90, RF: 90 }, undefined, azarFijo(10, 50)).gravedad).toBe(0);
  });

  it('cada tramo hace lo suyo', () => {
    expect(efectoCritico(0)).toContain('resiste');
    expect(efectoCritico(50)).toBe('−50 a toda acción, que baja 5 por asalto.');
    expect(efectoCritico(51)).toContain('−26');
    expect(efectoCritico(100)).toContain('inconsciente');
    expect(efectoCritico(101)).toContain('miembro');
    expect(efectoCritico(151)).toContain('Constitución');
  });
});
