import type { ReactNode } from 'react';
import type { Combate, Participante } from '../almacen/almacen';
import type { CosaMapa } from '../datos/tipos';
import { actuando, enJuego } from '../motor/combatePorTurnos';
import { Anillo } from './Anillo';
import { Icono } from './Icono';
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
 * Lo que ve un jugador durante un combate: si le toca, por dónde va el orden y el mapa.
 *
 * No se puede plegar. Durante una pelea es lo único que se mira de verdad.
 */
export function PanelIniciativa({
  combate,
  personajeId,
  conMapa,
  onTirar,
  onMoverMiFicha,
  cosasPropias,
}: {
  combate: Combate;
  personajeId: string;
  /** Si la mesa usa el campo de batalla. */
  conMapa: boolean;
  /** Tirar mi iniciativa, si desde aquí se puede. */
  onTirar?: () => void;
  /** Las cosas propias de la mesa, para poder leer su ficha al pulsarlas en el mapa. */
  cosasPropias?: CosaMapa[];
  /** Mover tu propia ficha. Se apunta en el registro y el máster lo recoge. */
  onMoverMiFicha?: (destino: { x: number; y: number }, desde?: { x: number; y: number }) => void;
}) {
  const lista = enJuego(combate);
  const leToca = actuando(combate);
  const soyYo = (p: Participante) => p.tipo === 'personaje' && p.refId === personajeId;
  const esMiTurno = leToca ? soyYo(leToca) : false;
  // Cuántos actúan antes que yo en lo que queda de asalto. Sirve para saber si te da
  // tiempo a ir a por agua o si más te vale ir pensando lo que haces.
  const miSitio = lista.findIndex(soyYo);
  const yo = lista[miSitio];
  const donde = leToca ? lista.findIndex((p) => p.id === leToca.id) : -1;
  const cuantosAntes = miSitio > donde ? miSitio - donde : -1;

  const faltaLaMia = !leToca && yo !== undefined && yo.iniciativa === undefined;
  let estado: ReactNode;
  if (esMiTurno) {
    estado = 'Es tu turno';
  } else if (leToca) {
    estado = (
      <>
        Le toca a <strong>{leToca.nombre}</strong>
        {cuantosAntes === 1 && ', y después vas tú'}
        {cuantosAntes > 1 && `. Te quedan ${cuantosAntes} por delante`}
        {miSitio < 0 && '. No estás en este combate'}
      </>
    );
  } else if (miSitio < 0) {
    // Antes de empezar hay algo que hacer, tirar, así que se dice eso y no «no ha empezado».
    estado = combate.estado === 'preparando'
      ? 'Se está montando un combate y no estás en él'
      : `Empieza el asalto ${combate.asalto} y no estás en él`;
  } else if (faltaLaMia) {
    estado = <strong>{combate.asalto > 1 ? 'Vuelve a tirar tu iniciativa' : 'Tira tu iniciativa'}</strong>;
  } else {
    estado = <>Has sacado {numero(yo?.iniciativa ?? 0)}. Faltan los demás</>;
  }

  return (
    <section className={`iniciativa${esMiTurno ? ' es-mi-turno' : ''}`} aria-label={combate.nombre}>
      <header>
        <p className="estado" role="status">{estado}</p>
        <p className="tenue">
          {combate.nombre}{combate.asalto > 0 && `, asalto ${combate.asalto}`}
        </p>
        {/* En el ordenador el botón está siempre a la vista, en la bandeja; en el móvil, guardado
            en el cajón, y es justo lo que se acaba de pedir. */}
        {faltaLaMia && onTirar && (
          <button type="button" className="accion primaria tirar-aqui" onClick={onTirar}>
            <Icono nombre="dado" /> Tirar mi iniciativa
          </button>
        )}
      </header>
      <PistaIniciativa combate={combate} esMio={soyYo} />
      {/* Basta con que el máster haya montado un mapa: una cuadrícula sin imagen también lo es. */}
      {conMapa && combate.mapa && (
        <MapaBatalla
          combate={combate}
          campanaId={combate.campanaId}
          editable={false}
          personajeId={personajeId}
          onMoverMiFicha={onMoverMiFicha}
          cosasPropias={cosasPropias}
        />
      )}
    </section>
  );
}
