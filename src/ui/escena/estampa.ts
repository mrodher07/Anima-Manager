import { useEffect, useState } from 'react';
import { obtenerImagen } from '../../almacen/imagenes';
import { useImagen, type ImagenLista } from '../imagenes';
import { aCristal, aTinta, mirar, type Pixeles, type Vistazo } from './recetas';

/*
 * Las imágenes de la mesa, con la técnica de cada estilo.
 *
 * Los retratos, los enemigos y los mapas son los que sube la gente: de cualquier forma, tamaño y
 * estilo. Nunca se toca la guardada; se hace una copia al enseñarla y se recuerda mientras dure
 * la sesión. Mientras se hace, o si no se puede, sale la suya.
 */

export type Receta =
  /** Tal cual. Sólo se le echa un vistazo, para saber colocarla. */
  | 'color'
  /** A tinta, entera y en grande. */
  | 'tinta'
  /** A tinta, la cara en pequeño. */
  | 'tinta-cara'
  | 'tinta-mapa'
  /** En cristal, la cara en grande. */
  | 'cristal'
  | 'cristal-cara';

export interface Estampa extends Vistazo {
  url: string;
  anchura: number;
  altura: number;
  /** Si ya es la buena. Si no, es la original, que entretanto se disfraza con un filtro. */
  hecha: boolean;
}

type Guardada = Omit<Estampa, 'hecha'>;

/** Sin valor, haciéndose. `null`, no se ha podido. */
const hechas = new Map<string, { lista?: Guardada | null; oyentes: Set<() => void> }>();

/** Lo que se trabaja seguido antes de dejar pasar a la pantalla, en milisegundos. */
const RATO = 9;
/** Un mensaje a uno mismo llega en cuanto la pantalla se ha puesto al día; un reloj a cero espera de más. */
const respiro = () => new Promise<void>((ok) => {
  const { port1, port2 } = new MessageChannel();
  port1.onmessage = () => { port1.close(); ok(); };
  port2.postMessage(null);
});

async function aRatos(obra: Generator<void, void>): Promise<void> {
  let desde = performance.now();
  while (!obra.next().done) {
    if (performance.now() - desde < RATO) continue;
    await respiro();
    desde = performance.now();
  }
}

/** Un móvil enseña lo mismo en menos píxeles, y le cuesta más hacerlo. */
const enPequeno = () => window.matchMedia('(max-width: 44rem)').matches;

function lienzoDe(anchura: number, altura: number) {
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(anchura));
  lienzo.height = Math.max(1, Math.round(altura));
  const pincel = lienzo.getContext('2d', { willReadFrequently: true });
  if (!pincel) throw new Error('El navegador no ha dejado procesar la imagen.');
  pincel.imageSmoothingQuality = 'high';
  return { lienzo, pincel };
}

function vistazoA(mapa: ImageBitmap): Vistazo {
  const escala = 72 / Math.max(mapa.width, mapa.height);
  const { lienzo, pincel } = lienzoDe(mapa.width * escala, mapa.height * escala);
  pincel.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
  return mirar(pincel.getImageData(0, 0, lienzo.width, lienzo.height));
}

/** El cuadrado de la imagen que se enseña cuando sólo cabe la cara. */
function recorte({ width: w, height: h }: ImageBitmap, { x, y }: Vistazo['foco']): [number, number, number, number] {
  const lado = Math.min(w, h);
  const donde = (foco: number, largo: number) => Math.min(largo - lado, Math.max(0, foco * largo - lado * 0.48));
  return [donde(x, w), donde(y, h), lado, lado];
}

