import { useContext, useMemo, type ReactNode } from 'react';
import type { Combate } from '../almacen/almacen';
import type { Catalogo } from '../datos/paquetes';
import type { SistemaCombate } from '../motor/combateAlternativo';
import { enJuego } from '../motor/combatePorTurnos';
import { describeDistancia, distancia } from '../motor/mapaBatalla';
import type { FichaCalculada, Personaje } from '../motor/personaje';
import type { Reglamento } from '../motor/reglamento';
import { CombateDeMasas, CombateDramatico } from './CombateAlternativo';
import {
  contendienteDeEnemigo,
  contendienteDeFicha,
  contendienteSinNumeros,
  useAsalto,
  type Contendiente,
} from './combate/asalto';
import { Campo } from './combate/Campo';
import type { PropsEscenario } from './combate/escenario';
import { leer } from './combate/lectura';
import { casillasHasta, enemigoMasCerca, estadoDelTurno, trecho } from './combate/turno';
import { Vidriera } from './combate/Vidriera';
import { Vinetas } from './combate/Vinetas';
import { Lanzar } from './Dados';
import { useColeccion } from './estado';
import { conPV, pvDe, useEnemigos } from './estadoCombate';
import { InvocacionKi } from './InvocacionKi';
import { MapaBatalla } from './MapaBatalla';
import { turnoDe, type MesaPersonaje } from './mesaPersonaje';
import { useEstilo, type Estilo } from './temas';

/** Cada estilo dibuja el combate a su manera. Lo que se puede hacer es lo mismo en los tres. */
const ESCENARIOS: Record<Estilo, (p: PropsEscenario) => ReactNode> = {
  campo: Campo,
  vinetas: Vinetas,
  vidriera: Vidriera,
};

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
  pestanas,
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
  pestanas: ReactNode;
}) {
  const { enemigos, guardar: guardarEnemigo } = useEnemigos(campanaId);
  const cosasPropias = useColeccion(catalogo, 'cosasMapa');
  const lanzar = useContext(Lanzar);
  const Escenario = ESCENARIOS[useEstilo()];
  const { miSitio } = mesa;
  const turno = combate ? estadoDelTurno(combate, personaje.id) : undefined;

  /*
   * A quién se puede elegir: los que están en el combate y, donde lo haya, el bestiario. Sólo lo
   * hay en el aparato del máster; en el de un jugador, los del combate salen con su nombre y su
   * cara, y sus números los dice quien los lleva.
   */
  const rivales = useMemo(() => {
    const presentes = combate ? enJuego(combate).filter((p) => p.id !== miSitio?.id) : [];
    const delCombate = presentes.map((p): Contendiente => {
      const comun = { id: p.id, nombre: p.nombre, bando: p.tipo, grupo: 'En el combate', retratoId: p.retratoId };
      const e = p.tipo === 'enemigo' && enemigos.find((x) => x.id === p.refId);
      if (!e) return contendienteSinNumeros(comun);
      return {
        ...contendienteDeEnemigo(e, { pv: pvDe(e, p.id) }),
        ...comun,
        retratoId: p.retratoId ?? e.imagenId,
        ponerPV: (pv: number) => void guardarEnemigo(conPV(e, p.id, pv)),
      };
    });
    const sueltos = enemigos.map((e): Contendiente => ({
      ...contendienteDeEnemigo(e),
      grupo: delCombate.length > 0 ? 'Bestiario' : undefined,
      ponerPV: (pv: number) => void guardarEnemigo({ ...e, pvActuales: pv }),
    }));
    return [...delCombate, ...sueltos];
  }, [combate, enemigos, guardarEnemigo, miSitio?.id]);

  const suyo = contendienteDeFicha(personaje, ficha);
  const yo: Contendiente = {
    ...suyo,
    // En el combate, el de la lista: es como se sabe si le toca y a quién le ha dado.
    id: miSitio?.id ?? suyo.id,
    ponerPV: (pv: number) => mesa.cambiarEstado({ pvActuales: pv }),
  };

  const asalto = useAsalto({
    quienes: rivales,
    yo,
    reglamento,
    modificadorPropio: () => mesa.situacion(true),
    onAnotar: (titulo, detalle, critico) => mesa.anotar(titulo, detalle, { critico }),
    leToca: turno?.leToca?.id,
    preferido: combate ? enemigoMasCerca(combate, miSitio)?.id : undefined,
    asalto: combate?.asalto,
    modoDeEntrada: turno?.leToca?.tipo === 'enemigo' ? 'defender' : 'atacar',
  });
  const lectura = asalto.hecho ? leer(asalto.hecho, yo) : undefined;

  const casillas = combate
    ? casillasHasta(combate, miSitio, combate.participantes.find((p) => p.id === asalto.rival.id))
    : undefined;

  // Para el aviso del tope recomendado del Combate Dramático: la media de lo que este
  // personaje sabe hacer en combate.
  const c = ficha.combate;
  const habilidadMedia = Math.round((c.HAtaque.valor + Math.max(c.HParada.valor, c.HEsquiva.valor)) / 2);

  const aparte: { id: string; texto: string; contenido: ReactNode }[] = [
    ...((personaje.ki.sellos ?? []).length > 0
      ? [{
          id: 'invocacion',
          texto: 'Invocación por Ki',
          contenido: (
            <InvocacionKi personaje={personaje} ficha={ficha} catalogo={catalogo} reglamento={reglamento} mesa={mesa} />
          ),
        }]
      : []),
    ...(sistemaCombate === 'dramatico'
      ? [{
          id: 'dramatico',
          texto: 'Combate Dramático',
          contenido: <CombateDramatico asalto={combate?.asalto} habilidadMedia={habilidadMedia} />,
        }]
      : []),
    // Con campaña, lo lleva el máster desde su pantalla de combate.
    ...(!campanaId
      ? [{ id: 'masas', texto: 'Combate de Masas', contenido: <CombateDeMasas enemigos={enemigos} /> }]
      : []),
  ];

  return (
    <div className="juego vista-combate" data-modo={asalto.modo}>
      <Escenario
        yo={yo}
        personajeId={personaje.id}
        mesa={mesa}
        combate={combate}
        turno={turno}
        asalto={asalto}
        lectura={lectura}
        lejos={casillas === undefined ? undefined : `A ${trecho(casillas, combate?.mapa?.metrosPorCasilla)}`}
        pestanas={pestanas}
        onIniciativa={() => lanzar?.({ que: 'Iniciativa', valor: turnoDe(ficha), clase: 'iniciativa' })}
        masAbajo={aparte}
        mapa={
          // Basta con que el máster haya montado un mapa: una cuadrícula sin imagen también lo es.
          conMapa && combate?.mapa ? (
            <MapaBatalla
              combate={combate}
              campanaId={combate.campanaId}
              editable={false}
              personajeId={personaje.id}
              cosasPropias={cosasPropias}
              escena={{
                rivalId: asalto.rival.id,
                onElegir: asalto.elegirRival,
                golpe: lectura?.quita && { id: lectura.quita.id, texto: `−${lectura.quita.cuantos}` },
              }}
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
          ) : null
        }
      />
      {aparte.length > 0 && (
        <div className="aparte pagina">
          {aparte.map((x) => <div key={x.id} id={x.id}>{x.contenido}</div>)}
        </div>
      )}
    </div>
  );
}
