import { describe, expect, it } from 'vitest';
import { conSigno, contiene, cuando, enLinea, nombreCorto, numero, partirTirada } from './texto';

describe('números', () => {
  it('llevan su signo de verdad', () => {
    expect([numero(5), numero(0), numero(-35)]).toEqual(['5', '0', '−35']);
    expect([conSigno(5), conSigno(0), conSigno(-35)]).toEqual(['+5', '0', '−35']);
  });
});

describe('buscar', () => {
  it('no hace caso de tildes ni de mayúsculas', () => {
    expect(contiene('Hipólito', 'hipolito')).toBe(true);
    expect(contiene('Cerrajería', ' CERRAJERIA ')).toBe(true);
    expect(contiene('Sigilo', 'robo')).toBe(false);
    expect(contiene('Sigilo', '')).toBe(true);
  });
});

describe('apuntes en una línea', () => {
  it('se salta los que faltan y no deja el punto suelto', () => {
    expect(enLinea('Turak', undefined, 'Guerrero', '', null, false, 'nivel 2')).toBe('Turak\u00a0· Guerrero\u00a0· nivel 2');
    expect(enLinea(undefined, '')).toBe('');
    // Un cero sí es un dato.
    expect(enLinea('Coste', 0)).toBe('Coste\u00a0· 0');
  });
});

describe('el registro', () => {
  it('separa el resultado de lo que se tiró', () => {
    expect(partirTirada('Acrobacias: 186')).toEqual({ que: 'Acrobacias', total: '186' });
    expect(partirTirada('Iniciativa de Bandido 2: -45')).toEqual({ que: 'Iniciativa de Bandido 2', total: '−45' });
  });

  it('deja entero lo que no acaba en un número', () => {
    const texto = 'Sabueso: Impacta: 40 % de 190 = 76 PV.';
    expect(partirTirada(texto)).toEqual({ que: texto, total: null });
  });

  it('dice cuándo fue', () => {
    const ahora = new Date(2026, 2, 10, 22, 0);
    expect(cuando(new Date(2026, 2, 10, 21, 14).toISOString(), ahora)).toBe('21:14');
    expect(cuando(new Date(2026, 2, 9, 21, 14).toISOString(), ahora)).toBe('ayer 21:14');
    expect(cuando('mal', ahora)).toBe('');
  });
});

describe('cómo se llama a alguien donde no cabe entero', () => {
  it.each([
    ['Verena, la jefa', 'Verena'],
    ['Nerea de Alberia', 'Nerea'],
    ['Bandido 2', 'Bandido 2'],
    ['La Dama Negra', 'La Dama'],
    ['Meirmeister', 'Meirmeister'],
  ])('%s → %s', (entero, corto) => expect(nombreCorto(entero)).toBe(corto));
});
