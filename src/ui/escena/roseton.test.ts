import { describe, expect, it } from 'vitest';
import { TOPE, girarHasta, losQueCaben, medallon, pasoDeVida, petalo, punto, reparto } from './roseton';

const gente = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));
const ids = (l: { id: string }[]) => l.map((p) => p.id);

describe('el rosetón', () => {
  it('cuenta los grados desde arriba, como el reloj', () => {
    expect(punto(100, 0)).toEqual([0, -100]);
    expect(punto(100, 90)).toEqual([100, 0]);
    expect(punto(100, 180)).toEqual([0, 100]);
  });

  it('con pocos, pone pétalos de adorno y los separa por igual', () => {
    for (let n = 1; n <= TOPE; n++) {
      const { petalos, cada } = reparto(n);
      expect(petalos).toBeGreaterThanOrEqual(5);
      expect(petalos).toBeLessThanOrEqual(TOPE);
      expect(petalos / cada).toBe(n);
    }
    expect(reparto(40)).toEqual({ petalos: TOPE, cada: 1 });
  });

  it('ningún pétalo se sale de su aro ni pisa al de al lado', () => {
    for (let n = 5; n <= TOPE; n++) {
      const numeros = petalo(n, 212, 538).match(/-?\d+(\.\d+)?/g)!.map(Number);
      const puntos = Array.from({ length: numeros.length / 2 }, (_, i) => [numeros[2 * i], numeros[2 * i + 1]]);
      // Los que están en el contorno: el pie, los hombros y la punta.
      const contorno = [puntos[0], puntos[1], puntos[4], puntos[7]];
      for (const [x, y] of contorno) {
        expect(Math.hypot(x, y)).toBeLessThanOrEqual(538.1);
        expect(Math.abs(x)).toBeLessThan(-y * Math.tan(Math.PI / n));
      }
      const { r, radio } = medallon(n);
      expect(radio).toBeLessThan(r * Math.sin(Math.PI / n));
      // En un móvil de 360, con la rosa a 330, una cara no baja de 38 píxeles.
      expect((radio * 2 * 330) / 1400).toBeGreaterThan(38);
    }
  });

  it('empieza por quien actúa y sigue el orden', () => {
    expect(losQueCaben(gente(4), 2)).toEqual({ dentro: [{ id: 'p2' }, { id: 'p3' }, { id: 'p0' }, { id: 'p1' }], fuera: 0 });
  });

  it('si no caben todos, no deja fuera a quien hace falta ver', () => {
    const { dentro, fuera } = losQueCaben(gente(20), 0, ['p19', 'p15', undefined]);
    expect(dentro).toHaveLength(TOPE - 1);
    expect(fuera).toBe(20 - (TOPE - 1));
    expect(ids(dentro)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p15', 'p19']);
  });

  it('al pasar el turno, todos giran hacia el mismo lado', () => {
    // Seis: el que ha actuado pasa del 0 al último sitio, y los demás suben uno.
    expect(girarHasta(300, 0)).toBe(-60);
    expect(girarHasta(0, 60)).toBe(0);
    expect(girarHasta(240, -60)).toBe(-120);
    // Dos: uno baja y otro sube, sin cruzarse.
    expect(girarHasta(180, 0)).toBe(-180);
    expect(girarHasta(0, 180)).toBe(0);
    expect(girarHasta(0, -180)).toBe(-360);
    // Y si nadie se mueve, nadie da una vuelta.
    expect(girarHasta(120, 120)).toBe(120);
    expect(girarHasta(300, -60)).toBe(-60);
  });

  it('parte la vida en trozos que se puedan contar', () => {
    expect(pasoDeVida(20)).toBe(1);
    expect(pasoDeVida(82)).toBe(5);
    expect(pasoDeVida(135)).toBe(5);
    expect(pasoDeVida(700)).toBe(25);
    expect(pasoDeVida(8133)).toBe(500);
    expect(pasoDeVida(0)).toBe(1);
  });
});
