import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Combate, Enemigo, Tirada } from '../almacen/almacen';
import type { Catalogo } from '../datos/paquetes';
import type { CosaMapa } from '../datos/tipos';
import type { SistemaCombate } from '../motor/combateAlternativo';
import {
  aQuienSorprende,
  actuando,
  combateVacio,
  conParticipante,
  conRetratos,
  conTirada,
  empezar,
  enJuego,
  esElUltimo,
  nombresNuevos,
  orden,
  recogerDelRegistro,
  siguiente,
  terminar,
  tirandoIniciativa,
  tocaTirar,
  type Participante,
} from '../motor/combatePorTurnos';
import { dificultadAlcanzada, sumarTirada, tirarD100, tirarIniciativa } from '../motor/dados';
import { MAPA_VACIO } from '../motor/mapaBatalla';
import type { Personaje } from '../motor/personaje';
import type { Reglamento } from '../motor/reglamento';
import { Anillo } from './Anillo';
import { Bandeja, DadoGrande, Registro } from './Bandeja';
import { CombateDeMasas, CombateDramatico } from './CombateAlternativo';
import { useDialogos } from './Dialogos';
import { nuevoId, useColeccion, useTiradas } from './estado';
import {
  conPV,
  pvDe,
  sinPV,
  useCombates,
  useEnemigos,
  useFichasDeLaMesa,
  useRegistroDeLaMesa,
  useResumenes,
  type ResumenDeFicha,
} from './estadoCombate';
import { Icono } from './Icono';
import { MapaBatalla } from './MapaBatalla';
import { Menu } from './Menu';
import type { Resultado } from './mesaPersonaje';
import { CampoNumero, Numero, NumeroOpcional } from './Numero';
import { PanelIniciativa, PistaIniciativa } from './PanelIniciativa';
import { contendienteDeEnemigo, contendienteDeFicha, type Contendiente } from './combate/asalto';
import { ResolverAsalto } from './ResolverAsalto';
import { ir } from './ruta';
import { Seccion, cuenta } from './Seccion';
import { cuando, numero, partirTirada } from './texto';

interface Props {
  campanaId: string;
  /** El nombre de la campaña y sus pestañas: van dentro de la columna de la hoja. */
  cabecera: ReactNode;
  soyElMaster: boolean;
  /** Si esta mesa usa el campo de batalla. Se decide en los ajustes de la campaña. */
  conMapa: boolean;
  sistemaCombate: SistemaCombate;
  /** Todas las fichas de este aparato, sean de quien sean. */
  personajes: Personaje[];
  /** Las que puedo escribir desde aquí. A las demás les apunta los PV su jugador. */
  misFichas: Personaje[];
  onGuardarFicha: (p: Personaje) => void;
  catalogo: Catalogo;
  reglamento: Reglamento;
  /** El que está en marcha, para quien sólo mira. */
  combate: Combate | null;
}

type Cambio = (c: Combate) => Combate;

/** Un combate en una línea, para el menú y para la lista de los de antes. */
function describir(c: Combate): string {
  if (c.estado === 'enCurso') return `Asalto ${c.asalto}, ${enJuego(c).length} en pie`;
  if (c.estado === 'terminado') return c.terminadoEn ? `Terminado, ${cuando(c.terminadoEn)}` : 'Terminado';
  return `Preparándose, ${cuenta(c.participantes.length, 'apuntado', 'apuntados', 'sin nadie')}`;
}

export function VistaCombate(props: Props) {
  return props.soyElMaster ? <MesaDelMaster {...props} /> : <DesdeElPublico {...props} />;
}

/** Lo que ve aquí quien no es el máster: cómo va, sin tocar nada. Se juega desde el personaje. */
function DesdeElPublico({ cabecera, combate: guardado, conMapa, misFichas, catalogo }: Props) {
  // Con la iniciativa que se acabe de tirar, aunque el máster aún no la haya recogido.
  const { tiradas } = useTiradas(guardado?.campanaId ?? null);
  const combate = useMemo(() => guardado && recogerDelRegistro(guardado, tiradas), [guardado, tiradas]);
  const cosasPropias = useColeccion(catalogo, 'cosasMapa');
  const mio = combate?.participantes.find(
    (p) => p.tipo === 'personaje' && misFichas.some((x) => x.id === p.refId),
  );
  return (
    <div className="pagina">
      {cabecera}
      {combate ? (
        <>
          <PanelIniciativa
            combate={combate}
            personajeId={mio?.refId ?? ''}
            conMapa={conMapa}
            cosasPropias={cosasPropias}
          />
          {mio && (
            <p>
              <button type="button" className="accion primaria" onClick={() => ir(['personajes', mio.refId, 'combate'])}>
                Jugarlo con {mio.nombre}
              </button>
            </p>
          )}
        </>
      ) : (
        <p className="vacio">
          Ahora mismo no hay ningún combate. Cuando el máster monte uno, se te avisa arriba y lo
          juegas desde tu personaje, en Combate.
        </p>
      )}
    </div>
  );
}

