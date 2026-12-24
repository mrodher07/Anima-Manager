import type { CSSProperties } from 'react';
import { iniciales } from '../Anillo';
import { useEstampa, type Estampa } from './estampa';
import { Paisaje } from './Paisaje';

/** Un retrato de menos altura que esto se ve a cuadros si llena la pantalla. */
const CHICO = 420;

const clase = (e: Estampa | null | undefined) =>
  !e ? '' : e.transparente ? ' recortada' : e.altura < CHICO ? ' en-marco' : ' entera';

/**
 * El retrato del personaje llenando la pantalla, detrás de la ficha.
 *
 * Es el que haya puesto cada uno, así que tiene que valer cualquiera: de pie, cuadrado o
 * apaisado. `foco` dice a qué altura del ancho está la figura, para que quede en el hueco que
 * deja la hoja; lo que falte por los lados lo rellena la misma imagen, desenfocada.
 */
export function EscenaCampo({ retratoId, nombre }: { retratoId?: string | null; nombre: string }) {
  const e = useEstampa(retratoId, 'color');
  return (
    <div className={`escena-campo${clase(e)}`} aria-hidden="true">
      {(e === null || e?.transparente) && <Paisaje />}
      {e && !e.transparente && <img className="ambiente" src={e.url} alt="" draggable={false} />}
      {e && (
        <img
          className="figura"
          src={e.url}
          alt=""
          draggable={false}
          style={{ '--proporcion': e.anchura / e.altura, '--foco': e.foco.x } as CSSProperties}
        />
      )}
      {e === null && <span className="inicial">{iniciales(nombre) || '?'}</span>}
    </div>
  );
}
