import type { CSSProperties } from 'react';
import { iniciales } from '../Anillo';
import { useProporcion } from '../medir';
import { useEstampa } from './estampa';
import { encuadre } from './Retrato';

/**
 * El retrato del personaje a tinta, en su viñeta. Uno con fondo la llena de borde a borde; uno
 * recortado se planta delante de la trama.
 */
export function EscenaVinetas({ retratoId, nombre }: { retratoId?: string | null; nombre: string }) {
  const e = useEstampa(retratoId, 'tinta');
  const [caja, proporcion] = useProporcion<HTMLDivElement>(1);
  return (
    <div className={`escena-tinta${e?.transparente ? ' recortada' : ''}`} aria-hidden="true">
      <div ref={caja} className="figura">
        {e && (
          <img
            className={e.hecha ? undefined : 'cruda'}
            src={e.url}
            alt=""
            draggable={false}
            style={{ objectPosition: encuadre(e, proporcion, 0.5, 0.4) } as CSSProperties}
          />
        )}
      </div>
      {e === null && <span className="inicial">{iniciales(nombre) || '?'}</span>}
    </div>
  );
}
