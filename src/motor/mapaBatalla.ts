/**
 * El campo de batalla: una imagen, una cuadrícula encima y una ficha por combatiente.
 *
 * Lo que hay aquí es sólo geometría —cuántas casillas caben, en cuál has soltado el dedo,
 * dónde empieza cada uno—. **No sabe nada de reglas**: ni cuánto se mueve alguien en un
 * asalto, ni si hay una pared en medio, ni si desde ahí llegas a atacar. Eso lo decide la
 * mesa mirando el mapa, igual que con una cuadrícula de papel y unas monedas encima.
 *
 * Las casillas se guardan en números de casilla, no en píxeles: así el mapa se ve igual en
 * un monitor de 27 pulgadas y en un móvil, y cambiar el tamaño de la ventana no descoloca
 * a nadie.
 */

/** Una posición en la cuadrícula. El origen es la esquina de arriba a la izquierda. */
export interface Casilla {
  x: number;
  y: number;
}

/** El mapa de un combate. Sin imagen es una cuadrícula pelada, que también sirve. */
export interface Mapa {
  /** Imagen de la galería. `null` = sólo la cuadrícula. */
  imagenId: string | null;
  /** Cuántas casillas de ancho. El alto sale de la proporción de la imagen. */
  columnas: number;
  /**
   * Lo que mide la imagen. Va aquí para que todos cuenten las mismas filas aunque a alguno
   * todavía no le haya llegado: sin esto, su mapa salía de otra proporción y las fichas no
   * estaban donde las veía el Director.
   */
  medidas?: { anchura: number; altura: number };
  /**
   * Cuánto mide una casilla, si la mesa lo ha decidido.
   *
   * Va sin valor por defecto **a propósito**: Ánima no usa cuadrícula, así que no hay un
   * número oficial que poner aquí. Sin él se cuenta en casillas, que no se lo inventa
   * nadie; con él se enseñan además los metros.
   */
  metrosPorCasilla?: number;
  /**
   * Casillas tapadas, como «x,y». Los jugadores no ven lo que hay debajo, ni las fichas
   * que estén dentro.
   */
  niebla?: string[];
  /** Casillas marcadas con un color: «x,y» → color. Lo que significa lo decide la mesa. */
  marcas?: Record<string, string>;
  /** Barriles, mesas, puertas… lo que haya en el suelo y no sea nadie. */
  elementos?: ElementoMapa[];
}

/**
 * Una cosa puesta en el mapa que no es un combatiente: un barril, una mesa, una puerta.
 *
 * **No tiene reglas.** No estorba el paso, no da cobertura y no bloquea la vista, porque
 * nada de eso lo dice el manual: Ánima no usa cuadrícula. Es un dibujo puesto encima para
 * que todos miren lo mismo, y lo que signifique lo dice la mesa.
 */
export interface ElementoMapa {
  id: string;
  x: number;
  y: number;
  nombre: string;
  /** Un emoji. Es lo que traen los de la lista de siempre. */
  icono?: string;
  /** O una imagen de la galería, para lo que la mesa quiera dibujar a su manera. */
  imagenId?: string | null;
  /** Cuántas casillas ocupa. Una mesa larga son 2×1. */
  ancho?: number;
  alto?: number;
  /**
   * La cosa propia de la mesa de la que sale, por su nombre, si sale de una. Es lo que
   * permite enseñar su ficha —Entereza, Presencia, lo que la mesa le haya puesto— al
   * pulsarla, y que si el máster la corrige se corrija en todos los mapas.
   */
  plantilla?: string;
  /**
   * Su ficha, copiada de la plantilla. Viaja **dentro del combate** para que la pantalla
   * de un jugador la tenga ya —el combate lo consulta cada pocos segundos; el contenido
   * propio de la campaña le llega mucho más despacio— y la pantalla del máster la mantiene
   * al día si corrige la plantilla.
   */
  ficha?: FichaDeCosa;
  /** Esta en concreto, no todas las de su tipo: un barril roto no rompe los demás. */
  roto?: boolean;
  /** Lo que haya que apuntar de esta: «ya está vacío», «la abrió Zhaira». */
  notas?: string;
}

