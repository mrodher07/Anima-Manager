import { useEffect, useState } from 'react';
import { obtenerImagen } from '../almacen/imagenes';
import { cliente } from '../nube/supabase';
import { imagenRemota } from '../nube/imagenesNube';

export interface ImagenLista {
  url: string;
  anchura: number;
  altura: number;
  /** De este aparato, o prestada de la nube con un enlace que caduca. */
  local: boolean;
}

interface Entrada {
  /** Sin valor mientras llega; `null` si no existe o no se puede ver. */
  lista?: ImagenLista | null;
  usos: number;
  /** A quién hay que decirle que ya está. */
  oyentes: Set<() => void>;
  intentos: number;
  reintento?: ReturnType<typeof setTimeout>;
  /** La cuenta atrás para soltarla cuando ya no la enseña nadie. */
  adios?: ReturnType<typeof setTimeout>;
}

/** Lo que se espera antes de soltar una imagen que nadie enseña: volver atrás no la recarga. */
const GRACIA = 30_000;
/** El retrato de quien se acaba de unir puede no haber llegado todavía al servidor. */
const REINTENTOS = 6;
const CADA_REINTENTO = 10_000;

const entradas = new Map<string, Entrada>();

async function buscar(id: string): Promise<ImagenLista | null> {
  const img = await obtenerImagen(id);
  if (img) {
    return { url: URL.createObjectURL(img.datos), anchura: img.anchura, altura: img.altura, local: true };
  }
  // Puede ser de otro de la mesa: el retrato de un compañero o el mapa del máster.
  const supa = cliente();
  const remota = supa ? await imagenRemota(supa, id) : null;
  return remota ? { ...remota, local: false } : null;
}

function pedir(id: string, e: Entrada) {
  void buscar(id).catch(() => null).then((img) => {
    if (entradas.get(id) !== e) {
      if (img?.local) URL.revokeObjectURL(img.url);
      return;
    }
    e.lista = img;
    for (const avisar of e.oyentes) avisar();
    if (!img && cliente() && e.intentos < REINTENTOS) {
      e.intentos++;
      e.reintento = setTimeout(() => pedir(id, e), CADA_REINTENTO);
    }
  });
}

function coger(id: string, avisar: () => void) {
  let e = entradas.get(id);
  if (!e) {
    e = { usos: 0, oyentes: new Set(), intentos: 0 };
    entradas.set(id, e);
    pedir(id, e);
  }
  clearTimeout(e.adios);
  e.usos++;
  e.oyentes.add(avisar);
}

function soltar(id: string, avisar: () => void) {
  const e = entradas.get(id);
  if (!e) return;
  e.usos--;
  e.oyentes.delete(avisar);
  if (e.usos > 0) return;
  clearTimeout(e.reintento);
  if (e.lista === null) {
    // Lo que no estaba no se recuerda: puede llegar en la próxima sincronización.
    entradas.delete(id);
    return;
  }
  e.adios = setTimeout(() => {
    if (entradas.get(id) === e) entradas.delete(id);
    if (e.lista?.local) URL.revokeObjectURL(e.lista.url);
  }, GRACIA);
}

/**
 * Las imágenes con esos identificadores, según van llegando. La misma imagen en diez sitios
 * se lee una vez, y se suelta cuando deja de usarse en todos.
 *
 * En el mapa: sin entrada, está llegando; `null`, no existe.
 */
export function useImagenes(ids: (string | null | undefined)[]): Map<string, ImagenLista | null> {
  const clave = [...new Set(ids.filter((x): x is string => Boolean(x)))].sort().join('|');
  const [, repintar] = useState(0);

  useEffect(() => {
    if (!clave) return;
    const avisar = () => repintar((n) => n + 1);
    const cogidas = clave.split('|');
    for (const id of cogidas) coger(id, avisar);
    avisar();
    return () => { for (const id of cogidas) soltar(id, avisar); };
  }, [clave]);

  const listas = new Map<string, ImagenLista | null>();
  for (const id of clave ? clave.split('|') : []) {
    const e = entradas.get(id);
    if (e?.lista !== undefined) listas.set(id, e.lista);
  }
  return listas;
}

/** Una sola. Sin valor mientras llega; `null` si no hay. */
export function useImagen(id: string | null | undefined): ImagenLista | null | undefined {
  const listas = useImagenes([id]);
  return id ? listas.get(id) : null;
}
