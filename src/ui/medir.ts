import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type MutableRefObject } from 'react';

/**
 * Apunta en una caja lo que miden de alto algunas de sus partes, como variables de CSS.
 *
 * Hace falta donde algo va por encima de otra cosa —los mandos sobre el mapa, la barra sobre la
 * hoja— y lo de debajo tiene que contar con lo que le tapan. Las partes crecen y menguan: un
 * arma con dos formas de herir, los ajustes abiertos, un nombre en dos líneas.
 */
export function useAltos<T extends HTMLElement>(partes: Record<string, string>, cuando: unknown = null) {
  const caja = useRef<T>(null);
  const lista = useRef(partes);
  useLayoutEffect(() => {
    const c = caja.current;
    if (!c) return;
    const halladas = Object.entries(lista.current)
      .map(([variable, selector]) => [variable, c.querySelector<HTMLElement>(selector)] as const);
    const medir = () => {
      for (const [variable, parte] of halladas) c.style.setProperty(variable, `${parte?.offsetHeight ?? 0}px`);
    };
    medir();
    const ojo = new ResizeObserver(medir);
    for (const [, parte] of halladas) if (parte) ojo.observe(parte);
    return () => ojo.disconnect();
  }, [cuando]);
  return caja;
}

/** Lo ancha que es una caja respecto a lo alta. Hasta que se mide, `si no`. */
export function useProporcion<T extends Element>(sino: number): [MutableRefObject<T | null>, number] {
  const caja = useRef<T>(null) as MutableRefObject<T | null>;
  const [proporcion, setProporcion] = useState(sino);
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) setProporcion(Math.round((width / height) * 50) / 50);
    };
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(el);
    return () => ojo.disconnect();
  }, []);
  return [caja, proporcion];
}

/** Donde las secciones van abajo y todo se apila: móviles y tabletas. Lo mismo que en el CSS. */
export const ESTRECHO = '(max-width: 68rem)';
/** Un móvil de pie. */
export const EN_LA_MANO = '(max-width: 44rem) and (orientation: portrait)';
/** El móvil tumbado: sobra ancho y falta alto. */
export const TUMBADO = '(max-width: 68rem) and (max-height: 32rem) and (orientation: landscape)';
/** Un móvil bajo: caben la mitad de las cosas. */
export const BAJO = '(max-height: 45rem)';

/** Si la pantalla cumple una condición, para lo que no se puede resolver colocando con CSS. */
export function useMedia(consulta: string): boolean {
  const escuchar = useCallback((avisar: () => void) => {
    const m = window.matchMedia(consulta);
    m.addEventListener('change', avisar);
    return () => m.removeEventListener('change', avisar);
  }, [consulta]);
  return useSyncExternalStore(escuchar, () => window.matchMedia(consulta).matches);
}
