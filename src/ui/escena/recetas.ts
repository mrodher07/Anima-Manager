/*
 * Pasar una imagen a tinta o a cristal.
 *
 * Los retratos y los mapas son los que sube la mesa: aquí sólo se les cambia la técnica, píxel
 * a píxel, y siempre sobre una copia. Es cuenta pura, sin navegador: recibe los píxeles, los
 * cambia en su sitio y va cediendo el paso (`yield`) para no parar la pantalla mientras tanto.
 *
 * Lo que más se repite va en funciones sueltas, de fila en fila: dentro de las que ceden el paso,
 * el navegador tarda bastante más en ponerlo deprisa.
 */

export interface Pixeles {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Cada cuántas filas se cede el paso. */
const TRAMO = 24;

const entre = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const escalon = (a: number, b: number, v: number) => {
  const t = entre((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** La luz de cada píxel, de 0 a 1. Lo transparente cuenta como papel. */
function luminancia({ data, width, height }: Pixeles): Float32Array {
  const L = new Float32Array(width * height);
  for (let i = 0, p = 0; i < L.length; i++, p += 4) {
    const a = data[p + 3] / 255;
    L[i] = 1 - a + (a * (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2])) / 255;
  }
  return L;
}

/** Media de los vecinos a lo largo de una fila, o de una columna: de `desde`, a saltos de `salto`. */
function promediarTira(src: Float32Array, sale: Float32Array, desde: number, salto: number, largo: number, r: number) {
  let suma = 0;
  for (let x = -r; x <= r; x++) suma += src[desde + entre(x, 0, largo - 1) * salto];
  for (let x = 0; x < largo; x++) {
    sale[desde + x * salto] = suma / (2 * r + 1);
    suma += src[desde + Math.min(largo - 1, x + r + 1) * salto] - src[desde + Math.max(0, x - r) * salto];
  }
}

/** Media de los vecinos en un cuadrado de lado `2r + 1`. No cuesta más por grande que sea. */
function* promediar(src: Float32Array, w: number, h: number, r: number): Generator<void, Float32Array> {
  const paso = new Float32Array(src.length);
  const sale = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    promediarTira(src, paso, y * w, 1, w, r);
    if (y % (TRAMO * 4) === 0) yield;
  }
  for (let x = 0; x < w; x++) {
    promediarTira(paso, sale, x, w, h, r);
    if (x % (TRAMO * 4) === 0) yield;
  }
  return sale;
}

/** Una fila de `desenfocar`: cada píxel con los que tiene al lado o, si `arriba`, encima y debajo. */
function desenfocarFila(
  src: Float32Array, sale: Float32Array, y: number, w: number, h: number, k: number[], total: number, arriba: boolean,
) {
  const r = (k.length - 1) / 2;
  const f = y * w;
  for (let x = 0; x < w; x++) {
    let s = 0;
    if (arriba) for (let i = -r; i <= r; i++) s += k[i + r] * src[entre(y + i, 0, h - 1) * w + x];
    else for (let i = -r; i <= r; i++) s += k[i + r] * src[f + entre(x + i, 0, w - 1)];
    sale[f + x] = s / total;
  }
}

/** Desenfoque de campana, para los trazos finos. */
function* desenfocar(src: Float32Array, w: number, h: number, sigma: number): Generator<void, Float32Array> {
  const r = Math.max(1, Math.ceil(sigma * 2.4));
  const k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const total = k.reduce((a, b) => a + b, 0);
  const paso = new Float32Array(src.length);
  const sale = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    desenfocarFila(src, paso, y, w, h, k, total, false);
    if (y % TRAMO === 0) yield;
  }
  for (let y = 0; y < h; y++) {
    desenfocarFila(paso, sale, y, w, h, k, total, true);
    if (y % TRAMO === 0) yield;
  }
  return sale;
}

/**
 * Alisa las pinceladas y el grano sin borrar los contornos: donde hay poca diferencia, la
 * media; donde hay mucha, se queda como está. (Filtro guiado, con la propia imagen de guía.)
 */
function* alisar(I: Float32Array, w: number, h: number, r: number, eps: number): Generator<void, Float32Array> {
  const cuadrado = I.map((v) => v * v);
  yield;
  const media = yield* promediar(I, w, h, r);
  const media2 = yield* promediar(cuadrado, w, h, r);
  const a = new Float32Array(I.length);
  const b = new Float32Array(I.length);
  for (let i = 0; i < I.length; i++) {
    const varianza = Math.max(0, media2[i] - media[i] * media[i]);
    a[i] = varianza / (varianza + eps);
    b[i] = media[i] * (1 - a[i]);
  }
  yield;
  const ma = yield* promediar(a, w, h, r);
  const mb = yield* promediar(b, w, h, r);
  return I.map((v, i) => ma[i] * v + mb[i]);
}

/** Lo que hace falta saber de una imagen para colocarla. */
export interface Vistazo {
  /** Si es una figura recortada, sin fondo. */
  transparente: boolean;
  /** Dónde está lo que se mira, a lo ancho y a lo alto, de 0 a 1. Casi nunca es el centro. */
  foco: { x: number; y: number };
}

/** El centro de una franja, contando más donde hay más dibujo. Sin dibujo, `si no`. */
function centro(cuanto: Float32Array, desde: number, hasta: number, sino: number): number {
  let [suma, total] = [0, 0];
  for (let i = Math.max(0, Math.floor(desde)); i < Math.min(cuanto.length, hasta); i++) {
    const peso = cuanto[i] ** 2;
    suma += (i + 0.5) * peso;
    total += peso;
  }
  return total > 0 ? suma / total / cuanto.length : sino;
}

/**
 * Un vistazo a la imagen, en pequeño. Quien sube un retrato no va a decir dónde está la cara:
 * a lo ancho se busca la franja con más dibujo, que un fondo casi siempre es más liso que una
 * figura; a lo alto manda la forma de la imagen, que en una de cuerpo entero la cara está arriba
 * y en un busto, a media altura.
 */
export function mirar(p: Pixeles): Vistazo {
  const { data, width: w, height: h } = p;
  let huecos = 0;
  for (let q = 3; q < data.length; q += 4) if (data[q] < 40) huecos++;

  const L = luminancia(p);
  const dibujo = (x: number, y: number) => {
    const i = y * w + x;
    return Math.abs(L[i + 1] - L[i]) + Math.abs(L[i + w] - L[i]);
  };
  const columnas = new Float32Array(w);
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) columnas[x] += dibujo(x, y);
  // Tirando un poco al centro, que es donde suele estar.
  const foco = { x: 0.8 * centro(columnas, 0, w, 0.5) + 0.2 * 0.5, y: 0 };

