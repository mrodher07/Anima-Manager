import { useContext, useMemo } from 'react';
import type { Combate } from '../almacen/almacen';
import type { Catalogo } from '../datos/paquetes';
import type { SistemaCombate } from '../motor/combateAlternativo';
import { actuando, enJuego } from '../motor/combatePorTurnos';
import { describeDistancia, distancia } from '../motor/mapaBatalla';
import type { FichaCalculada, Personaje } from '../motor/personaje';
import type { Reglamento } from '../motor/reglamento';
import { CombateDeMasas, CombateDramatico } from './CombateAlternativo';
import { Lanzar } from './Dados';
import { useColeccion } from './estado';
import { conPV, pvDe, useEnemigos } from './estadoCombate';
import { InvocacionKi } from './InvocacionKi';
import { turnoDe, type MesaPersonaje } from './mesaPersonaje';
import { PanelIniciativa } from './PanelIniciativa';
import { ResolverAsalto, contendienteDeEnemigo, contendienteDeFicha } from './ResolverAsalto';

/** Lo que hace un personaje cuando se pelea: su sitio en el orden, atacar y defenderse. */
export function CombatePersonaje({
  personaje,
  ficha,
  catalogo,
  reglamento,
  mesa,
  combate,
  campanaId,
  sistemaCombate,
  conMapa,
}: {
  personaje: Personaje;
  ficha: FichaCalculada;
  catalogo: Catalogo;
  reglamento: Reglamento;
  mesa: MesaPersonaje;
  /** El combate que lleve el máster de esta mesa, si hay alguno en marcha. */
  combate: Combate | null;
  campanaId: string | null;
  /** El de la campaña. Sólo cambia cuánto dura cada asalto. */
  sistemaCombate: SistemaCombate;
  conMapa: boolean;
}) {
  const { enemigos, guardar: guardarEnemigo } = useEnemigos(campanaId);
  const cosasPropias = useColeccion(catalogo, 'cosasMapa');
  const lanzar = useContext(Lanzar);

  /*
   * A quién se puede atacar. El bestiario sólo está en el aparato del máster, así que en el
   * de un jugador la lista sale vacía y los números del otro se ponen a mano.
   */
  const rivales = useMemo(() => {
    const delCombate = combate
      ? enJuego(combate).flatMap((p) => {
          const e = p.tipo === 'enemigo' && enemigos.find((x) => x.id === p.refId);
          if (!e) return [];
          return [{
            ...contendienteDeEnemigo(e, { id: p.id, nombre: p.nombre, pv: pvDe(e, p.id) }),
            grupo: 'En el combate',
            ponerPV: (pv: number) => void guardarEnemigo(conPV(e, p.id, pv)),
          }];
        })
      : [];
    const sueltos = enemigos.map((e) => ({
      ...contendienteDeEnemigo(e),
      grupo: delCombate.length > 0 ? 'Bestiario' : undefined,
      ponerPV: (pv: number) => void guardarEnemigo({ ...e, pvActuales: pv }),
    }));
    return [...delCombate, ...sueltos];
  }, [combate, enemigos, guardarEnemigo]);

  const yo = {
    ...contendienteDeFicha(personaje, ficha),
    ponerPV: (pv: number) => mesa.cambiarEstado({ pvActuales: pv }),
  };

  // Para el aviso del tope recomendado del Combate Dramático: la media de lo que este
  // personaje sabe hacer en combate.
  const c = ficha.combate;
  const habilidadMedia = Math.round((c.HAtaque.valor + Math.max(c.HParada.valor, c.HEsquiva.valor)) / 2);

  return (
    <>
      {combate && (
        <PanelIniciativa
          combate={combate}
          personajeId={personaje.id}
          conMapa={conMapa}
          cosasPropias={cosasPropias}
          onTirar={lanzar ? () => lanzar({ que: 'Iniciativa', valor: turnoDe(ficha), clase: 'iniciativa' }) : undefined}
          onMoverMiFicha={(destino, desde) => {
            const cuantas = desde ? distancia(desde, destino) : 0;
            mesa.anotar(
              `${personaje.nombre || 'Sin nombre'} se mueve`,
              desde
                ? `de ${desde.x},${desde.y} a ${destino.x},${destino.y} · ${describeDistancia(cuantas, combate.mapa?.metrosPorCasilla)}`
                : `a ${destino.x},${destino.y}`,
              { combateId: combate.id, movimiento: destino },
            );
          }}
        />
      )}

      <section className="panel">
        <h2>Asalto</h2>
        <ResolverAsalto
          yo={yo}
          quienes={rivales}
          leToca={combate ? actuando(combate)?.id : undefined}
          reglamento={reglamento}
          modificadorPropio={() => mesa.situacion(true)}
          onAnotar={(titulo, detalle, critico) => mesa.anotar(titulo, detalle, { critico })}
        />
      </section>

      {(personaje.ki.sellos ?? []).length > 0 && (
        <InvocacionKi
          personaje={personaje}
          ficha={ficha}
          catalogo={catalogo}
          reglamento={reglamento}
          mesa={mesa}
        />
      )}

      {sistemaCombate === 'dramatico' && (
        <CombateDramatico asalto={combate?.asalto} habilidadMedia={habilidadMedia} />
      )}
      {/* Con campaña, lo lleva el máster desde su pantalla de combate. */}
      {!campanaId && <CombateDeMasas enemigos={enemigos} />}
    </>
  );
}
