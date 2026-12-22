import type { Personaje } from '../../motor/personaje';
import type { PropsPestana } from './comun';

/** Campos de trasfondo: texto libre, nada de esto lo decide la aplicación. */
const CAMPOS: { clave: keyof Personaje['trasfondo']; etiqueta: string; ayuda: string }[] = [
  { clave: 'apariencia', etiqueta: 'Apariencia', ayuda: 'Cómo se le ve: rasgos, ropa, cicatrices…' },
  { clave: 'personalidad', etiqueta: 'Personalidad', ayuda: 'Carácter, manías, cómo trata a los demás.' },
  { clave: 'motivacion', etiqueta: 'Sueños y motivación', ayuda: 'Qué persigue y por qué se levanta cada mañana.' },
  { clave: 'particularidades', etiqueta: 'Aprecia y detesta', ayuda: 'Lo que le mueve y lo que no soporta.' },
  { clave: 'historia', etiqueta: 'Historia', ayuda: 'De dónde viene y qué le trajo hasta aquí.' },
  { clave: 'contactos', etiqueta: 'Contactos y allegados', ayuda: 'Aliados, familia, deudas, enemigos.' },
  { clave: 'equipoLibre', etiqueta: 'Equipo y posesiones', ayuda: 'Lo que lleva encima y no afecta a las reglas.' },
  { clave: 'dinero', etiqueta: 'Dinero', ayuda: 'Monedas, joyas, propiedades…' },
];

export function Trasfondo({ personaje, set }: PropsPestana) {
  return (
    <section className="panel">
      <h2>Trasfondo</h2>
      <p className="tenue">
        Nada de esto lo calcula la aplicación, y así debe ser: el rol lo lleváis vosotros. Esto es
        sólo un sitio donde tenerlo escrito y a mano durante la partida.
      </p>
      <div className="trasfondo-editor">
        {CAMPOS.map((c) => (
          <div className={`campo${c.clave === 'historia' ? ' ancho' : ''}`} key={c.clave}>
            <label htmlFor={`tras-${c.clave}`}>{c.etiqueta}</label>
            <textarea
              id={`tras-${c.clave}`}
              rows={c.clave === 'historia' ? 8 : 3}
              placeholder={c.ayuda}
              value={personaje.trasfondo[c.clave] ?? ''}
              onChange={(e) => set({ trasfondo: { ...personaje.trasfondo, [c.clave]: e.target.value } })}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