  const suele = entre(0.46 - 0.22 * (h / w - 0.95), 0.2, 0.46);
  const filas = new Float32Array(h);
  const [izquierda, derecha] = [Math.max(0, Math.floor((foco.x - 0.17) * w)), Math.min(w - 1, (foco.x + 0.17) * w)];
  for (let y = 0; y < h - 1; y++) for (let x = izquierda; x < derecha; x++) filas[y] += dibujo(x, y);
  foco.y = (suele + centro(filas, (suele - 0.17) * h, (suele + 0.17) * h, suele)) / 2;
  return { transparente: huecos > w * h * 0.06, foco };
}

/** Cuántos píxeles hay de cada luz, en 256 escalones. */
function reparto(L: Float32Array): Uint32Array {
  const cuantos = new Uint32Array(256);
  for (let i = 0; i < L.length; i++) cuantos[Math.round(entre(L[i]) * 255)]++;
  return cuantos;
}

/** Estira la luz para que haya negros y blancos, salga la imagen lo oscura que salga. */
function nivelar(L: Float32Array, abajo = 0.02, arriba = 0.98): Float32Array {
  const cuantos = reparto(L);
  const corte = (parte: number) => {
    let suma = 0;
    for (let i = 0; i < 256; i++) {
      suma += cuantos[i];
      if (suma >= L.length * parte) return i / 255;
    }
    return 1;
  };
  const [n, b] = [corte(abajo), corte(arriba)];
  // Una imagen casi lisa no se estira: sólo se sacaría el ruido.
  const ancho = Math.max(0.25, b - n);
  const centro = (n + b) / 2;
  const desde = b - n < 0.25 ? centro - 0.125 : n;
  const sale = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) sale[i] = entre((L[i] - desde) / ancho);
  return sale;
}

/**
 * Reparte la luz: una imagen casi toda oscura gana medios tonos, y una casi toda clara, sombras.
 * `cuanto` va de 0, que no toca nada, a 1, que iguala del todo.
 */
