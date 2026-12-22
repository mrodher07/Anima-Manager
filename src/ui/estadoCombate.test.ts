import { describe, expect, it } from 'vitest';
import { enemigoVacio } from '../almacen/almacen';
import { conPV, pvDe, sinPV } from './estadoCombate';

/*
 * La vida de cada enemigo en un combate se guarda en el bestiario y no en el combate: el
 * combate lo lee toda la mesa, y el bestiario sólo el máster.
 */
describe('la vida de los enemigos en un combate', () => {
  const bandido = { ...enemigoVacio('bandido', 'mesa'), nombre: 'Bandido', puntosVida: 90 };

  it('empieza en la suya', () => {
    expect(pvDe(bandido, 'bandido-1')).toBe(90);
  });

  it('es de cada uno: herir al primero no toca al segundo ni al del bestiario', () => {
    const herido = conPV(bandido, 'bandido-1', 35);
    expect([pvDe(herido, 'bandido-1'), pvDe(herido, 'bandido-2'), herido.puntosVida]).toEqual([35, 90, 90]);
  });

  it('cero es cero, no «sin tocar»', () => {
    expect(pvDe(conPV(bandido, 'bandido-1', 0), 'bandido-1')).toBe(0);
  });

  it('al borrar un combate se olvidan los suyos y se quedan los de los demás', () => {
    const dos = conPV(conPV(bandido, 'aquí', 10), 'en otro', 20);
    const queda = sinPV(dos, ['aquí', 'uno que no estaba']);
    expect(queda.pvEnCombate).toEqual({ 'en otro': 20 });
    expect(sinPV(bandido, ['aquí']).pvEnCombate).toEqual({});
  });
});
