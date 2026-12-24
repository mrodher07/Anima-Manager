import type { ReactNode } from 'react';
import type { Combate } from '../../motor/combatePorTurnos';
import type { MesaPersonaje } from '../mesaPersonaje';
import type { Asalto, Contendiente } from './asalto';
import type { Lectura } from './lectura';
import type { EstadoTurno } from './turno';

/** Lo que recibe la pantalla de combate de cada estilo. */
export interface PropsEscenario {
  yo: Contendiente;
  personajeId: string;
  mesa: MesaPersonaje;
  combate: Combate | null;
  turno?: EstadoTurno;
  asalto: Asalto;
  /** Lo que ha pasado en el último ataque, si aún está a la vista. */
  lectura?: Lectura;
  /** «A 10 m», si se sabe. */
  lejos?: string;
  /** Ficha, Combate y Editar. */
  pestanas: ReactNode;
  /** El campo de batalla, si el máster lo ha puesto. */
  mapa: ReactNode | null;
  onIniciativa: () => void;
  /** Lo que hay más abajo en la página: la invocación, los otros sistemas de combate. */
  masAbajo: { id: string; texto: string }[];
}

/** Lo que se dice arriba: de quién es el turno y dónde estamos. */
export function rotulosDe({ combate, turno }: Pick<PropsEscenario, 'combate' | 'turno'>): {
  titulo: string;
  detalle?: string;
  asalto?: string;
  nombre: string;
} {
  if (!combate || !turno) {
    return { titulo: 'Sin combate en marcha', nombre: 'Puedes tirar igual: elige contra quién.' };
  }
  return {
    titulo: turno.titulo,
    detalle: turno.detalle,
    asalto: combate.asalto > 0 ? `Asalto ${combate.asalto}` : undefined,
    nombre: combate.nombre,
  };
}