function repartir(L: Float32Array, cuanto: number): Float32Array {
  const cuantos = reparto(L);
  const puesto = new Float32Array(256);
  let suma = 0;
  for (let i = 0; i < 256; i++) {
    puesto[i] = (suma + cuantos[i] / 2) / L.length;
    suma += cuantos[i];
  }
  const sale = new Float32Array(L.length);
  for (let i = 0; i < L.length; i++) sale[i] = L[i] + (puesto[Math.round(entre(L[i]) * 255)] - L[i]) * cuanto;
  return sale;
}

/** Los dos únicos colores que hay: los del tema Viñetas. */
const PAPEL = [237, 236, 231];
const NEGRO = [16, 16, 18];

export interface Tinta {
  /** Lo que mide un punto de la trama, en píxeles. */
  trama: number;
  /** Un mapa: va por debajo de todo lo demás, así que manda el papel y las sombras no se comen nada. */
  mapa?: boolean;
}

/**
 * A tinta: contornos a pluma, sombras macizas y trama de puntos en los medios tonos. Lo claro
 * se queda sin nada, que es el papel.
 */
export function* aTinta(p: Pixeles, { trama, mapa = false }: Tinta): Generator<void, void> {
  const { data, width: w, height: h } = p;
  const escala = Math.max(w, h) / 900;
  const luz = luminancia(p);
  yield;
  const nivelada = nivelar(luz);
  yield;
  const cruda = repartir(nivelada, mapa ? 0.8 : 0.42);
  yield;
  const lisa = yield* alisar(cruda, w, h, Math.max(2, Math.round((mapa ? 4 : 7) * escala)), 0.006);

  // Los contornos: donde un punto es más oscuro que lo que lo rodea, medido con lo que cambia
  // la luz por ahí. Un borde flojo en una zona tranquila es tan borde como uno fuerte.
  const fino = yield* desenfocar(lisa, w, h, Math.max(0.7, 1.15 * escala));
  const ancho = yield* desenfocar(lisa, w, h, Math.max(1.2, 2.6 * escala));
  const vecindad = Math.max(4, Math.round(Math.max(w, h) / 14));
  const lejos = yield* promediar(lisa, w, h, vecindad);
  const lejos2 = yield* promediar(lisa.map((v) => v * v), w, h, vecindad);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const agitado = Math.sqrt(Math.max(0, lejos2[i] - lejos[i] * lejos[i]));
      // Contraste local, para que la figura se despegue de un fondo parecido.
      let L = lisa[i] + 0.34 * (lisa[i] - lejos[i]);
      if (mapa) L = 0.3 + 0.78 * L;

      // Trama a cuarenta y cinco grados. Las densidades son pocas y planas, como en la imprenta.
      let tinta: number;
      if (L < 0.23) tinta = 1;
      else if (L > 0.78) tinta = 0;
      else {
        const nivel = L < 0.38 ? 0.62 : L < 0.54 ? 0.36 : L < 0.67 ? 0.17 : 0.07;
        const u = (x + y) / Math.SQRT2 / trama;
        const v = (x - y) / Math.SQRT2 / trama;
        const du = Math.abs(u - Math.round(u));
        const dv = Math.abs(v - Math.round(v));
        const borde = 0.55 / trama;
        if (nivel > 0.5) {
          // De la mitad para arriba, lo que se ve son los huecos.
          const r = Math.sqrt((1 - nivel) / Math.PI);
          tinta = escalon(r - borde, r + borde, Math.hypot(0.5 - du, 0.5 - dv));
        } else {
          const r = Math.sqrt(nivel / Math.PI);
          tinta = 1 - escalon(r - borde, r + borde, Math.hypot(du, dv));
        }
      }

      const surco = (ancho[i] - fino[i]) / (0.45 * agitado + 0.055);
      const linea = escalon(0.12, 0.36, surco);
      const q = i * 4;
      const a = data[q + 3] / 255;
      // Fuera de una figura recortada sólo queda su contorno. Dentro lleva su papel, para que
      // no se le vea lo de detrás.
      const t = a > 0.5 ? Math.max(tinta, linea) : linea;
      for (let c = 0; c < 3; c++) data[q + c] = PAPEL[c] + (NEGRO[c] - PAPEL[c]) * t;
      data[q + 3] = 255 * Math.max(a, linea);
    }
    if (y % TRAMO === 0) yield;
  }
}

