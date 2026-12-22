import { useRef } from 'react';
import type { Personaje } from '../motor/personaje';
import { Caracteristicas } from './editor/Caracteristicas';
import type { PropsPestana } from './editor/comun';
import { Equipo } from './editor/Equipo';
import { Habilidades } from './editor/Habilidades';
import { Identidad } from './editor/Identidad';
import { Ki } from './editor/Ki';
import { Poderes } from './editor/Poderes';
import { Trasfondo } from './editor/Trasfondo';
import { Ventajas } from './editor/Ventajas';
import { Pestanas } from './Pestanas';
import { ir } from './ruta';

/*
 * En el orden en que se hace un personaje, que es el del manual y el de la hoja: quién es,
 * cuánto tiene de cada característica, qué ventajas compra, en qué se gasta los PD, con qué va
 * equipado y qué poderes tiene. El trasfondo va al final: es texto libre que no afecta a
 * ningún número, y de segundo obligaba a saltárselo cada vez.
 */
const PESTANAS = [
  { id: 'identidad', texto: 'Identidad' },
  { id: 'caracteristicas', texto: 'Características' },
  { id: 'ventajas', texto: 'Ventajas' },
  { id: 'habilidades', texto: 'Habilidades' },
  { id: 'equipo', texto: 'Equipo' },
  { id: 'ki', texto: 'Ki' },
  { id: 'poderes', texto: 'Poderes' },
  { id: 'trasfondo', texto: 'Trasfondo' },
] as const;

interface Props extends Omit<PropsPestana, 'set'> {
  /** Cuál está abierta. Va en la dirección, así que recargar no te saca de ella. */
  pestana?: string;
  onCambiar: (p: Personaje) => void;
  /** Las campañas a las que puede pertenecer: las mías y en las que juego. */
  campanas: { id: string; nombre: string; mia: boolean }[];
}

export function EditorPersonaje({ pestana, onCambiar, campanas, ...resto }: Props) {
  const { personaje } = resto;
  const donde = PESTANAS.findIndex((p) => p.id === pestana);
  const actual = PESTANAS[Math.max(0, donde)];
  const siguiente = PESTANAS[Math.max(0, donde) + 1];
  const abrir = (id: string) => ir(['personajes', personaje.id, 'editar', id]);
  // El de ahora mismo: subir el retrato tarda un segundo, y al acabar no puede devolver el
  // nombre que había cuando se empezó.
  const alDia = useRef(personaje);
  alDia.current = personaje;
  const props: PropsPestana = {
    ...resto,
    set: (cambios) => {
      alDia.current = { ...alDia.current, ...cambios };
      onCambiar(alDia.current);
    },
  };

  const contenido = () => {
    switch (actual.id) {
      case 'identidad': return <Identidad {...props} campanas={campanas} />;
      case 'caracteristicas': return <Caracteristicas {...props} />;
      case 'ventajas': return <Ventajas {...props} />;
      case 'habilidades': return <Habilidades {...props} />;
      case 'equipo': return <Equipo {...props} />;
      case 'ki': return <Ki {...props} />;
      case 'poderes': return <Poderes {...props} />;
      case 'trasfondo': return <Trasfondo {...props} />;
    }
  };

  return (
    <div className="editor">
      <Pestanas etiqueta="Pasos del personaje" pestanas={PESTANAS} actual={actual.id} onElegir={abrir} menores />
      {/* La clave hace que cada pestaña empiece de nuevo, con sus secciones como tocan. */}
      <div key={actual.id}>{contenido()}</div>
      {siguiente && (
        <p className="acciones siguiente">
          <button type="button" className="accion" onClick={() => { abrir(siguiente.id); window.scrollTo(0, 0); }}>
            Seguir con {siguiente.texto}
          </button>
        </p>
      )}
    </div>
  );
}
