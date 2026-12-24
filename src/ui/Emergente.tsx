import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

/**
 * Lo que hace falta para que algo abierto se cierre como se espera: al tocar fuera y con Escape.
 * Devuelve lo que hay que ponerle a la caja que lo contiene, con su botón dentro.
 */
export function useSeCierra<T extends HTMLElement>(abierto: boolean, cerrar: () => void) {
  const caja = useRef<T>(null);
  const alCerrar = useRef(cerrar);
  alCerrar.current = cerrar;

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) alCerrar.current();
    };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (!abierto || e.key !== 'Escape') return;
    e.stopPropagation();
    cerrar();
    caja.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus();
  };

  return { ref: caja, onKeyDown };
}

/** Un botón y lo que sale al pulsarlo: unos campos, una lista, el registro. */
export function Emergente({
  boton,
  etiqueta,
  clase = '',
  claseDelBoton,
  titulo,
  children,
}: {
  boton: ReactNode;
  /** Lo que lee un lector de pantalla cuando el botón es sólo un icono. */
  etiqueta?: string;
  /** La de la caja que lo contiene todo. */
  clase?: string;
  claseDelBoton?: string;
  /** Cómo se llama lo que se abre. */
  titulo: string;
  children: ReactNode | ((cerrar: () => void) => ReactNode);
}) {
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);
  const caja = useSeCierra<HTMLDivElement>(abierto, cerrar);
  return (
    <div className={`emergente ${clase}`} {...caja}>
      <button
        type="button"
        className={claseDelBoton ?? 'accion'}
        aria-expanded={abierto}
        aria-label={etiqueta}
        title={etiqueta}
        onClick={() => setAbierto((a) => !a)}
      >
        {boton}
      </button>
      {abierto && (
        <div className="emergente-hoja" role="group" aria-label={titulo}>
          {typeof children === 'function' ? children(cerrar) : children}
        </div>
      )}
    </div>
  );
}