/** Una tabla de azar fija: el mismo retrato sale siempre con el mismo cristal. */
const AZAR = (() => {
  const t = new Float32Array(65536);
  let q = 99;
  for (let i = 0; i < t.length; i++) {
    q = (Math.imul(q, 1664525) + 1013904223) >>> 0;
    t[i] = q / 4294967296;
  }
  return t;
})();

function ruido(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - i, y - j];
  const [u, v] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
  const en = (a: number, b: number) => AZAR[((a & 255) + (b & 255) * 256) & 65535];
  const arriba = en(i, j) * (1 - u) + en(i + 1, j) * u;
  const abajo = en(i, j + 1) * (1 - u) + en(i + 1, j + 1) * u;
  return arriba * (1 - v) + abajo * v;
}

function nubes(x: number, y: number, octavas: number): number {
  let [suma, peso, tope] = [0, 0.5, 0];
  for (let o = 0; o < octavas; o++) {
    suma += ruido(x * 2 ** o, y * 2 ** o) * peso;
    tope += peso;
    peso /= 2;
  }
  return suma / tope;
}

/** Lado de la muestra de aguas. Son manchas suaves: basta con calcularlas en pequeño. */
const AGUAS = 160;
let aguas: Float32Array | undefined;

/** Cómo deja pasar la luz un cristal soplado, en ese punto (de 0 a 1). */
function agua(u: number, v: number): number {
  if (!aguas) {
    aguas = new Float32Array(AGUAS * AGUAS);
    for (let j = 0; j < AGUAS; j++) {
      for (let i = 0; i < AGUAS; i++) {
        const [x, y] = [i / AGUAS, j / AGUAS];
        aguas[j * AGUAS + i] =
          0.46 * (nubes(x * 5 + 0.6 * ruido(x * 9, y * 9), y * 9, 4) - 0.4) + 0.12 * (ruido(x * 46, y * 15) - 0.5);
      }
    }
  }
  const [x, y] = [u * (AGUAS - 1), v * (AGUAS - 1)];
  const [i, j] = [Math.min(AGUAS - 2, Math.floor(x)), Math.min(AGUAS - 2, Math.floor(y))];
  const [fx, fy] = [x - i, y - j];
  const q = j * AGUAS + i;
  return (
    (aguas[q] * (1 - fx) + aguas[q + 1] * fx) * (1 - fy) +
    (aguas[q + AGUAS] * (1 - fx) + aguas[q + AGUAS + 1] * fx) * fy
  );
}

/** Los trozos de cristal que hay a cada lado de cada borde, y cuánto se tocan. */
function vecinos(de: Int32Array, w: number, h: number): Map<number, Map<number, number>> {
  const quienes = new Map<number, Map<number, number>>();
  const junta = (a: number, b: number) => {
    let m = quienes.get(a);
    if (!m) quienes.set(a, (m = new Map()));
    m.set(b, (m.get(b) ?? 0) + 1);
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x + 1 < w && de[i] !== de[i + 1]) { junta(de[i], de[i + 1]); junta(de[i + 1], de[i]); }
      if (y + 1 < h && de[i] !== de[i + w]) { junta(de[i], de[i + w]); junta(de[i + w], de[i]); }
    }
  }
  return quienes;
}

/** Los colores de la imagen, ya lisos, y lo que mide. */
interface Lisa { R: Float32Array; G: Float32Array; B: Float32Array; w: number; h: number }
interface Centro { x: number; y: number; r: number; g: number; b: number }

/** Se queda con los píxeles de alrededor que se le parecen más que al centro que los tenía. */
function llevarse(
  { R, G, B, w, h }: Lisa, m: Centro, c: number, lado: number, apretado: number, cerca: Float32Array, de: Int32Array,
) {
  const x0 = Math.max(0, Math.floor(m.x - lado * 2));
  const x1 = Math.min(w - 1, Math.ceil(m.x + lado * 2));
  const y0 = Math.max(0, Math.floor(m.y - lado * 2));
  const y1 = Math.min(h - 1, Math.ceil(m.y + lado * 2));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * w + x;
      const d =
        (R[i] - m.r) ** 2 + (G[i] - m.g) ** 2 + (B[i] - m.b) ** 2 +
        ((x - m.x) ** 2 + (y - m.y) ** 2) * apretado;
      if (d < cerca[i]) { cerca[i] = d; de[i] = c; }
    }
  }
}