function MesaDelMaster({
  campanaId,
  cabecera,
  conMapa,
  sistemaCombate,
  personajes,
  misFichas,
  onGuardarFicha,
  catalogo,
  reglamento,
}: Props) {
  const { combates, crear, cambiar, borrar } = useCombates(campanaId);
  const { enemigos, guardar: guardarEnemigo, crear: crearEnemigo } = useEnemigos(campanaId);
  const { tiradas, propias } = useRegistroDeLaMesa(campanaId);
  const { anotar, vaciar } = useTiradas(campanaId);
  const { confirmar, avisar } = useDialogos();
  const fichas = useFichasDeLaMesa(campanaId, personajes);
  // Todos los que pelean en esta mesa se calculan con las reglas de esta mesa.
  const deEstaMesa = useMemo(() => () => ({ catalogo, reglamento }), [catalogo, reglamento]);
  const resumenes = useResumenes(fichas, deEstaMesa);
  const cosasPropias = useColeccion(catalogo, 'cosasMapa');

  const [elegidoId, setElegidoId] = useState<string | null>(null);
  // Si no se ha elegido otro, el que se esté jugando o montando: es lo que se viene a mirar.
  const combate =
    combates.find((c) => c.id === elegidoId) ??
    combates.find((c) => c.estado === 'enCurso') ??
    combates.find((c) => c.estado === 'preparando') ??
    null;

  const [ultimo, setUltimo] = useState<Resultado | null>(null);
  const serie = useRef(0);
  const mostrar = (r: Omit<Resultado, 'serie'>) => {
    serie.current += 1;
    setUltimo({ ...r, serie: serie.current });
  };
  const apuntar = (texto: string, detalle: string, extra: Partial<Tirada> = {}) =>
    void anotar({ personajeId: null, autor: 'Máster', texto, detalle, ...extra });

  const nuevo = async () => {
    const c = combateVacio(nuevoId(), campanaId, `Combate ${combates.length + 1}`);
    await crear(c);
    setElegidoId(c.id);
  };

  const borrarCombate = async (c: Combate) => {
    const si = await confirmar({
      titulo: `¿Borrar «${c.nombre}»?`,
      texto: 'Se pierde quién estaba, lo que sacó cada uno y el mapa con lo que hayas puesto encima.',
      confirmar: 'Borrar el combate',
      peligro: true,
    });
    if (!si) return;
    await borrar(c.id);
    setElegidoId(null);
    const ids = c.participantes.map((p) => p.id);
    for (const e of enemigos) {
      if (ids.some((id) => id in (e.pvEnCombate ?? {}))) await guardarEnemigo(sinPV(e, ids));
    }
  };

  const terminarEste = () => {
    if (!combate) return;
    // Elegido a propósito: si no, al dejar de estar en marcha se pasaría a enseñar otro.
    setElegidoId(combate.id);
    cambiar(combate.id, terminar);
  };

  const loUltimo = ultimo ?? (tiradas[0] ? partirTirada(tiradas[0].texto) : null);

  return (
    <div className="con-bandeja">
      <div className="pagina">
        {cabecera}
        {combate ? (
          <>
            <div className="titulo-combate">
              <input
                id={`nombre-${combate.id}`}
                aria-label="Nombre del combate"
                value={combate.nombre}
                onChange={(e) => {
                  const nombre = e.target.value;
                  cambiar(combate.id, (c) => ({ ...c, nombre }));
                }}
              />
              <Menu
                etiqueta="Combates de la campaña"
                clase="accion callada solo-icono"
                lado="derecha"
                boton={<Icono nombre="opciones" />}
                opciones={[
                  { texto: 'Nuevo combate', icono: 'mas', onElegir: () => void nuevo() },
                  null,
                  ...combates.map((c) => ({
                    texto: c.nombre || 'Sin nombre',
                    descripcion: describir(c),
                    actual: c.id === combate.id,
                    onElegir: () => setElegidoId(c.id),
                  })),
                  null,
                  ...(combate.estado === 'enCurso'
                    ? [{ texto: 'Terminar el combate', icono: 'bien' as const, onElegir: terminarEste }]
                    : []),
                  {
                    texto: 'Borrar el combate',
                    icono: 'borrar',
                    peligro: true,
                    onElegir: () => void borrarCombate(combate),
                  },
                ]}
              />
            </div>
            <Encuentro
              key={combate.id}
              combate={combate}
              campanaId={campanaId}
              conMapa={conMapa}
              fichas={fichas}
              resumenes={resumenes}
              misFichas={misFichas}
              onGuardarFicha={onGuardarFicha}
              enemigos={enemigos}
              onGuardarEnemigo={(e) => void guardarEnemigo(e)}
              cosasPropias={cosasPropias}
              reglamento={reglamento}
              tiradas={tiradas}
              onCambiar={(f) => cambiar(combate.id, f)}
              onTerminar={terminarEste}
              onApuntar={apuntar}
              onMostrar={mostrar}
            />
          </>
        ) : (
          <SinCombate combates={combates} onNuevo={() => void nuevo()} onAbrir={setElegidoId} />
        )}
        {sistemaCombate === 'dramatico' && combate?.estado === 'enCurso' && <CombateDramatico asalto={combate.asalto} />}
        <CombateDeMasas
          enemigos={enemigos}
          onGuardar={(datos) => void crearEnemigo(datos).then((e) => avisar(`«${e.nombre}» ya está en el bestiario.`))}
        />
      </div>

      <Bandeja
        etiqueta="la bandeja del máster"
        novedad={ultimo?.serie}
        asa={
          <>
            <span className="asa-recursos">
              <span>
                <small>{loUltimo ? 'Última tirada' : 'Registro'}</small>
                <span className="turno-de">{loUltimo?.que ?? 'Sin tiradas'}</span>
              </span>
            </span>
            {loUltimo?.total && <span className="cifra">{loUltimo.total}</span>}
          </>
        }
      >
        <DadoGrande ultimo={ultimo} vacio="Lo que tires por los enemigos sale aquí y queda en el registro." />
        <TiradaSuelta
          onTirar={(que, valor) => {
            const t = tirarD100({ habilidad: valor, reglamento });
            const total = valor + t.total;
            const cuentaDe = sumarTirada(numero(valor), t);
            const llega = dificultadAlcanzada(total);
            const remate = t.pifia ? `Pifia de nivel ${t.nivelPifia}` : llega && `Llega a ${llega.nombre} (${llega.valor})`;
            mostrar({ que, total: numero(total), cuenta: cuentaDe, remate: remate || undefined, tono: t.pifia ? 'mal' : undefined });
            apuntar(`${que}: ${total}`, remate && !t.pifia ? `${cuentaDe} · ${remate}` : cuentaDe, { critico: t.pifia });
          }}
        />
        <Registro tiradas={tiradas} propias={propias} onVaciar={vaciar} />
      </Bandeja>
    </div>
  );
}

