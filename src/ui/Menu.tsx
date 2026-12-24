import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icono, type NombreIcono } from './Icono';

export interface OpcionMenu {
  texto: ReactNode;
  descripcion?: ReactNode;
  icono?: NombreIcono;
  /** La que está puesta ahora mismo. */
  actual?: boolean;
  peligro?: boolean;
  deshabilitada?: boolean;
  onElegir: () => void;
}

/** El nombre de un grupo de opciones, cuando la lista las tiene de varias clases. */
export interface RotuloMenu {
  rotulo: string;
}

/**
 * Un botón que despliega una lista. Se cierra al elegir, al pulsar fuera y con Escape, y se
 * recorre con las flechas.
 */
export function Menu({
  etiqueta,
  boton,
  clase = 'accion callada',
  lado = 'izquierda',
  opciones,
}: {
  /** Lo que lee un lector de pantalla cuando el botón es sólo un icono. */
  etiqueta?: string;
  boton: ReactNode;
  clase?: string;
  /** De qué borde del botón cuelga. */
  lado?: 'izquierda' | 'derecha';
  /** `null` es una raya. */
  opciones: (OpcionMenu | RotuloMenu | null)[];
}) {
  const [abierto, setAbierto] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener('pointerdown', fuera);
    const actual = caja.current?.querySelector<HTMLElement>('[role="menuitem"][aria-current="true"]');
    (actual ?? caja.current?.querySelector<HTMLElement>('[role="menuitem"]'))?.focus();
    return () => document.removeEventListener('pointerdown', fuera);
  }, [abierto]);

  const alPulsar = (e: KeyboardEvent) => {
    if (!abierto) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      setAbierto(false);
      caja.current?.querySelector('button')?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const todas = [...(caja.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])];
    const donde = todas.indexOf(document.activeElement as HTMLElement);
    todas[(donde + (e.key === 'ArrowDown' ? 1 : -1) + todas.length) % todas.length]?.focus();
  };

  return (
    <div className="menu" ref={caja} onKeyDown={alPulsar}>
      <button
        type="button"
        className={clase}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={etiqueta}
        title={etiqueta}
        onClick={() => setAbierto((a) => !a)}
      >
        {boton}
      </button>
      {abierto && (
        <div className={`menu-lista ${lado}`} role="menu">
          {opciones.map((o, i) =>
            o === null ? (
              <hr key={i} />
            ) : 'rotulo' in o ? (
              <p key={i} role="presentation">{o.rotulo}</p>
            ) : (
              <button
                key={i}
                type="button"
                role="menuitem"
                className={o.peligro ? 'peligro' : undefined}
                aria-current={o.actual ? 'true' : undefined}
                disabled={o.deshabilitada}
                onClick={() => {
                  setAbierto(false);
                  o.onElegir();
                }}
              >
                {o.icono && <Icono nombre={o.icono} />}
                <span>
                  {o.texto}
                  {o.descripcion && <small>{o.descripcion}</small>}
                </span>
                {o.actual && <Icono nombre="bien" />}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
