import { expect, it } from 'vitest';
import { ELEMENTOS_DE_SIEMPRE } from '../../motor/mapaBatalla';
import { CON_DIBUJO } from './ObjetoMapa';

it('cada cosa de siempre del mapa tiene su dibujo', () => {
  expect(ELEMENTOS_DE_SIEMPRE.filter((c) => !CON_DIBUJO.includes(c.icono)).map((c) => c.nombre)).toEqual([]);
});