async function hacer(id: string, original: ImagenLista, receta: Receta): Promise<Guardada> {
  // De este aparato, del almacén: leer una dirección `blob:` no se permite en el escritorio.
  const datos = original.local
    ? (await obtenerImagen(id))?.datos
    : await fetch(original.url).then((r) => (r.ok ? r.blob() : undefined));
  if (!datos) throw new Error('La imagen ya no está.');
  const mapa = await createImageBitmap(datos);
  try {
    const vistazo = vistazoA(mapa);
    if (receta === 'color') {
      return { ...vistazo, url: URL.createObjectURL(datos), anchura: mapa.width, altura: mapa.height };
    }

    const chico = enPequeno();
    let zona: [number, number, number, number] = [0, 0, mapa.width, mapa.height];
    let [anchura, altura] = [mapa.width, mapa.height];
    if (receta === 'tinta' || receta === 'tinta-mapa') {
      const lado = receta === 'tinta-mapa' ? (chico ? 1200 : 1600) : chico ? 800 : 1100;
      // Un retrato pequeño se agranda: si no, la trama saldría gordísima.
      const escala = Math.min(receta === 'tinta' ? 3 : 1, lado / Math.max(anchura, altura));
      [anchura, altura] = [anchura * escala, altura * escala];
    } else {
      zona = recorte(mapa, vistazo.foco);
      anchura = altura = receta === 'cristal' ? (chico ? 380 : 460) : receta === 'cristal-cara' ? (chico ? 176 : 224) : 280;
    }

    const { lienzo, pincel } = lienzoDe(anchura, altura);
    if (receta.startsWith('cristal') && vistazo.transparente) {
      // Detrás de una figura recortada también hay cristal.
      pincel.fillStyle = '#1d47a0';
      pincel.fillRect(0, 0, lienzo.width, lienzo.height);
    }
    pincel.drawImage(mapa, ...zona, 0, 0, lienzo.width, lienzo.height);
    const imagen = pincel.getImageData(0, 0, lienzo.width, lienzo.height);
    await aRatos(OBRAS[receta](imagen));
    pincel.putImageData(imagen, 0, 0);
    const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/webp', 0.92));
    if (!blob) throw new Error('No se ha podido guardar la copia.');
    return { ...vistazo, url: URL.createObjectURL(blob), anchura: lienzo.width, altura: lienzo.height };
  } finally {
    mapa.close();
  }
}

const OBRAS: Record<Exclude<Receta, 'color'>, (p: Pixeles) => Generator<void, void>> = {
  tinta: (p) => aTinta(p, { trama: Math.max(5, Math.max(p.width, p.height) / 128) }),
  'tinta-cara': (p) => aTinta(p, { trama: 5.4 }),
  'tinta-mapa': (p) => aTinta(p, { trama: 6.4, mapa: true }),
  cristal: (p) => aCristal(p, { trozos: 62, plomo: p.width / 110 }),
  'cristal-cara': (p) => aCristal(p, { trozos: 30, plomo: p.width / 75 }),
};

/** De una en una, y en el orden en que se piden: todas a la vez tardarían lo mismo y molestarían más. */
let cola: Promise<unknown> = Promise.resolve();

function pedir(clave: string, id: string, original: ImagenLista, receta: Receta) {
  const e = { oyentes: new Set<() => void>() } as { lista?: Guardada | null; oyentes: Set<() => void> };
  hechas.set(clave, e);
  const trabajo = () => hacer(id, original, receta).catch(() => null).then((lista) => {
    e.lista = lista;
    for (const avisar of e.oyentes) avisar();
  });
  // Echar un vistazo no cuesta nada: no espera a nadie.
  if (receta === 'color') void trabajo();
  else cola = cola.then(trabajo);
}

/**
 * Una imagen de la mesa pasada a la técnica que se pida. Sin valor mientras llega; `null` si no
 * hay. Se pinta antes la original que nada, y se cambia en cuanto está la buena.
 */
export function useEstampa(id: string | null | undefined, receta: Receta): Estampa | null | undefined {
  const [, repintar] = useState(0);
  const clave = id ? `${receta}|${id}` : null;
  const lista = clave ? hechas.get(clave)?.lista : undefined;
  // Con la copia hecha, la original ya no hace falta.
  const original = useImagen(lista ? null : id);

  useEffect(() => {
    if (!clave || !id || !original || lista) return;
    if (!hechas.has(clave)) pedir(clave, id, original, receta);
    const e = hechas.get(clave);
    const avisar = () => repintar((n) => n + 1);
    e?.oyentes.add(avisar);
    return () => { e?.oyentes.delete(avisar); };
  }, [clave, id, original, lista, receta]);

  if (!id) return null;
  if (lista) return { ...lista, hecha: true };
  if (!original) return original;
  return { ...original, transparente: false, foco: { x: 0.5, y: 0.36 }, hecha: false };
}
