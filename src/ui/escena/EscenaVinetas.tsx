import type { CSSProperties } from 'react';
import { iniciales } from '../Anillo';
import { useEstampa } from './estampa';
import { encuadre } from './Retrato';

/**
 * El retrato del personaje a tinta, en su viñeta. Uno con fondo la llena de borde a borde; uno
 * recortado se planta delante de la trama.
 */
export function EscenaVinetas({ retratoId, nombre }: { retratoId?: string | null; nombre: string }) {
  const e = useEstampa(retratoId, 'tinta');
  return (
    <div className={`escena-tinta${e?.transparente ? ' recortada' : ''}`} aria-hidden="true">
      {e && (
        <img
          className={`figura${e.hecha ? '' : ' cruda'}`}
          src={e.url}
          alt=""
          draggable={false}
          style={e.transparente ? undefined : ({ objectPosition: encuadre(e, 0.82) } as CSSProperties)}
        />
      )}
      {e === null && <span className="inicial">{iniciales(nombre) || '?'}</span>}
    </div>
  );
}
