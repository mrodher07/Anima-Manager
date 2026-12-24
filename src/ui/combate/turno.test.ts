import { describe, expect, it } from 'vitest';
import type { Combate, Participante } from '../../motor/combatePorTurnos';
import { casillasHasta, enemigoMasCerca, estadoDelTurno, trecho } from './turno';

const quien = (id: string, iniciativa: number | undefined, extra: Partial<Participante> = {}): Participante => ({
  id, tipo: 'enemigo', refId: id, nombre: id, turnoBase: 50, activo: true, iniciativa, ...extra,
});
const yo = quien('yo', 120, { tipo: 'personaje', refId: 'meir', nombre: 'Meirmeister', x: 4, y: 4 });
const combate = (cambios: Partial<Combate> = {}): Combate => ({
  id: 'c', campanaId: 'k', nombre: 'Emboscada', estado: 'enCurso', asalto: 2, turnoDe: 'yo',
  participantes: [quien('Sabueso', 171, { x: 9, y: 4 }), yo, quien('Verena', 90, { x: 5, y: 5 })],
  actualizadoEn: '', ...cambios,
});

describe('en qué punto está el turno', () => {
  it('el mío', () => {
    expect(estadoDelTurno(combate(), 'meir')).toMatchObject({ esMiTurno: true, titulo: 'Es tu turno', faltaLaMia: false });
  });

  it('el de otro, y cuánto me falta', () => {
    expect(estadoDelTurno(combate({ turnoDe: 'Sabueso' }), 'meir')).toMatchObject({
      esMiTurno: false, titulo: 'Le toca a Sabueso', detalle: 'Después vas tú',
    });
    expect(estadoDelTurno(combate({ turnoDe: 'Verena' }), 'meir').detalle).toBeUndefined();
    expect(estadoDelTurno(combate({ turnoDe: 'Sabueso' }), 'otra').detalle).toBe('No estás en este combate');
  });

  it('falta mi iniciativa', () => {
    const c = combate({
      fase: 'tirando', turnoDe: null, participantes: [{ ...yo, iniciativa: undefined }, quien('Sabueso', 171)],
    });
    expect(estadoDelTurno(c, 'meir')).toMatchObject({ faltaLaMia: true, titulo: 'Vuelve a tirar tu iniciativa' });
  });
});

describe('a cuánto está el otro', () => {
  it('en metros si se sabe lo que mide una casilla', () => {
    expect(trecho(5, 2)).toBe('10 m');
    expect(trecho(3, 1.5)).toBe('4,5 m');
    expect(trecho(1)).toBe('1 casilla');
  });

  const conMapa = (niebla?: string[]) => combate({ mapa: { columnas: 16, niebla } } as Partial<Combate>);

  it('el más cercano es el que sale puesto', () => {
    expect(enemigoMasCerca(conMapa(), yo)?.id).toBe('Verena');
  });

  it('sin mapa no hay distancias, aunque se guarde dónde estaba cada uno', () => {
    const c = combate();
    expect(casillasHasta(c, yo, c.participantes[0])).toBeUndefined();
    expect(enemigoMasCerca(c, yo)?.id).toBe('Sabueso');
  });

  it('de quien está bajo la niebla no se dice nada', () => {
    const c = conMapa(['5,5']);
    expect(casillasHasta(c, yo, c.participantes[2])).toBeUndefined();
    expect(casillasHasta(c, yo, c.participantes[0])).toBe(5);
    expect(enemigoMasCerca(c, yo)?.id).toBe('Sabueso');
  });
});
