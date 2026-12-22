import { describe, expect, it } from 'vitest';
import { acotar } from './Numero';

describe('acotar lo escrito', () => {
  it('respeta los límites que haya, y ninguno si no los hay', () => {
    expect(acotar(-30)).toBe(-30);
    expect(acotar(-3, 0)).toBe(0);
    expect(acotar(25, 1, 20)).toBe(20);
    expect(acotar(7, 1, 20)).toBe(7);
  });
});
