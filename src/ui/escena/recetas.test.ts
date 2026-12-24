import { describe, expect, it } from 'vitest';
import { aCristal, aTinta, mirar, type Pixeles } from './recetas';

type Color = [r: number, g: number, b: number, a?: number];

/** Una imagen hecha a mano: `pinta` dice de qué color es cada píxel. */
function imagen(width: number, height: number, pinta: (x: number, y: number) => Color): Pixeles {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = pinta(x, y);
      data.set([r, g, b, a], (y * width + x) * 4);
    }
  }
  return { data, width, height };
}

/** Un retrato de mentira: fondo liso y una cabeza con sus rasgos, centrada en `cx`, `cy`. */
const retrato = (width: number, height: number, cx: number, cy: number, fondo: Color = [70, 90, 110]) =>
  imagen(width, height, (x, y) => {
    const [dx, dy] = [(x - cx * width) / width, (y - cy * height) / width];
    const lejos = Math.hypot(dx, dy);
    if (lejos > 0.2) return fondo;
    if (lejos > 0.15) return [40, 25, 20];
    return (x >> 2) % 2 === (y >> 2) % 2 ? [225, 180, 150] : [120, 70, 60];
  });

const hacer = (obra: Generator<void, void>) => {
  let pasos = 0;
  while (!obra.next().done) pasos++;
  return pasos;
};
const pixel = ({ data, width }: Pixeles, x: number, y: number) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];
/** Medidas de lo que sube la gente, y las que no debería subir nadie. */
const MEDIDAS: [string, number, number][] = [
  ['de pie', 60, 90], ['cuadrada', 64, 64], ['apaisada', 120, 50], ['un hilo', 90, 2], ['diminuta', 3, 2], ['de un píxel', 1, 1],
];

