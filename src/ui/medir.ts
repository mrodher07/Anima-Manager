import { useLayoutEffect, useRef } from 'react';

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