/** Lo que se ve de una cosa al pulsarla. Ningún valor se calcula: es su ficha y ya. */
export interface FichaDeCosa {
  entereza?: number;
  presencia?: number;
  caracteristicas?: { nombre: string; valor: string }[];
  descripcion?: string;
  /** Sus datos son sólo del máster. Si es así, **no viajan**: no hay nada que espiar. */
  secreta?: boolean;
}

/** Lo que trae una cosa del contenido propio, en la forma en que la escribe la mesa. */
export interface DatosDeCosa {
  entereza?: number;
  presencia?: number;
  caracteristicas?: { nombre: string; valor: string }[];
  descripcion?: string;
  oculta?: string;
}

/**
 * La ficha que se pone en el mapa a partir de la cosa que hizo la mesa.
 *
 * Si es secreta se manda **sólo la marca**, no los datos con una bandera de «no lo
 * enseñes»: el combate lo puede leer cualquiera de la mesa, y esconder en la pantalla algo
 * que sí ha llegado al aparato del jugador no es esconderlo. Tampoco se copian los valores
 * vacíos ni las características sin nombre ni valor: son huecos del formulario.
 */
export function fichaParaElMapa(c: DatosDeCosa): FichaDeCosa {
  if (c.oculta === 'Sí') return { secreta: true };
  const f: FichaDeCosa = {};
  if (c.entereza) f.entereza = c.entereza;
  if (c.presencia) f.presencia = c.presencia;
  const caracteristicas = (c.caracteristicas ?? []).filter((x) => x.nombre.trim() || x.valor.trim());
  if (caracteristicas.length) f.caracteristicas = caracteristicas;
  if (c.descripcion?.trim()) f.descripcion = c.descripcion;
  return f;
}

/** Lo que se elige en la paleta antes de pulsar en el mapa. */
export interface CosaParaPoner {
  nombre: string;
  icono?: string;
  imagenId?: string | null;
  plantilla?: string;
  ficha?: FichaDeCosa;
}

/**
 * La cosa que queda en el suelo al pulsar en una casilla.
 *
 * Si es grande y se pulsa junto al borde se corre hacia dentro en vez de salirse: pulsar
 * en la última columna con una mesa de 3×1 es pedir la mesa ahí, no media mesa.
 */
export function nuevaCosa(
  id: string,
  cosa: CosaParaPoner,
  en: Casilla,
  tamano: { ancho: number; alto: number },
  columnas: number,
  filas: number,
): ElementoMapa {
  const ancho = Math.max(1, Math.min(columnas, Math.round(tamano.ancho) || 1));
  const alto = Math.max(1, Math.min(filas, Math.round(tamano.alto) || 1));
  const e: ElementoMapa = {
    id,
    x: Math.max(0, Math.min(en.x, columnas - ancho)),
    y: Math.max(0, Math.min(en.y, filas - alto)),
    nombre: cosa.nombre,
    imagenId: cosa.imagenId ?? null,
    ancho,
    alto,
  };
  if (cosa.icono) e.icono = cosa.icono;
  if (cosa.plantilla) e.plantilla = cosa.plantilla;
  if (cosa.ficha) e.ficha = cosa.ficha;
  return e;
}

/**
 * Las cosas puestas cuya plantilla ha cambiado desde que se pusieron, ya corregidas.
 *
 * Devuelve **la misma lista** si no hay nada que corregir, para que mirarla no provoque
 * una escritura. Las que no salen de una plantilla, o cuya plantilla ya no existe, se
 * quedan como estaban: lo que se vio en la mesa no se borra por borrar la plantilla.
 */
