import { CARACTERISTICAS } from '../../motor/personaje';
import { NOMBRE_CARACTERISTICA } from '../nombres';
import { Numero, acotar } from '../Numero';
import { conSigno } from '../texto';
import { Icono } from '../Icono';
import type { PropsPestana } from './comun';

/**
 * Las ocho a la vez y en el orden de la hoja. Puestas juntas se comparan entre sí, y de eso va
 * repartir características.
 */
export function Caracteristicas({ personaje, ficha, set }: PropsPestana) {
  const suman = CARACTERISTICAS.reduce((t, c) => t + personaje.caracteristicas[c], 0);
  return (
    <section className="panel">
      <h2>Características</h2>
      <p className="tenue">
        Pon lo que has sacado o repartido: lo que da la raza se suma solo. Ahora mismo suman {suman}.
      </p>
      <div className="caracteristicas-editor">
        {CARACTERISTICAS.map((c) => {
          const v = ficha.caracteristicas[c];
          const poner = (n: number) =>
            set({ caracteristicas: { ...personaje.caracteristicas, [c]: acotar(n, 0, 20) } });
          return (
            <div className="car-editor" key={c}>
              <label htmlFor={`car-${c}`}>
                <strong>{c}</strong> {NOMBRE_CARACTERISTICA[c]}
              </label>
              <div className="pasador">
                {/* Los botones son para el móvil: escribir en un campo numérico obliga a sacar
                    el teclado y apuntar, y aquí se sube de uno en uno. */}
                <button type="button" aria-label={`Bajar ${c}`} onClick={() => poner(personaje.caracteristicas[c] - 1)}>
                  <Icono nombre="menos" />
                </button>
                <Numero id={`car-${c}`} min={0} max={20} valor={personaje.caracteristicas[c]} onCambiar={poner} />
                <button type="button" aria-label={`Subir ${c}`} onClick={() => poner(personaje.caracteristicas[c] + 1)}>
                  <Icono nombre="mas" />
                </button>
              </div>
              <p className="derivado">
                <span className="cifra">{conSigno(v.bono)}</span>
                <small>
                  {v.total === personaje.caracteristicas[c]
                    ? 'de bono'
                    : `con ${v.total}${v.raza !== 0 ? `, ${conSigno(v.raza)} por la raza` : ''}`}
                </small>
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
