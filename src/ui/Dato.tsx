import type { ReactNode } from 'react';

/**
 * Un dato de la hoja: su nombre, el número y, si hace falta, una nota debajo.
 *
 * Con `children` se pone lo que haga falta en lugar del número, casi siempre un `Tirable`.
 */
export function Dato({
  nombre,
  valor,
  nota,
  children,
}: {
  nombre: ReactNode;
  valor?: ReactNode;
  nota?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="dato">
      <span className="rotulo">{nombre}</span>
      {children ?? <span className="cifra">{valor}</span>}
      {nota && <small>{nota}</small>}
    </div>
  );
}
