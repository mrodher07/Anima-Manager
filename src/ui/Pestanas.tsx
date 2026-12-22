import { useLayoutEffect, useRef } from 'react';

export interface Pestana {
  id: string;
  texto: string;
}

/**
 * Las partes de una pantalla. En un móvil no caben todas y la fila se desliza con el dedo, así
 * que la que está abierta se trae siempre a la vista.
 */
export function Pestanas({
  etiqueta,
  pestanas,
  actual,
  onElegir,
  menores = false,
}: {
  /** De qué son, para quien usa un lector de pantalla. */
  etiqueta: string;
  pestanas: readonly Pestana[];
  actual: string;
  onElegir: (id: string) => void;
  /** Más pequeñas y siempre arriba al bajar: las de dentro de otra pestaña. */
  menores?: boolean;
}) {
  const fila = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const caja = fila.current;
    const abierta = caja?.querySelector<HTMLElement>('[aria-current]');
    if (caja && abierta) caja.scrollLeft = abierta.offsetLeft - (caja.clientWidth - abierta.offsetWidth) / 2;
  }, [actual, pestanas.length]);

  return (
    <nav ref={fila} className={menores ? 'indice' : 'pestanas'} aria-label={etiqueta}>
      {pestanas.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-current={p.id === actual ? 'page' : undefined}
          onClick={() => onElegir(p.id)}
        >
          {p.texto}
        </button>
      ))}
    </nav>
  );
}
