import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Campana } from '../almacen/almacen';
import { guardarMesas, mesasGuardadas } from './mesasGuardadas';

const mesa = (id: string) => ({ id, nombre: `Mesa ${id}`, ajustes: { puntosVida: '20 + 7' } }) as unknown as Campana;

describe('mesas guardadas', () => {
  let cajon: Map<string, string>;
  beforeEach(() => {
    cajon = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => cajon.get(k) ?? null,
      setItem: (k: string, v: string) => void cajon.set(k, v),
      removeItem: (k: string) => void cajon.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('devuelve lo guardado, con sus reglas', () => {
    guardarMesas('luis', [mesa('a'), mesa('b')]);
    expect(mesasGuardadas('luis')).toEqual([mesa('a'), mesa('b')]);
  });

  it('las de cada cuenta son de cada cuenta', () => {
    guardarMesas('luis', [mesa('a')]);
    expect(mesasGuardadas('maria')).toEqual([]);
  });

  it('salir de todas no deja rastro', () => {
    guardarMesas('luis', [mesa('a')]);
    guardarMesas('luis', []);
    expect(cajon.size).toBe(0);
  });

  it('un cajón estropeado o que no deja escribir no rompe nada', () => {
    cajon.set('anima-manager:mesas:luis', '{"a medias');
    expect(mesasGuardadas('luis')).toEqual([]);
    cajon.set('anima-manager:mesas:luis', '[null, {"nombre":"sin id"}, 7]');
    expect(mesasGuardadas('luis')).toEqual([]);
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('prohibido'); },
      setItem: () => { throw new Error('lleno'); },
    });
    expect(mesasGuardadas('luis')).toEqual([]);
    expect(() => guardarMesas('luis', [mesa('a')])).not.toThrow();
  });
});