/** Pone cada centro en medio de los suyos, con el color de los suyos. */
function centrar({ R, G, B, w }: Lisa, centro: Centro[], de: Int32Array) {
  const k = centro.length;
  const s = new Float64Array((k + 1) * 6);
  for (let i = 0; i < de.length; i++) {
    const c = de[i] * 6;
    s[c] += i % w;
    s[c + 1] += Math.floor(i / w);
    s[c + 2] += R[i];
    s[c + 3] += G[i];
    s[c + 4] += B[i];
    s[c + 5]++;
  }
  for (let c = 0; c < k; c++) {
    const q = c * 6;
    const t = s[q + 5];
    if (t) centro[c] = { x: s[q] / t, y: s[q + 1] / t, r: s[q + 2] / t, g: s[q + 3] / t, b: s[q + 4] / t };
  }
}

/** Una fila de cortes hechos a mano: cada punto del borde se va con la mayoría de los que tiene cerca. */
function votarFila(de: Int32Array, sale: Int32Array, y: number, w: number, ronda: number, saltos: number[]) {
  const quienes = new Int32Array(saltos.length);
  const cuantos = new Int32Array(saltos.length);
  for (let i = y * w + ronda; i < y * w + w - ronda; i++) {
    const c = de[i];
    if (de[i - ronda] === c && de[i + ronda] === c && de[i - ronda * w] === c && de[i + ronda * w] === c) continue;
    let distintos = 0;
    let mejor = c;
    let suyos = 0;
    for (const salto of saltos) {
      const v = de[i + salto];
      let q = 0;
      while (q < distintos && quienes[q] !== v) q++;
      if (q === distintos) { quienes[q] = v; cuantos[q] = 0; distintos++; }
      cuantos[q]++;
      if (v === c) suyos = cuantos[q];
    }
    for (let q = 0; q < distintos; q++) if (cuantos[q] > suyos) { mejor = quienes[q]; suyos = cuantos[q]; }
    sale[i] = mejor;
  }
}

/** Un canal de un píxel de cristal: `medio` es el de su trozo y `propio`, el que tenía. */
function colorear(
  medio: number, propio: number, gris: number, suyo: number, brillo: number, metal: number, sombra: number, canto: number,
): number {
  // El color del trozo, vivo, con la luz de lo que lleva pintado.
  const vivo = gris + (medio - gris) * 1.75;
  const cerca = suyo + (propio - suyo) * 1.75;
  const color = Math.max(0, 0.5 * vivo + 0.5 * cerca) * brillo + 0.03;
  // Lo más claro no llega a blanco: seguiría sin parecer cristal.
  const pasa = color < 0.62 ? color : 0.62 + 0.3 * (1 - Math.exp(-(color - 0.62) / 0.3));
  return entre(pasa * 255 * sombra * (1 - metal) + canto * metal, 0, 255);
}

/** Una fila de la vidriera acabada: el cristal con su luz, lo pintado encima y el plomo. */
function pintarFila(
  { data, width: w, height: h }: Pixeles, y: number, { R, G, B }: Lisa,
  trozo: { de: Int32Array; piezas: { r: number; g: number; b: number }[] },
  trazos: { ancho: Float32Array; fino: Float32Array }, plomos: Float32Array, lleno: number,
) {
  for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const q = i * 4;
    const c = trozo.piezas[trozo.de[i]];
    const gris = 0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
    const suyo = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
    const trazo = 1 - 0.62 * escalon(0.02, 0.09, trazos.ancho[i] - trazos.fino[i]);

    const u = x / w;
    const v = y / h;
    const lejos = Math.hypot(u - 0.5, ((v - 0.42) * h) / w);
    let luz = 0.8 + agua(u, v) + 0.3 * (1 - escalon(0, 0.8, lejos));
    if (ruido(u * 66 + 50, v * 66) > 0.965) luz += 0.16;
    const brillo = trazo * luz * 1.16;

    // El plomo, con su filo de luz.
    const m = plomos[i] / lleno;
    const metal = escalon(0.42, 0.6, m);
    const sombra = 1 - 0.42 * escalon(0.2, 0.44, m);
    const canto = 18 + 34 * escalon(0.86, 1, m);
    data[q] = colorear(c.r, R[i], gris, suyo, brillo, metal, sombra, canto);
    data[q + 1] = colorear(c.g, G[i], gris, suyo, brillo, metal, sombra, canto * 0.88);
    data[q + 2] = colorear(c.b, B[i], gris, suyo, brillo, metal, sombra, canto * 0.8);
    data[q + 3] = 255;
  }
}

