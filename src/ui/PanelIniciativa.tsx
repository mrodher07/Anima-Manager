import type { Combate, Participante } from '../almacen/almacen';
import type { CosaMapa } from '../datos/tipos';
import { actuando, enJuego } from '../motor/combatePorTurnos';
import { Anillo } from './Anillo';
import { estadoDelTurno } from './combate/turno';
import { MapaBatalla } from './MapaBatalla';
import { numero } from './texto';

/**
 * La pista de iniciativa: los que siguen en pie, de más a menos, con el retrato de cada uno.
 * Quien actúa va marcado, y quien ya ha actuado, apagado.
 */
export function PistaIniciativa({
  combate,
  esMio,
  parteDe,
}: {
  combate: Combate;
  /** Si es uno de los míos, para encontrarme de un vistazo. */
  esMio?: (p: Participante) => boolean;
  /** Cuánta vida le queda a cada uno, de 0 a 1, si quien mira debe saberlo. */
  parteDe?: (p: Participante) => number | undefined;
}) {
  const lista = enJuego(combate);
  const leToca = actuando(combate);
  const donde = leToca ? lista.findIndex((p) => p.id === leToca.id) : -1;
  return (
    <ol className="pista-iniciativa">
      {lista.map((p, i) => (
        <li
          key={p.id}
          aria-current={p.id === leToca?.id ? 'step' : undefined}
          className={[esMio?.(p) ? 'yo' : '', i < donde ? 'ya' : ''].filter(Boolean).join(' ') || undefined}
        >
          <Anillo nombre={p.nombre} imagenId={p.retratoId} parte={parteDe?.(p)} lado={3.4} sencillo />
          <span className="nombre">{p.nombre}</span>
          <span className="cifra">{p.iniciativa === undefined ? '—' : numero(p.iniciativa)}</span>
        </li>
      ))}
    </ol>
  );
}

/**
 * El combate en la pantalla de la campaña de quien no es el máster: de quién es el turno, por
 * dónde va el orden y el mapa. Se mira; jugarlo es desde el personaje.
 */
export function PanelIniciativa({
  combate,
  personajeId,
  conMapa,
  cosasPropias,
}: {
  combate: Combate;
  personajeId: string;
  /** Si la mesa usa el campo de batalla. */
  conMapa: boolean;
  /** Las cosas propias de la mesa, para poder leer su ficha al pulsarlas en el mapa. */
  cosasPropias?: CosaMapa[];
}) {
  const { titulo, detalle, esMiTurno } = estadoDelTurno(combate, personajeId);
  return (
    <section className={`iniciativa${esMiTurno ? ' es-mi-turno' : ''}`} aria-label={combate.nombre}>
      <header>
        <p className="estado" role="status">{titulo}{detalle && `. ${detalle}`}</p>
        <p className="tenue">
          {combate.nombre}{combate.asalto > 0 && `, asalto ${combate.asalto}`}
        </p>
      </header>
      <PistaIniciativa combate={combate} esMio={(p) => p.tipo === 'personaje' && p.refId === personajeId} />
      {/* Basta con que el máster haya montado un mapa: una cuadrícula sin imagen también lo es. */}
      {conMapa && combate.mapa && (
        <MapaBatalla
          combate={combate}
          campanaId={combate.campanaId}
          editable={false}
          personajeId={personajeId}
          cosasPropias={cosasPropias}
        />
      )}
    </section>
  );
}