export function alDiaConPlantillas(
  elementos: ElementoMapa[] | undefined,
  plantillas: (DatosDeCosa & { cosa: string; imagenId?: string | null; icono?: string })[],
): ElementoMapa[] {
  const lista = elementos ?? [];
  let cambia = false;
  const nuevos = lista.map((e) => {
    const p = e.plantilla ? plantillas.find((x) => x.cosa === e.plantilla) : undefined;
    if (!p) return e;
    const ficha = fichaParaElMapa(p);
    const imagenId = p.imagenId ?? null;
    const icono = p.icono || undefined;
    if (
      JSON.stringify(ficha) === JSON.stringify(e.ficha ?? {}) &&
      imagenId === (e.imagenId ?? null) &&
      icono === e.icono
    ) return e;
    cambia = true;
    const corregido: ElementoMapa = { ...e, ficha, imagenId };
    if (icono) corregido.icono = icono; else delete corregido.icono;
    return corregido;
  });
  return cambia ? nuevos : lista;
}

/** Cambia algo de una cosa ya puesta: romperla, apuntarle algo. */
export function cambiarElemento(
  elementos: ElementoMapa[] | undefined,
  id: string,
  cambios: Partial<Pick<ElementoMapa, 'roto' | 'notas'>>,
): ElementoMapa[] {
  return (elementos ?? []).map((e) => (e.id === id ? { ...e, ...cambios } : e));
}

/**
 * Lo que se suele poner en un mapa, para no tener que buscar una imagen cada vez.
 *
 * Son emoji a propósito: no hay que subir nada, funcionan sin conexión y se ven igual en
 * cualquier aparato. Quien quiera un barril dibujado a mano lo sube a la Galería y lo elige.
 */
export const ELEMENTOS_DE_SIEMPRE = [
  { icono: '🛢️', nombre: 'Barril' },
  { icono: '📦', nombre: 'Caja' },
  { icono: '🪵', nombre: 'Tronco' },
  { icono: '🪨', nombre: 'Roca' },
  { icono: '🌳', nombre: 'Árbol' },
  { icono: '🔥', nombre: 'Fuego' },
  { icono: '🚪', nombre: 'Puerta' },
  { icono: '🪑', nombre: 'Silla' },
  { icono: '🛏️', nombre: 'Cama' },
  { icono: '⚱️', nombre: 'Urna' },
  { icono: '💰', nombre: 'Tesoro' },
  { icono: '🕯️', nombre: 'Vela' },
  { icono: '🩸', nombre: 'Sangre' },
  { icono: '💧', nombre: 'Agua' },
  { icono: '🕳️', nombre: 'Agujero' },
  { icono: '⬛', nombre: 'Muro' },
] as const;

/** Las casillas que ocupa un elemento, para saber si se ha pinchado encima. */
export function casillasDe(e: ElementoMapa): Casilla[] {
  const casillas: Casilla[] = [];
  for (let dx = 0; dx < Math.max(1, e.ancho ?? 1); dx++) {
    for (let dy = 0; dy < Math.max(1, e.alto ?? 1); dy++) {
      casillas.push({ x: e.x + dx, y: e.y + dy });
    }
  }
  return casillas;
}

/** El elemento que hay en una casilla, si hay alguno. El último puesto gana. */
export function elementoEn(
  elementos: ElementoMapa[] | undefined,
  x: number,
  y: number,
): ElementoMapa | undefined {
  return [...(elementos ?? [])].reverse().find((e) =>
    casillasDe(e).some((c) => c.x === x && c.y === y),
  );
}

/** Quita un elemento del mapa. Si no está, la lista se queda como estaba. */
export function quitarElemento(
  elementos: ElementoMapa[] | undefined,
  id: string,
): ElementoMapa[] {
  return (elementos ?? []).filter((e) => e.id !== id);
}

/** Lleva un elemento a otra casilla. */
export function moverElemento(
  elementos: ElementoMapa[] | undefined,
  id: string,
  destino: Casilla,
): ElementoMapa[] {
  return (elementos ?? []).map((e) => (e.id === id ? { ...e, ...destino } : e));
}

