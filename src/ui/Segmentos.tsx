import type { ReactNode } from 'react';

/** Elegir una de pocas opciones, con todas a la vista. */
export function Segmentos<T extends string | number>({
  etiqueta,
  opciones,
  valor,
  onElegir,
}: {
  /** Lo que se está eligiendo, para quien lo oye en vez de verlo. */
  etiqueta: string;
  opciones: { valor: T; texto: ReactNode; titulo?: string }[];
  valor: T;
  onElegir: (v: T) => void;
}) {
  return (
    <div className="segmentos" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={o.valor === valor}
          title={o.titulo}
          onClick={() => onElegir(o.valor)}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}