describe('dónde está la cara', () => {
  it('se busca donde hay dibujo, aunque no esté en el centro', () => {
    expect(mirar(retrato(120, 120, 0.28, 0.4)).foco.x).toBeLessThan(0.4);
    expect(mirar(retrato(120, 120, 0.5, 0.4)).foco.x).toBeCloseTo(0.5, 1);
    expect(mirar(retrato(120, 120, 0.72, 0.4)).foco.x).toBeGreaterThan(0.6);
  });

  it('en una imagen de cuerpo entero la cara se busca más arriba que en un busto', () => {
    const cuerpo = mirar(retrato(60, 150, 0.5, 0.18)).foco.y;
    const busto = mirar(retrato(120, 120, 0.5, 0.45)).foco.y;
    expect(cuerpo).toBeLessThan(0.3);
    expect(busto).toBeGreaterThan(0.38);
  });

  it('en una lisa no se inventa nada: a lo ancho, el centro', () => {
    expect(mirar(imagen(50, 50, () => [90, 90, 90])).foco.x).toBeCloseTo(0.5, 5);
  });

  it('sabe cuándo es una figura recortada', () => {
    expect(mirar(retrato(80, 80, 0.5, 0.45)).transparente).toBe(false);
    expect(mirar(retrato(80, 80, 0.5, 0.45, [0, 0, 0, 0])).transparente).toBe(true);
  });

  it.each(MEDIDAS)('%s, y siempre dentro de la imagen', (_, w, h) => {
    const { foco } = mirar(retrato(w, h, 0.5, 0.4));
    for (const v of [foco.x, foco.y]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});

describe('a tinta', () => {
  const claridad = (p: Pixeles) => {
    let suma = 0;
    for (let i = 0; i < p.data.length; i += 4) suma += p.data[i];
    return suma / (p.data.length / 4);
  };

  it('no queda más que papel y tinta', () => {
    const p = retrato(120, 120, 0.5, 0.42);
    hacer(aTinta(p, { trama: 5 }));
    for (let i = 0; i < p.data.length; i += 4) {
      // Del papel (237, 236, 231) al negro (16, 16, 18), y nada fuera de esa línea.
      const t = (237 - p.data[i]) / (237 - 16);
      expect(Math.abs(p.data[i + 1] - (236 - 220 * t))).toBeLessThanOrEqual(2);
      expect(Math.abs(p.data[i + 2] - (231 - 213 * t))).toBeLessThanOrEqual(2);
      expect(p.data[i + 3]).toBe(255);
    }
  });

  it('una imagen casi toda oscura conserva sus claros: no sale una mancha', () => {
    const p = imagen(120, 120, (x, y) => (Math.hypot(x - 60, y - 50) < 25 ? [58, 48, 44] : [12, 12, 16]));
    hacer(aTinta(p, { trama: 5 }));
    expect(claridad(p)).toBeGreaterThan(40);
    expect(pixel(p, 60, 50)[0]).toBeGreaterThan(200);
  });

  it('a una figura recortada no le sale un fondo', () => {
    const p = retrato(100, 100, 0.5, 0.45, [0, 0, 0, 0]);
    hacer(aTinta(p, { trama: 5 }));
    expect(pixel(p, 2, 2)[3]).toBe(0);
    expect(pixel(p, 50, 45)[3]).toBe(255);
  });

  it('un mapa sale más claro que un retrato, que encima van las fichas', () => {
    const campo = () => imagen(120, 80, (x, y) => [70 + ((x * 7 + y * 13) % 40), 90 + ((x * 3) % 30), 50]);
    const [mapa, cara] = [campo(), campo()];
    hacer(aTinta(mapa, { trama: 5, mapa: true }));
    hacer(aTinta(cara, { trama: 5 }));
    expect(claridad(mapa)).toBeGreaterThan(claridad(cara));
  });
});

describe('a cristal', () => {
  const opciones = { trozos: 30, plomo: 3 };

  it('la misma imagen da siempre la misma vidriera', () => {
    const [una, otra] = [retrato(120, 120, 0.5, 0.42), retrato(120, 120, 0.5, 0.42)];
    hacer(aCristal(una, opciones));
    hacer(aCristal(otra, opciones));
    expect(otra.data).toEqual(una.data);
  });

  it('lleva su plomo, y el color de cada zona sigue siendo el suyo', () => {
    const p = imagen(120, 120, (x) => (x < 60 ? [200, 40, 40] : [40, 70, 200]));
    hacer(aCristal(p, opciones));
    const oscuros = Array.from({ length: 120 * 120 }, (_, i) => i * 4).filter((q) => p.data[q] + p.data[q + 1] + p.data[q + 2] < 150);
    expect(oscuros.length).toBeGreaterThan(120 * 120 * 0.04);
    let [rojo, azul] = [0, 0];
    for (let y = 0; y < 120; y++) {
      for (let x = 0; x < 50; x++) rojo += pixel(p, x, y)[0] - pixel(p, x, y)[2];
      for (let x = 70; x < 120; x++) azul += pixel(p, x, y)[2] - pixel(p, x, y)[0];
    }
    expect(rojo).toBeGreaterThan(0);
    expect(azul).toBeGreaterThan(0);
  });

  it('lo que no tiene fondo se rellena: un cristal no puede tener un agujero', () => {
    const p = retrato(80, 80, 0.5, 0.45, [0, 0, 0, 0]);
    hacer(aCristal(p, opciones));
    for (let q = 3; q < p.data.length; q += 4) expect(p.data[q]).toBe(255);
  });
});

describe.each(MEDIDAS)('una imagen %s', (_, w, h) => {
  it('se puede pasar a tinta y a cristal', () => {
    for (const obra of [
      (p: Pixeles) => aTinta(p, { trama: 5 }),
      (p: Pixeles) => aTinta(p, { trama: 5, mapa: true }),
      (p: Pixeles) => aCristal(p, { trozos: 30, plomo: 2 }),
    ]) {
      const p = retrato(w, h, 0.5, 0.4);
      hacer(obra(p));
      expect(p.data).toHaveLength(w * h * 4);
    }
  });
});

it('nunca se pone todo de una vez: cede el paso muchas veces, que la pantalla no se pare', () => {
  expect(hacer(aTinta(retrato(300, 300, 0.5, 0.4), { trama: 5 }))).toBeGreaterThan(40);
  expect(hacer(aCristal(retrato(200, 200, 0.5, 0.4), { trozos: 30, plomo: 3 }))).toBeGreaterThan(40);
});
