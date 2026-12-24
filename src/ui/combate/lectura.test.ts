import { describe, expect, it } from 'vitest';
import { resolverAsalto, type Atacante, type Defensor } from '../../motor/combate';
import { contendienteSinNumeros, type AsaltoEntero, type Contendiente, type MedioAsalto } from './asalto';
import { leer } from './lectura';

const TA = { FIL: 2, CON: 2, PEN: 2, CAL: 2, ELE: 2, FRI: 2, ENE: 2 };
const quien = (id: string, nombre: string, extra: Partial<Contendiente> = {}): Contendiente => ({
  id, nombre, bando: 'personaje', ataques: [], defensas: [], TA, pv: 140, pvMax: 140, ...extra,
});
const yo = quien('personaje:meir', 'Meirmeister');
const sabueso = quien('p4', 'Sabueso Infernal', { bando: 'enemigo' });

/** Un ataque con los totales puestos, para que no dependa del dado. */
function asalto(
  [atacante, ataque, dano]: [Contendiente, number, number],
  [defensor, defensa]: [Contendiente, number],
  { puesto = true, RF }: { puesto?: boolean; RF?: number } = {},
): AsaltoEntero {
  const a: Atacante = { nombre: atacante.nombre, habilidadAtaque: 95, dano, tipoDano: 'FIL', totalCantado: ataque };
  const d: Defensor = {
    nombre: defensor.nombre, habilidadDefensa: 70, tipoDefensa: 'Parada', TA,
    pvActuales: defensor.pv, pvMaximos: defensor.pvMax, totalCantado: defensa, RF,
  };
  return {
    clase: 'entero', r: resolverAsalto(a, d), atacante, defensor, dano, tipo: 'FIL',
    habilidades: [95, 70], antes: defensor.pv, puesto, contada: false,
  };
}

describe('lo que se le cuenta a quien tira', () => {
  it('ataco y hago daño: cuánto, de dónde sale y lo que le queda', () => {
    const l = leer(asalto([yo, 220, 190], [sabueso, 132]), yo);
    // 88 − 40 de absorción = 48 de margen: el 40 % de 190.
    expect(l.titulo).toBe('76\u00a0PV menos');
    expect(l.tono).toBe('golpe');
    expect(l.mio).toEqual({ rotulo: 'Tu ataque', total: '220', cuenta: 'total cantado' });
    expect(l.suyo?.rotulo).toBe('Su defensa');
    expect(l.detalles).toEqual(['El 40 % de 190. La armadura absorbe 40.', 'Le quedan 64 de 140.']);
    expect(l.quita).toEqual({ id: 'p4', cuantos: 76 });
    expect(l.critico?.nivel).toBeGreaterThan(76);
  });

  it('sin poder tocar sus PV, se dice quién los apunta', () => {
    const l = leer(asalto([yo, 220, 190], [sabueso, 132], { puesto: false }), yo);
    expect(l.detalles[1]).toBe('Los PV los apunta quien lleve a Sabueso Infernal.');
  });

  it('me atacan y me dan: lo que pierdo yo, con mi RF en el crítico', () => {
    const l = leer(asalto([sabueso, 220, 190], [yo, 132], { RF: 60 }), yo);
    expect(l.titulo).toBe('Pierdes 76\u00a0PV');
    expect(l.tono).toBe('mal');
    expect(l.mio.rotulo).toBe('Tu defensa');
    expect(l.suyo?.rotulo).toBe('Su ataque');
    expect(l.detalles[0]).toContain('Tu armadura absorbe 40');
    expect(l.detalles[1]).toBe('Te quedan 64 de 140.');
    expect(l.critico?.texto).toMatch(/^Tu Resistencia Física llega a /);
  });

  it('me defiendo: con cuánto puedo contraatacar', () => {
    const l = leer(asalto([sabueso, 100, 60], [yo, 160]), yo);
    expect(l.titulo).toBe('Te defiendes');
    expect(l.contraataque).toBe(30);
    expect(l.detalles[0]).toBe('Le ganas por 60 y puedes contraatacar con +30.');
  });

  it('si es el otro quien se defiende, no me ofrece contraatacar a mí', () => {
    const l = leer(asalto([yo, 100, 60], [sabueso, 160]), yo);
    expect(l.titulo).toBe('Se defiende');
    expect(l.contraataque).toBeUndefined();
  });

  it('la armadura y el empate', () => {
    expect(leer(asalto([yo, 140, 60], [sabueso, 120]), yo).titulo).toBe('La armadura lo para');
    expect(leer(asalto([sabueso, 140, 60], [yo, 120]), yo).titulo).toBe('Tu armadura lo para');
    expect(leer(asalto([yo, 120, 60], [sabueso, 120]), yo).titulo).toBe('Empate');
  });

  const medio = (cambios: Partial<MedioAsalto>): MedioAsalto => ({
    clase: 'medio', lado: 'ataque', yo, contada: false, con: 'Hacha', habilidad: 95, dano: 190, tipo: 'FIL',
    rival: contendienteSinNumeros({ id: 'p4', nombre: 'Sabueso Infernal', bando: 'enemigo' }),
    tirada: { total: 91, dados: [91], abierta: false, pifia: false, nivelPifia: 0 },
    total: 186, cuenta: '95 + 91', suyo: {}, ...cambios,
  });

  it('con sólo lo mío, hay que decírselo al máster', () => {
    const l = leer(medio({}), yo);
    expect(l.titulo).toBe('Díselo al máster');
    expect(l.suyo).toBeUndefined();
    expect(leer(medio({ lado: 'defensa' }), yo).mio.rotulo).toBe('Tu defensa');
  });

  it('una pifia atacando falla sin esperar a su defensa', () => {
    const l = leer(medio({ tirada: { total: -40, dados: [2, 40], abierta: false, pifia: true, nivelPifia: 40 } }), yo);
    expect(l.titulo).toBe('Pifia de nivel 40');
    expect(l.detalles[0]).toBe('Fallas sin remedio. Sabueso Infernal puede contraatacar con +40.');
  });
});