/**
 * Mete dentro del tablero a los elementos que se hayan quedado fuera.
 *
 * Pasa al reducir las casillas de ancho: un barril puesto en la columna 19 de un mapa de 20
 * se queda pintado en el aire cuando el mapa pasa a tener 16. Lo mismo que se hace con las
 * fichas, y por lo mismo: una cosa que no se ve no se puede quitar.
 *
 * Devuelve **la misma lista** si no había nada que recolocar, para no provocar una escritura
 * —y un repintado— cada vez que se mira.
 */
export function dentroDelMapa(
  elementos: ElementoMapa[] | undefined,
  columnas: number,
  filas: number,
): ElementoMapa[] {
  const lista = elementos ?? [];
  let cambia = false;
  const metidos = lista.map((e) => {
    const x = Math.max(0, Math.min(columnas - Math.max(1, e.ancho ?? 1), e.x));
    const y = Math.max(0, Math.min(filas - Math.max(1, e.alto ?? 1), e.y));
    if (x === e.x && y === e.y) return e;
    cambia = true;
    return { ...e, x, y };
  });
  return cambia ? metidos : lista;
}

/** La clave con la que se guarda una casilla. */
export function clave(x: number, y: number): string {
  return `${x},${y}`;
}

/** Los colores con los que se puede marcar. Lo que quiera decir cada uno, lo dice la mesa. */
export const COLORES_MARCA = [
  { id: 'rojo', nombre: 'Rojo', css: '#c0392b' },
  { id: 'azul', nombre: 'Azul', css: '#2e6fb7' },
  { id: 'verde', nombre: 'Verde', css: '#3d8b52' },
  { id: 'ambar', nombre: 'Ámbar', css: '#c9922b' },
] as const;

/**
 * Cuántas casillas hay de una a otra.
 *
 * Se cuentan las diagonales como una, que es como cuenta cualquiera cuando mira un tablero
 * y va diciendo «una, dos, tres». **Ánima no tiene reglas de cuadrícula**, así que esto no
 * es una regla del manual sino una cuenta: la aplicación dice cuántas casillas hay y qué
 * significa eso —si llegas, si te cuesta un asalto— lo decide la mesa.
 */
export function distancia(a: Casilla, b: Casilla): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/** «3 casillas», y los metros al lado si la mesa ha dicho cuánto mide una. */
export function describeDistancia(casillas: number, metrosPorCasilla?: number): string {
  const cuenta = `${casillas} ${casillas === 1 ? 'casilla' : 'casillas'}`;
  if (!metrosPorCasilla || metrosPorCasilla <= 0) return cuenta;
  const metros = casillas * metrosPorCasilla;
  // Sin decimales cuando son redondos: «6 m» se lee mejor que «6,0 m».
  const texto = Number.isInteger(metros) ? String(metros) : metros.toFixed(1).replace('.', ',');
  return `${cuenta} · ${texto} m`;
}

/**
 * Las casillas de una línea entre dos, para pintar el rastro de un movimiento.
 *
 * Va en diagonal mientras pueda y luego recto, que es el camino que hace cualquiera con el
 * dedo sobre un tablero.
 */
export function camino(a: Casilla, b: Casilla): Casilla[] {
  const pasos: Casilla[] = [];
  let { x, y } = a;
  while (x !== b.x || y !== b.y) {
    x += Math.sign(b.x - x);
    y += Math.sign(b.y - y);
    pasos.push({ x, y });
  }
  return pasos;
}

/** Añade o quita una casilla de un conjunto guardado como lista de claves. */
export function alternar(claves: string[] | undefined, x: number, y: number): string[] {
  const k = clave(x, y);
  const actuales = claves ?? [];
  return actuales.includes(k) ? actuales.filter((c) => c !== k) : [...actuales, k];
}

