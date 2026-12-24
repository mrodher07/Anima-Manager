/*
 * La geometría de los rosetones de «Vidriera». Todo se mide sobre un dibujo de 1400 de lado con
 * el centro en medio, y los grados se cuentan desde arriba, como las agujas del reloj.
 */

export const LADO = 1400;

const rad = (grados: number) => (grados * Math.PI) / 180;
/** A décimas, que sobra. Sumar cero quita el «−0». */
const cota = (n: number) => Math.round(n * 10) / 10 + 0;

/** El punto que está a `r` del centro en esa dirección. */
export const punto = (r: number, grados: number): [x: number, y: number] => [
  cota(Math.sin(rad(grados)) * r),
  cota(-Math.cos(rad(grados)) * r),
];

/**
 * El contorno de un pétalo que mira hacia arriba, en una rosa de `n`: estrecho junto al centro,
 * con dos hombros y en punta por fuera. `hueco` es lo que se le deja al plomo a cada lado.
 */
export function petalo(n: number, dentro: number, fuera: number, estrecho = 1, hueco = 9): string {
  const media = Math.tan(Math.PI / n);
  const pie = (dentro * media - hueco) * estrecho;
  // Los hombros, siempre a la misma distancia del centro: así ninguna rosa se sale de su aro.
  const hombro = fuera * 0.866 * Math.cos(Math.PI / n);
  const ancho = (hombro * media - hueco) * estrecho;
  const p = (x: number, y: number) => `${cota(x)} ${cota(y)}`;
  return [
    `M${p(-pie, -dentro)}`,
    `L${p(-ancho, -hombro)}`,
    `C${p(-ancho, -fuera * 0.9)} ${p(-ancho * 0.55, -fuera * 0.975)} ${p(0, -fuera)}`,
    `C${p(ancho * 0.55, -fuera * 0.975)} ${p(ancho, -fuera * 0.9)} ${p(ancho, -hombro)}`,
    `L${p(pie, -dentro)}`,
    `Q${p(0, -dentro * 1.08)} ${p(-pie, -dentro)}Z`,
  ].join('');
}

/** Los plomos sueltos que cruzan el borde de un pétalo, como en una vidriera de verdad. */
export function nervios(n: number, dentro: number, fuera: number): string {
  const media = Math.tan(Math.PI / n);
  const [a, b] = [fuera * 0.78, dentro * 1.27];
  const x = (r: number, cuanto: number) => cota(r * media * cuanto);
  return [
    `M0 ${-fuera + 30}V${-fuera + 68}`,
    `M${x(a, 0.64)} ${cota(-a)}L${x(a, 0.86)} ${cota(-a - 20)}`,
    `M${-x(a, 0.64)} ${cota(-a)}L${-x(a, 0.86)} ${cota(-a - 20)}`,
    `M${x(b, 0.56)} ${cota(-b)}L${x(b, 0.78)} ${cota(-b + 7)}`,
    `M${-x(b, 0.56)} ${cota(-b)}L${-x(b, 0.78)} ${cota(-b + 7)}`,
  ].join('');
}

/** Dónde va lo redondo de cada pétalo —una cara, un número— y cuánto mide de radio. */
export const medallon = (n: number): { r: number; radio: number } => ({
  r: cota(352 + (n - 6) * 7.7),
  radio: cota(101 - (n - 6) * 2.9),
});

/** Los que caben sin que una cara sea más pequeña que un dedo. */
export const TOPE = 12;

/**
 * Cuántos pétalos lleva una rosa para tantos, y cada cuántos va uno. Con menos de cinco saldrían
 * pétalos enormes, así que se le ponen más y los de en medio quedan de adorno.
 */
export function reparto(cuantos: number): { petalos: number; cada: number } {
  if (cuantos <= 1) return { petalos: 6, cada: 6 };
  if (cuantos <= 3) return { petalos: 6, cada: 6 / cuantos };
  if (cuantos === 4) return { petalos: 8, cada: 2 };
  return { petalos: Math.min(cuantos, TOPE), cada: 1 };
}

/**
 * Quiénes salen en la rosa, empezando por el que ocupa el sitio `desde` y dando la vuelta. Si no
 * caben todos, se quedan fuera los que más tardan en actuar, pero nunca los de `siempre`; y un
 * pétalo se guarda para decir cuántos faltan.
 */
export function losQueCaben<T extends { id: string }>(
  lista: readonly T[],
  desde: number,
  siempre: readonly (string | undefined)[] = [],
  tope = TOPE,
): { dentro: T[]; fuera: number } {
  const orden = [...lista.slice(desde), ...lista.slice(0, desde)];
  if (orden.length <= tope) return { dentro: orden, fuera: 0 };
  const fijo = (p: T) => siempre.includes(p.id);
  let sitios = tope - 1 - orden.filter(fijo).length;
  const dentro = orden.filter((p) => fijo(p) || sitios-- > 0);
  return { dentro, fuera: orden.length - dentro.length };
}

/**
 * Los mismos grados, contados de forma que se llegue desde `antes` por el camino corto. Al pasar
 * el turno todos giran al revés que el reloj: si da igual por dónde ir, también por ahí.
 */
export const girarHasta = (grados: number, antes: number | undefined): number =>
  antes === undefined ? grados : grados + 360 * Math.floor((antes - grados) / 360 + 0.5 - 1e-6);

/** De cuántos en cuántos PV se parte el aro de la vida, para que sus trozos se puedan contar. */
export function pasoDeVida(maximo: number): number {
  for (let diez = 1; ; diez *= 10) {
    for (const paso of [1, 2, 2.5, 5]) {
      const cuanto = paso * diez;
      if (Number.isInteger(cuanto) && maximo / cuanto <= 30) return cuanto;
    }
  }
}