/** Todavía no hay ninguno en marcha: empezar uno, o mirar cómo acabaron los de antes. */
function SinCombate({
  combates,
  onNuevo,
  onAbrir,
}: {
  combates: Combate[];
  onNuevo: () => void;
  onAbrir: (id: string) => void;
}) {
  return (
    <>
      <div className="vacio">
        <p>
          Eliges quién entra, se tira la iniciativa y el orden queda puesto para toda la mesa. Lo
          que pase dentro lo lleváis vosotros.
        </p>
        <button type="button" className="accion primaria" onClick={onNuevo}>
          <Icono nombre="mas" /> Nuevo combate
        </button>
      </div>
      {combates.length > 0 && (
        <section className="panel">
          <h2>Los de antes</h2>
          <ul className="filas">
            {combates.map((c) => (
              <li key={c.id}>
                <button type="button" className="fila" onClick={() => onAbrir(c.id)}>
                  <strong>{c.nombre || 'Sin nombre'}</strong>
                  <span className="tenue">{describir(c)}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Un dado para lo que no está en ninguna ficha: el guardia que escucha, la puerta que cede. */
function TiradaSuelta({ onTirar }: { onTirar: (que: string, valor: number) => void }) {
  const [que, setQue] = useState('');
  const [valor, setValor] = useState(0);
  const tirar = (e: FormEvent) => {
    e.preventDefault();
    onTirar(que.trim() || 'Tirada suelta', valor);
  };
  return (
    <form className="tirada-suelta" onSubmit={tirar}>
      <div className="campo">
        <label htmlFor="suelta-que">Tirar por algo suelto</label>
        <input id="suelta-que" value={que} placeholder="Advertir del guardia" onChange={(e) => setQue(e.target.value)} />
      </div>
      <CampoNumero id="suelta-valor" etiqueta="Habilidad" valor={valor} onCambiar={setValor} />
      <button type="submit" className="accion"><Icono nombre="dado" /> Tirar</button>
    </form>
  );
}

function Encuentro({
  combate,
  campanaId,
  conMapa,
  fichas,
  resumenes,
  misFichas,
  onGuardarFicha,
  enemigos,
  onGuardarEnemigo,
  cosasPropias,
  reglamento,
  tiradas,
  onCambiar,
  onTerminar,
  onApuntar,
  onMostrar,
}: {
  combate: Combate;
  campanaId: string;
  conMapa: boolean;
  fichas: Personaje[];
  resumenes: Map<string, ResumenDeFicha>;
  misFichas: Personaje[];
  onGuardarFicha: (p: Personaje) => void;
  enemigos: Enemigo[];
  onGuardarEnemigo: (e: Enemigo) => void;
  cosasPropias: CosaMapa[];
  reglamento: Reglamento;
  tiradas: Tirada[];
  onCambiar: (f: Cambio) => void;
  onTerminar: () => void;
  onApuntar: (texto: string, detalle: string, extra?: Partial<Tirada>) => void;
  onMostrar: (r: Omit<Resultado, 'serie'>) => void;
}) {
  const { avisar } = useDialogos();
  const terminado = combate.estado === 'terminado';
  const tirando = tirandoIniciativa(combate);
  const leToca = actuando(combate);
  const enPie = enJuego(combate);
  /*
   * Mientras se escribe una iniciativa la lista se queda como está. Si no, al teclear 1, 12 y
   * 125 se reordenaba tres veces y la casilla se iba de debajo del dedo.
   */
  const [quieto, setQuieto] = useState<string[] | null>(null);
  const enOrden = quieto
    ? [...combate.participantes].sort((a, b) => quieto.indexOf(a.id) - quieto.indexOf(b.id))
    : orden(combate.participantes);

  // Lo que los jugadores han hecho desde su pantalla: su iniciativa y a dónde se han movido.
  useEffect(() => {
    if (terminado || quieto) return;
    onCambiar((c) => recogerDelRegistro(c, tiradas));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiradas, combate.participantes.length, combate.asalto, combate.fase, terminado, quieto]);

  /*
   * Los retratos se copian al combate porque la pantalla de un jugador no tiene las fichas de
   * los demás. Ésta sí, así que es la que se entera de que alguien se lo ha cambiado.
   */
  useEffect(() => {
    if (terminado) return;
    const retratos = new Map<string, string | null>([
      ...fichas.map((p) => [`personaje:${p.id}`, p.retratoId ?? null] as const),
      ...enemigos.map((e) => [`enemigo:${e.id}`, e.imagenId ?? null] as const),
    ]);
    onCambiar((c) => conRetratos(c, retratos));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fichas, enemigos, combate.participantes.length, terminado]);

  /** La vida de uno, y cómo cambiarla si se puede desde aquí. */
  const vidaDe = (p: Participante): { pv: number; pvMax: number; poner?: (pv: number) => void } | null => {
    if (p.tipo === 'enemigo') {
      const e = enemigos.find((x) => x.id === p.refId);
      return e
        ? { pv: pvDe(e, p.id), pvMax: e.puntosVida, poner: (pv) => onGuardarEnemigo(conPV(e, p.id, pv)) }
        : null;
    }
    const r = resumenes.get(p.refId);
    if (!r) return null;
    const mia = misFichas.find((x) => x.id === p.refId);
    return {
      pv: r.pv,
      pvMax: r.pvMax,
      poner: mia && ((pv) => onGuardarFicha({ ...mia, estado: { ...mia.estado, pvActuales: pv } })),
    };
  };

  const quienes = enPie.flatMap((p): Contendiente[] => {
    const vida = vidaDe(p);
    if (p.tipo === 'enemigo') {
      const e = enemigos.find((x) => x.id === p.refId);
      return e && vida
        ? [{ ...contendienteDeEnemigo(e, { id: p.id, nombre: p.nombre, pv: vida.pv }), ponerPV: vida.poner }]
        : [];
    }
    const suya = fichas.find((x) => x.id === p.refId);
    const resumen = resumenes.get(p.refId);
    return suya && resumen
      ? [{ ...contendienteDeFicha(suya, resumen.ficha), id: p.id, nombre: p.nombre, ponerPV: vida?.poner }]
      : [];
  });

  const sinTirar = combate.participantes.filter((p) => p.activo && p.iniciativa === undefined);
  const enemigosSinTirar = sinTirar.filter((p) => p.tipo === 'enemigo');

  /**
   * Tira por unos cuantos. Nunca pisa un número que ya esté: si un jugador ha cantado su
   * tirada, sería muy fácil borrársela sin enterarse.
   */
  const tirarPor = (lista: Participante[], que: string) => {
    const sacado = lista.map((p) => ({ p, t: tirarIniciativa({ reglamento }) }));
    onCambiar((c) =>
      sacado.reduce(
        (x, { p, t }) =>
          x.participantes.find((y) => y.id === p.id)?.iniciativa === undefined ? conTirada(x, p.id, t.total) : x,
        c,
      ),
    );
    for (const { p, t } of sacado) {
      onApuntar(`Iniciativa de ${p.nombre}: ${p.turnoBase + t.total}`, sumarTirada(`${numero(p.turnoBase)} de turno`, t));
    }
    const porOrden = [...sacado].sort((a, b) => b.p.turnoBase + b.t.total - a.p.turnoBase - a.t.total);
    if (porOrden.length === 1) {
      const [{ p, t }] = porOrden;
      onMostrar({ que, total: numero(p.turnoBase + t.total), cuenta: sumarTirada(`${numero(p.turnoBase)} de turno`, t) });
    } else if (porOrden.length > 1) {
      onMostrar({
        que,
        total: numero(porOrden[0].p.turnoBase + porOrden[0].t.total),
        cuenta: porOrden.map(({ p, t }) => `${p.nombre}, ${numero(p.turnoBase + t.total)}`).join(' · '),
      });
    }
  };

  /** Uno suelto, y éste sí repite: se pulsa a propósito, sobre esa fila. */
  const retirar = (p: Participante) => {
    const t = tirarIniciativa({ reglamento });
    const cuentaDe = sumarTirada(`${numero(p.turnoBase)} de turno`, t);
    onCambiar((c) => conTirada(c, p.id, t.total));
    onApuntar(`Iniciativa de ${p.nombre}: ${p.turnoBase + t.total}`, cuentaDe);
    onMostrar({ que: `Iniciativa de ${p.nombre}`, total: numero(p.turnoBase + t.total), cuenta: cuentaDe, tono: t.pifia ? 'mal' : undefined });
  };

  const quitar = (p: Participante) => {
    onCambiar((c) => ({ ...c, participantes: c.participantes.filter((x) => x.id !== p.id) }));
    avisar(`${p.nombre} sale del combate.`, {
      accion: {
        texto: 'Deshacer',
        hacer: () => onCambiar((c) => (c.participantes.some((x) => x.id === p.id) ? c : { ...c, participantes: [...c.participantes, p] })),
      },
    });
  };

  const despues = leToca && enPie[enPie.findIndex((p) => p.id === leToca.id) + 1];

  const mando = (
    <section key="mando" className={`mando-combate${leToca ? ' en-marcha' : ''}`} aria-label="Marcha del combate">
      <p role="status">
        {terminado ? (
          <strong>Terminado{combate.terminadoEn && `, ${cuando(combate.terminadoEn)}`}</strong>
        ) : leToca ? (
          <>
            <span className="tenue">Asalto {combate.asalto}</span>
            <strong>{leToca.nombre}</strong>
            <span className="tenue">{despues ? `después, ${despues.nombre}` : 'es quien cierra el asalto'}</span>
          </>
        ) : (
          <>
            <span className="tenue">{combate.asalto > 0 ? `Asalto ${combate.asalto}` : 'Preparándose'}</span>
            <strong>
              {combate.participantes.length === 0
                ? 'Elige quién entra'
                : sinTirar.length > 0
                  ? `${sinTirar.length === 1 ? 'Falta 1' : `Faltan ${sinTirar.length}`} por tirar iniciativa`
                  : 'Han tirado todos'}
            </strong>
          </>
        )}
      </p>
      {!terminado && (
        <div className="acciones">
          {/* Dos botones y no uno: en una mesa los jugadores tiran su dado, y lo que el máster
              tira de verdad es lo de enfrente. El otro es para quien lo tira todo por aquí. */}
          {enemigosSinTirar.length > 0 && (
            <button type="button" className="accion" onClick={() => tirarPor(enemigosSinTirar, 'Iniciativa de los enemigos')}>
              <Icono nombre="dado" /> Tirar por los enemigos
            </button>
          )}
          {sinTirar.length > enemigosSinTirar.length && (
            <button type="button" className="accion" onClick={() => tirarPor(sinTirar, 'Iniciativa de los que faltaban')}>
              {sinTirar.length === 1 ? 'Tirar por el que falta' : `Tirar por los ${sinTirar.length} que faltan`}
            </button>
          )}
          {combate.estado === 'enCurso' && (
            <button type="button" className="accion callada terminar" onClick={onTerminar}>Terminar</button>
          )}
          {tirando ? (
            <button type="button" className="accion primaria" disabled={enPie.length === 0} onClick={() => onCambiar(empezar)}>
              {combate.estado === 'preparando' ? 'Empezar' : `Empezar el asalto ${combate.asalto}`}
            </button>
          ) : (
            <button
              type="button"
              className="accion primaria"
              onClick={() =>
                onCambiar((c) => siguiente(c, (asalto) => tocaTirar(reglamento.aplicar('asaltosPorIniciativa', { asalto }), asalto)))}
            >
              {esElUltimo(combate) ? `Cerrar el asalto ${combate.asalto}` : <span>Siguiente<span className="si-cabe"> turno</span></span>}
              <Icono nombre="derecha" />
            </button>
          )}
        </div>
      )}
    </section>
  );

  const pista = combate.estado === 'enCurso' && (
    <PistaIniciativa
      key="pista"
      combate={combate}
      parteDe={(p) => {
        const v = vidaDe(p);
        return v && v.pvMax > 0 ? v.pv / v.pvMax : undefined;
      }}
    />
  );

  const ataque = !terminado && leToca && (
    <section key="ataque" className="panel">
      <h2>Ataque</h2>
      <ResolverAsalto
        quienes={quienes}
        leToca={leToca.id}
        reglamento={reglamento}
        onAnotar={(titulo, detalle, critico) => onApuntar(titulo, detalle, { critico })}
      />
    </section>
  );

  const mapa = conMapa && !terminado && (
    <section key="mapa" className="panel">
      <h2>Campo de batalla</h2>
      {combate.mapa ? (
        <MapaBatalla
          combate={combate}
          campanaId={campanaId}
          editable
          onCambiar={onCambiar}
          cosasPropias={cosasPropias}
        />
      ) : (
        <div className="acciones">
          <button type="button" className="accion" onClick={() => onCambiar((c) => ({ ...c, mapa: MAPA_VACIO }))}>
            <Icono nombre="mapa" /> Montar el campo de batalla
          </button>
          <span className="menor tenue">Un fondo con cuadrícula, y cada uno en su casilla.</span>
        </div>
      )}
    </section>
  );

  const lista = combate.participantes.length > 0 && (
    <section key="lista" className="panel">
      <h2>{terminado ? 'Cómo acabó' : 'Quién está'}</h2>
      <table className="combatientes tabla-editor">
        <thead>
          <tr>
            <th>Quién</th>
            <th className="num">Turno</th>
            <th className="num">Iniciativa</th>
            <th className="num">Vida</th>
            {!terminado && <th>En pie</th>}
            {!terminado && <th><span className="solo-lector">Quitar</span></th>}
          </tr>
        </thead>
        <tbody>
          {enOrden.map((p) => (
            <Combatiente
              key={p.id}
              p={p}
              toca={leToca?.id === p.id}
              vida={vidaDe(p)}
              turnoDeSuFicha={p.tipo === 'personaje' ? resumenes.get(p.refId)?.turno : undefined}
              sorprende={
                p.activo && !terminado
                  ? aQuienSorprende(p, combate.participantes, reglamento.aplicar('margenSorpresa', {}))
                  : []
              }
              terminado={terminado}
              onCambiar={(cambios) => onCambiar((c) => conParticipante(c, p.id, cambios))}
              onTirar={() => retirar(p)}
              onQuitar={() => quitar(p)}
              onQuieto={(si) => setQuieto(si ? enOrden.map((x) => x.id) : null)}
            />
          ))}
        </tbody>
      </table>
    </section>
  );

  // No se cierra al empezar: llegan refuerzos, alguien aparece tarde y a veces se olvida uno.
  const entran = !terminado && (
    <QuienEntra
      key="entran"
      combate={combate}
      campanaId={campanaId}
      fichas={fichas}
      resumenes={resumenes}
      enemigos={enemigos}
      onEntrar={(nuevos) => onCambiar((c) => ({ ...c, participantes: [...c.participantes, ...nuevos] }))}
      onSalir={quitar}
    />
  );

  // Lo que hay que hacer ahora va lo primero: montar la mesa, tirar o pelear.
  if (combate.estado === 'preparando') return <>{[mando, entran, lista, mapa]}</>;
  if (leToca) return <>{[mando, pista, ataque, mapa, lista, entran]}</>;
  return <>{[mando, pista, lista, mapa, entran]}</>;
}

function Combatiente({
  p,
  toca,
  vida,
  turnoDeSuFicha,
  sorprende,
  terminado,
  onCambiar,
  onTirar,
  onQuitar,
  onQuieto,
}: {
  p: Participante;
  toca: boolean;
  vida: { pv: number; pvMax: number; poner?: (pv: number) => void } | null;
  /** El turno que tiene ahora su ficha: cambiar de arma lo cambia. */
  turnoDeSuFicha: number | undefined;
  sorprende: Participante[];
  terminado: boolean;
  onCambiar: (cambios: Partial<Participante>) => void;
  onTirar: () => void;
  onQuitar: () => void;
  onQuieto: (si: boolean) => void;
}) {
  const caido = vida !== null && vida.pv <= 0;
  /** Con otro turno de partida, lo que saliera en el dado sigue valiendo. */
  const ponerTurno = (turnoBase: number) =>
    onCambiar({ turnoBase, ...(p.tirada === undefined ? {} : { iniciativa: turnoBase + p.tirada }) });

  return (
    <tr className={p.activo ? undefined : 'fuera'} aria-current={toca ? 'step' : undefined}>
      <td className="quien">
        <div className="con-cara">
          <Anillo
            nombre={p.nombre}
            imagenId={p.retratoId}
            parte={vida && vida.pvMax > 0 ? vida.pv / vida.pvMax : undefined}
            lado={2.6}
            sencillo
          />
          <span>
            <strong>{p.nombre}</strong>
            {toca && <small className="le-toca">Le toca</small>}
            {sorprende.length > 0 && (
              <small>Coge por sorpresa a {sorprende.map((x) => x.nombre).join(', ')} (−90 en su defensa)</small>
            )}
            {!terminado && turnoDeSuFicha !== undefined && turnoDeSuFicha !== p.turnoBase && (
              <small>
                Su ficha tiene ahora turno {numero(turnoDeSuFicha)}.{' '}
                <button type="button" className="enlace" onClick={() => ponerTurno(turnoDeSuFicha)}>Ponérselo</button>
              </small>
            )}
          </span>
        </div>
      </td>
      <td className="num" data-que="Turno">
        {terminado
          ? numero(p.turnoBase)
          : <Numero aria-label={`Turno de ${p.nombre}`} valor={p.turnoBase} onCambiar={ponerTurno} />}
      </td>
      <td className="num" data-que="Iniciativa">
        {terminado ? (
          p.iniciativa === undefined ? '—' : numero(p.iniciativa)
        ) : (
          <span className="con-dado">
            <NumeroOpcional
              className="cifra"
              aria-label={`Iniciativa de ${p.nombre}`}
              valor={p.iniciativa}
              placeholder="—"
              onFocus={() => onQuieto(true)}
              onBlur={() => onQuieto(false)}
              // Escrita a mano ya no es la suma del dado, así que el dado se olvida.
              onCambiar={(iniciativa) => onCambiar({ iniciativa, tirada: undefined })}
            />
            <button
              type="button"
              className="accion callada solo-icono"
              aria-label={`Tirar por ${p.nombre}`}
              title={p.tirada === undefined ? 'Tirar' : `Ha salido ${numero(p.tirada)}. Volver a tirar`}
              onClick={onTirar}
            >
              <Icono nombre="dado" />
            </button>
          </span>
        )}
      </td>
      <td className="num" data-que="Vida">
        {vida === null ? (
          <span className="debil">—</span>
        ) : (
          <span className={`vida-de${caido ? ' alerta' : ''}`}>
            {vida.poner && !terminado
              ? <Numero className="cifra" aria-label={`Vida de ${p.nombre}`} min={0} valor={vida.pv} onCambiar={vida.poner} />
              : <span className="cifra">{vida.pv}</span>}
            <span className="de-tope">/ {vida.pvMax}</span>
            {caido && p.activo && !terminado && (
              <button type="button" className="accion peligro" onClick={() => onCambiar({ activo: false })}>Cae</button>
            )}
          </span>
        )}
      </td>
      {!terminado && (
        <td data-que="En pie">
          <input
            type="checkbox"
            aria-label={`${p.nombre} sigue en pie`}
            checked={p.activo}
            onChange={(e) => onCambiar({ activo: e.target.checked })}
          />
        </td>
      )}
      {!terminado && (
        <td className="quitar">
          <button type="button" className="accion callada solo-icono" aria-label={`Quitar a ${p.nombre}`} title="Quitar del combate" onClick={onQuitar}>
            <Icono nombre="cerrar" />
          </button>
        </td>
      )}
    </tr>
  );
}

/** Elegir quién está en la pelea: los personajes de la mesa y lo que salga del bestiario. */
function QuienEntra({
  combate,
  campanaId,
  fichas,
  resumenes,
  enemigos,
  onEntrar,
  onSalir,
}: {
  combate: Combate;
  campanaId: string;
  fichas: Personaje[];
  resumenes: Map<string, ResumenDeFicha>;
  enemigos: Enemigo[];
  onEntrar: (nuevos: Participante[]) => void;
  onSalir: (p: Participante) => void;
}) {
  const [cantidades, setCantidades] = useState<Record<string, number>>({});
  const porNombre = [...fichas].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  const deAqui = porNombre.filter((p) => p.campanaId === campanaId);
  /*
   * Las de fuera de la mesa no se esconden, pero tampoco estorban: de vez en cuando entra un
   * PNJ con hoja, o el personaje de alguien que viene de visita.
   */
  const deFuera = porNombre.filter((p) => p.campanaId !== campanaId);

  const fila = (p: Personaje) => {
    const suyo = combate.participantes.find((x) => x.tipo === 'personaje' && x.refId === p.id);
    const turno = resumenes.get(p.id)?.turno;
    const nombre = p.nombre || 'Sin nombre';
    return (
      <label key={p.id} className="opcion">
        <input
          type="checkbox"
          checked={Boolean(suyo)}
          onChange={() =>
            suyo
              ? onSalir(suyo)
              : onEntrar([{
                  id: nuevoId(),
                  tipo: 'personaje',
                  refId: p.id,
                  nombre,
                  turnoBase: turno ?? 0,
                  retratoId: p.retratoId ?? null,
                  activo: true,
                }])}
        />
        <span>{nombre}</span>
        <span className="cifra">{turno === undefined ? '…' : numero(turno)}</span>
      </label>
    );
  };

  return (
    <Seccion
      titulo="Quién entra"
      resumen={cuenta(combate.participantes.length, 'apuntado', 'apuntados', 'nadie todavía')}
      abierta={combate.estado === 'preparando'}
    >
      <div className="columnas anchas quien-entra">
        <section>
          <h3>Personajes <span className="menor debil">y su turno</span></h3>
          {deAqui.length === 0 && (
            <p className="tenue">
              Ninguna ficha está en esta campaña. Se mete desde su ficha, en Editar, en Identidad.
            </p>
          )}
          {deAqui.map(fila)}
          {deFuera.length > 0 && (
            <details open={deAqui.length === 0}>
              <summary>Fichas de fuera de esta campaña ({deFuera.length})</summary>
              {deFuera.map(fila)}
            </details>
          )}
        </section>
        <section>
          <h3>Bestiario <span className="menor debil">y su turno</span></h3>
          {enemigos.length === 0 ? (
            <p className="tenue">Esta campaña no tiene enemigos. Se crean o se traen del manual en Bestiario.</p>
          ) : (
            enemigos.map((e) => {
              const nombre = e.nombre || 'Sin nombre';
              return (
                <div key={e.id} className="opcion">
                  <span>{nombre}</span>
                  <span className="cifra">{numero(e.turno)}</span>
                  {/* Con cantidad, porque «hay tres bandidos» es una frase y no tres clics. Cada
                      uno entra con su iniciativa: en Ánima cada bandido actúa en su momento. */}
                  <Numero
                    min={1}
                    max={20}
                    aria-label={`Cuántos ${nombre}`}
                    valor={cantidades[e.id] ?? 1}
                    onCambiar={(n) => setCantidades((c) => ({ ...c, [e.id]: n }))}
                  />
                  <button
                    type="button"
                    className="accion"
                    aria-label={`Añadir ${nombre}`}
                    onClick={() => {
                      const yaHay = combate.participantes.filter((x) => x.refId === e.id).map((x) => x.nombre);
                      onEntrar(nombresNuevos(nombre, cantidades[e.id] ?? 1, yaHay).map((suyo) => ({
                        id: nuevoId(),
                        tipo: 'enemigo',
                        refId: e.id,
                        nombre: suyo,
                        turnoBase: e.turno,
                        retratoId: e.imagenId ?? null,
                        activo: true,
                      })));
                    }}
                  >
                    Añadir
                  </button>
                </div>
              );
            })
          )}
        </section>
      </div>
    </Seccion>
  );
}