export const COLUMNAS_POR_DEFECTO = 20;
/** Menos de 4 no es una cuadrícula y más de 60 son casillas donde no cabe un dedo. */
export const COLUMNAS_MINIMAS = 4;
export const COLUMNAS_MAXIMAS = 60;

export const MAPA_VACIO: Mapa = { imagenId: null, columnas: COLUMNAS_POR_DEFECTO };

export function columnasValidas(n: number): number {
  if (!Number.isFinite(n)) return COLUMNAS_POR_DEFECTO;
  return Math.max(COLUMNAS_MINIMAS, Math.min(COLUMNAS_MAXIMAS, Math.round(n)));
}

/**
 * Cuántas filas caben, para que las casillas salgan cuadradas.
 *
 * Si no se sabe lo que mide la imagen —todavía no ha cargado, o no hay— se usa una
 * proporción de 16:9, que es la de la mayoría de los mapas y la de casi cualquier pantalla.
 */
export function filasDe(columnas: number, anchura?: number, altura?: number): number {
  const proporcion = anchura && altura ? altura / anchura : 9 / 16;
  return Math.max(1, Math.round(columnas * proporcion));
}

/**
 * En qué casilla cae un punto, dado como fracción del mapa (0 a 1).
 *
 * Se recorta a la cuadrícula en vez de dejar salirse: al arrastrar con el dedo es normal
 * pasarse del borde, y que la ficha desaparezca del mapa por eso sería una tontería.
 */
export function casillaDesde(
  fraccionX: number,
  fraccionY: number,
  columnas: number,
  filas: number,
): Casilla {
  const dentro = (v: number, tope: number) =>
    Math.max(0, Math.min(tope - 1, Math.floor((Number.isFinite(v) ? v : 0) * tope)));
  return { x: dentro(fraccionX, columnas), y: dentro(fraccionY, filas) };
}

/** Los combatientes tal y como los necesita el mapa. */
export interface EnElMapa {
  id: string;
  tipo: 'personaje' | 'enemigo';
  x?: number;
  y?: number;
}

/**
 * Coloca a quien todavía no tenga sitio: los jugadores pegados al borde izquierdo y los
 * enemigos al derecho, que es como se empieza una escaramuza en una mesa de verdad.
 *
 * A quien ya esté puesto no se le toca. Si no cabe todo en una columna se sigue por la de
 * al lado, hacia dentro: apilar dos fichas en la misma casilla al empezar sería empezar ya
 * con trabajo.
 */
export function colocacionInicial<T extends EnElMapa>(
  combatientes: T[],
  columnas: number,
  filas: number,
): Map<string, Casilla> {
  const puestas = new Map<string, Casilla>();
  const ocupadas = new Set<string>();
  for (const c of combatientes) {
    if (c.x !== undefined && c.y !== undefined) ocupadas.add(`${c.x},${c.y}`);
  }

  const libre = (x: number, y: number) => !ocupadas.has(`${x},${y}`);

  for (const c of combatientes) {
    if (c.x !== undefined && c.y !== undefined) continue;
    const haciaDentro = c.tipo === 'enemigo' ? -1 : 1;
    const desde = c.tipo === 'enemigo' ? columnas - 1 : 0;

    let puesta: Casilla | null = null;
    // Se recorre columna a columna hacia el centro, y dentro de cada una de arriba abajo.
    for (let paso = 0; paso < columnas && !puesta; paso++) {
      const x = desde + paso * haciaDentro;
      if (x < 0 || x >= columnas) break;
      for (let y = 0; y < filas; y++) {
        if (libre(x, y)) { puesta = { x, y }; break; }
      }
    }
    // Con el mapa lleno se apila en el origen antes que dejar a alguien fuera.
    const sitio = puesta ?? { x: desde, y: 0 };
    puestas.set(c.id, sitio);
    ocupadas.add(`${sitio.x},${sitio.y}`);
  }
  return puestas;
}