export interface Cristal {
  /** Cuántos trozos de cristal, más o menos. */
  trozos: number;
  /** Lo gordo del plomo, en píxeles. */
  plomo: number;
}

/**
 * A cristal: se parte en trozos siguiendo sus colores, cada trozo se queda con el suyo y entre
 * uno y otro va el plomo. Encima, lo que hace el cristal con la luz: aguas, burbujas y el
 * brillo del centro. Los detalles no se cortan: se pintan sobre el cristal, que es como se
 * hacen las caras en una vidriera.
 */
export function* aCristal(p: Pixeles, { trozos, plomo }: Cristal): Generator<void, void> {
  const { data, width: w, height: h } = p;
  const n = w * h;
  const escala = Math.max(w, h) / 640;

  // Una imagen oscura se ilumina: es cristal, tiene luz detrás.
  const L = luminancia(p);
  yield;
  const luzBuena = repartir(nivelar(L, 0.01, 0.99), 0.34);
  yield;
  const r = Math.max(2, Math.round(7 * escala));
  const lisa = yield* alisar(luzBuena, w, h, r, 0.008);

  // Los colores, sin pinceladas ni grano, que son los que deciden por dónde se corta.
  const canales = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    const sube = entre(luzBuena[i] / Math.max(0.03, L[i]), 0.6, 2.4);
    for (let c = 0; c < 3; c++) canales[c][i] = entre((data[i * 4 + c] / 255) * sube);
  }
  yield;
  const R = yield* alisar(canales[0], w, h, r, 0.01);
  const G = yield* alisar(canales[1], w, h, r, 0.01);
  const B = yield* alisar(canales[2], w, h, r, 0.01);
  const colores: Lisa = { R, G, B, w, h };

  // ── En trozos (SLIC): el color manda más que la distancia ────────────────
  const lado = Math.sqrt(n / (trozos * 2.2));
  const columnas = Math.max(1, Math.round(w / lado));
  const filas = Math.max(1, Math.round(h / lado));
  /*
   * Los centros, muy descolocados, y uno de cada cinco se cae: si no, donde no hay dibujo sale un
   * panal. Las pocas vueltas de después también son por eso, que cada una los vuelve a ordenar.
   */
  const centro = Array.from({ length: columnas * filas }, (_, c) => c)
    .filter((c) => AZAR[c * 29 + 5] > 0.2 || columnas * filas < 6)
    .map((c) => {
      const [i, j] = [c % columnas, Math.floor(c / columnas)];
      const x = entre(((i + 0.5 + (AZAR[c * 7 + 1] - 0.5) * 1.5) * w) / columnas, 0, w - 1);
      const y = entre(((j + 0.5 + (AZAR[c * 13 + 3] - 0.5) * 1.5) * h) / filas, 0, h - 1);
      const q = Math.round(y) * w + Math.round(x);
      return { x, y, r: R[q], g: G[q], b: B[q] };
    });
  const k = centro.length;
  let de = new Int32Array(n).fill(k);
  const cerca = new Float32Array(n);
  /** Cuánto pesa la distancia frente al color. Más, trozos más redondos. */
  const apretado = (0.2 / lado) ** 2;
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    cerca.fill(Infinity);
    for (let c = 0; c < k; c++) {
      llevarse(colores, centro[c], c, lado, apretado, cerca, de);
      if (c % 6 === 0) yield;
    }
    centrar(colores, centro, de);
    yield;
  }

  // ── Los trozos sueltos de verdad, y el tamaño y el color de cada uno ─────
  const pieza = new Int32Array(n).fill(-1);
  const piezas: { t: number; r: number; g: number; b: number }[] = [];
  const pila = new Int32Array(n);
  for (let inicio = 0; inicio < n; inicio++) {
    if (pieza[inicio] >= 0) continue;
    const c = piezas.length;
    const m = { t: 0, r: 0, g: 0, b: 0 };
    let alto = 0;
    pila[alto++] = inicio;
    pieza[inicio] = c;
    while (alto > 0) {
      const i = pila[--alto];
      m.t++; m.r += R[i]; m.g += G[i]; m.b += B[i];
      const x = i % w;
      const prueba = (j: number) => {
        if (pieza[j] < 0 && de[j] === de[i]) { pieza[j] = c; pila[alto++] = j; }
      };
      if (x > 0) prueba(i - 1);
      if (x + 1 < w) prueba(i + 1);
      if (i >= w) prueba(i - w);
      if (i + w < n) prueba(i + w);
    }
    piezas.push({ t: m.t, r: m.r / m.t, g: m.g / m.t, b: m.b / m.t });
  }
  yield;

  // Lo pequeño se junta con lo de al lado: donde hay mucho detalle, lo llenaría todo de plomo.
  const jefe = piezas.map((_, i) => i);
  const quien = (c: number): number => { while (jefe[c] !== c) c = jefe[c] = jefe[jefe[c]]; return c; };
  const tocan = vecinos(pieza, w, h);
  const medio = n / trozos;
  const distinto = (a: number, b: number) =>
    Math.hypot(piezas[a].r - piezas[b].r, piezas[a].g - piezas[b].g, piezas[a].b - piezas[b].b);
  const unir = (a: number, b: number) => {
    const [x, y] = [piezas[a], piezas[b]];
    const t = x.t + y.t;
    piezas[b] = { t, r: (x.r * x.t + y.r * y.t) / t, g: (x.g * x.t + y.g * y.t) / t, b: (x.b * x.t + y.b * y.t) / t };
    jefe[a] = b;
    const suyos = tocan.get(b)!;
    for (const [c, largo] of tocan.get(a) ?? []) suyos.set(c, (suyos.get(c) ?? 0) + largo);
  };
  const alrededor = (c: number) => {
    const m = new Map<number, number>();
    for (const [v, largo] of tocan.get(c) ?? []) {
      const j = quien(v);
      if (j !== c) m.set(j, (m.get(j) ?? 0) + largo);
    }
    tocan.set(c, m);
    return m;
  };
  for (const [minimo, tope] of [[0.12, 9], [0.3, 6], [0.5, 4]]) {
    for (const c of piezas.map((_, i) => i).sort((a, b) => piezas[a].t - piezas[b].t)) {
      if (quien(c) !== c || piezas[c].t >= medio * minimo) continue;
      let mejor = -1;
      let nota = -1;
      for (const [v, largo] of alrededor(c)) {
        if (piezas[v].t > medio * tope) continue;
        const suya = largo / (0.05 + distinto(c, v));
        if (suya > nota) { nota = suya; mejor = v; }
      }
      if (mejor >= 0) unir(c, mejor);
    }
    yield;
  }
  for (let i = 0; i < n; i++) de[i] = quien(pieza[i]);
  yield;

  // Los cortes, a mano, y no a escalera de píxeles.
  const ronda = Math.max(2, Math.round(5 * escala));
  const saltos = Array.from({ length: 24 }, (_, a) => {
    const giro = (a * Math.PI) / 12;
    const lejos = a % 2 ? ronda : ronda * 0.6;
    return Math.round(Math.sin(giro) * lejos) * w + Math.round(Math.cos(giro) * lejos);
  });
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    const sale = de.slice();
    for (let y = ronda; y < h - ronda; y++) {
      votarFila(de, sale, y, w, ronda, saltos);
      if (y % TRAMO === 0) yield;
    }
    de = sale;
  }

  // ── El plomo: a qué distancia está cada píxel del trozo de al lado ───────
  const borde = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      borde[i] = (x + 1 < w && de[i] !== de[i + 1]) || (y + 1 < h && de[i] !== de[i + w]) ? 1 : 0;
    }
  }
  yield;
  const sigma = plomo * 0.62;
  const plomos = yield* desenfocar(borde, w, h, sigma);
  /** Lo que da un borde recto en el centro del plomo, para medir todos con la misma vara. */
  const lleno = 1 / (sigma * Math.sqrt(2 * Math.PI));

  // La grisalla: los trazos pintados a mano encima del cristal.
  const fino = yield* desenfocar(lisa, w, h, Math.max(0.8, 1.3 * escala));
  const ancho = yield* desenfocar(lisa, w, h, Math.max(1.4, 3.4 * escala));

  for (let y = 0; y < h; y++) {
    pintarFila(p, y, colores, { de, piezas }, { ancho, fino }, plomos, lleno);
    if (y % TRAMO === 0) yield;
  }
}
