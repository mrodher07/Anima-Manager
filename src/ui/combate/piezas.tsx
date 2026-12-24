import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { SITUACIONES, TIPOS_DANO } from '../../motor/combate';
import { actuando, enJuego, type Combate } from '../../motor/combatePorTurnos';
import { Emergente } from '../Emergente';
import { Cara } from '../escena/Retrato';
import { Icono } from '../Icono';
import { nombreDano } from '../nombres';
import { NumeroOpcional } from '../Numero';
import { Segmentos } from '../Segmentos';
import { nombreCorto, numero } from '../texto';
import { A_MANO, type Asalto, type MedioAsalto } from './asalto';
import { OpcionesDe, ORDINALES } from './Elegir';
import type { rotulosDe } from './escenario';
import type { Lectura, Total } from './lectura';
import type { EstadoTurno } from './turno';

/*
 * Las piezas del combate de un personaje. Los tres estilos usan las mismas: lo que cambia es
 * dónde van y cómo se pintan, y de eso se encargan `Campo`, `Vinetas` y `Vidriera` con su hoja.
 */

/**
 * Un nombre que se queda en lo justo donde no cabe entero, y sólo en la cara donde no cabe de
 * ninguna manera. Quien lo escucha lo oye siempre, y siempre entero.
 */
export function Nombre({ de, como: Como = 'span' }: { de: string; como?: 'span' | 'strong' }) {
  const corto = nombreCorto(de);
  return (
    <>
      <span className="solo-lector">{de}</span>
      <Como className="nombre" aria-hidden="true">
        {corto === de ? de : <><span className="largo">{de}</span><span className="corto">{corto}</span></>}
      </Como>
    </>
  );
}

/** De quién es el turno y en qué combate estamos. */
export function DeQuien({ titulo, detalle, asalto, nombre }: ReturnType<typeof rotulosDe>) {
  return (
    <div className="de-quien" role="status">
      <h1 className={titulo.length > 14 ? 'largo' : undefined}>{titulo}</h1>
      <p>
        {detalle && <strong>{detalle}. </strong>}
        {asalto && <span className="asalto">{asalto}<span className="donde">. </span></span>}
        <span className="donde">{nombre}</span>
      </p>
    </div>
  );
}

/**
 * El orden de iniciativa, con la cara de cada uno. Quien actúa va marcado y quien ya lo ha
 * hecho, apagado. Tocando a alguien se le elige como rival.
 */
export function Orden({
  combate,
  personajeId,
  rivalId,
  onElegir,
}: {
  combate: Combate;
  personajeId: string;
  rivalId?: string;
  onElegir: (id: string) => void;
}) {
  const lista = enJuego(combate);
  const leToca = actuando(combate);
  const donde = leToca ? lista.findIndex((p) => p.id === leToca.id) : -1;

  // Si no caben todos, a la vista el que actúa.
  const fila = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const caja = fila.current;
    const actual = caja?.querySelector<HTMLElement>('[aria-current]');
    if (caja && actual) caja.scrollLeft = actual.offsetLeft - (caja.clientWidth - actual.offsetWidth) / 2;
  }, [leToca?.id, lista.length]);

  return (
    <ol ref={fila} className={`orden${lista.length > 7 ? ' muchos' : ''}`} aria-label="Orden de iniciativa">
      {lista.map((p, i) => {
        const soyYo = p.tipo === 'personaje' && p.refId === personajeId;
        const dentro = (
          <>
            <Cara id={p.retratoId} nombre={p.nombre} />
            <span className="cifra">{p.iniciativa === undefined ? '—' : numero(p.iniciativa)}</span>
            <Nombre de={p.nombre} />
          </>
        );
        return (
          <li
            key={p.id}
            aria-current={p.id === leToca?.id ? 'step' : undefined}
            className={[p.tipo, soyYo ? 'yo' : '', i < donde ? 'ya' : ''].filter(Boolean).join(' ')}
          >
            {soyYo ? <span>{dentro}</span> : (
              <button
                type="button"
                aria-pressed={p.id === rivalId}
                title={`Elegir a ${p.nombre}`}
                onClick={() => onElegir(p.id)}
              >
                {dentro}
              </button>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * El de enfrente: su cara, su nombre y lo lejos que está. Encima lleva una lista invisible, así
 * que tocarlo es elegir a otro, también con el teclado y sin mapa.
 */
export function Contra({
  asalto,
  rotulo,
  lejos,
  grande,
  donde,
}: {
  asalto: Asalto;
  rotulo: string;
  /** «A 10 m», si se sabe. */
  lejos?: string;
  /** Si el estilo enseña al rival en grande, y dónde tiene que quedar su cara. */
  grande?: boolean;
  donde?: [x: number, y: number];
}) {
  const { rival, lista, elegirRival } = asalto;
  return (
    <div className={`enfrente ${rival.bando}`}>
      <Cara id={rival.retratoId} nombre={rival.nombre} grande={grande} donde={donde} />
      <span className="quien-es">
        <span className="rotulo">{rotulo}</span>
        <Nombre de={rival.nombre} como="strong" />
        {lejos && <span className="lejos-de">{lejos}</span>}
      </span>
      <Icono nombre="abajo" />
      <select aria-label={rotulo} value={rival.id} onChange={(e) => elegirRival(e.target.value)}>
        <OpcionesDe quienes={lista.filter((q) => q.id !== A_MANO)} otro="Otro que no está en la lista" />
      </select>
    </div>
  );
}

function Cuanto({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
  return (
    <span className="cuanto-hace">
      <span className="rotulo">{rotulo}</span>
      <strong className="cifra">{valor}</strong>
    </span>
  );
}

/** Con qué ataco, o con qué me defiendo: el arma, sus dos números y de qué forma. */
export function Arma({ asalto, partes = ['nombre', 'cifras', 'forma'] }: {
  asalto: Asalto;
  /** Qué enseñar y en qué orden: cada estilo lo reparte a su manera. */
  partes?: ('nombre' | 'cifras' | 'forma')[];
}) {
  const { modo, atacante, defensor, ataque, defensa } = asalto;
  if (modo === 'atacar' && !ataque) {
    return partes.includes('nombre')
      ? <p className="sin-arma">No llevas ningún arma que puedas usar. Se pone en Editar, en Equipo.</p>
      : null;
  }

  // Con un arma se para o se esquiva. Con dos o más hay varias maneras de parar, y es una lista.
  const pocas = defensor.defensas.length <= 2;
  const verbo = (tipo: string) => (tipo === 'Parada' ? 'Parar' : 'Esquivar');
  const pintar = {
    nombre: () => {
      if (modo === 'defender') {
        return pocas ? <strong className="con-que">Cómo te defiendes</strong> : (
          <select
            className="con-que"
            aria-label="Cómo te defiendes"
            value={asalto.guardia}
            onChange={(e) => asalto.setGuardia(Number(e.target.value))}
          >
            {defensor.defensas.map((d, i) => <option key={i} value={i}>{d.nombre}</option>)}
          </select>
        );
      }
      return atacante.ataques.length === 1 ? <strong className="con-que">{ataque.nombre}</strong> : (
        <select
          className="con-que"
          aria-label="Con qué atacas"
          value={asalto.arma}
          onChange={(e) => asalto.setArma(Number(e.target.value))}
        >
          {atacante.ataques.map((x, i) => <option key={i} value={i}>{x.nombre}</option>)}
        </select>
      );
    },
    cifras: () => (
      <div className="cifras">
        {modo === 'atacar' ? (
          <>
            <Cuanto rotulo="Ataque" valor={numero(ataque.habilidad)} />
            <Cuanto rotulo="Daño" valor={numero(ataque.dano)} />
          </>
        ) : pocas ? (
          defensor.defensas.map((d) => <Cuanto key={d.nombre} rotulo={d.tipo} valor={numero(d.habilidad)} />)
        ) : (
          <Cuanto rotulo={defensa.tipo} valor={numero(defensa.habilidad)} />
        )}
      </div>
    ),
    forma: () => {
      if (modo === 'defender') {
        return pocas && defensor.defensas.length > 1 ? (
          <Segmentos
            etiqueta="Cómo te defiendes"
            opciones={defensor.defensas.map((d, i) => ({ valor: i, texto: verbo(d.tipo), titulo: d.nombre }))}
            valor={asalto.guardia}
            onElegir={asalto.setGuardia}
          />
        ) : null;
      }
      return ataque.tipos.length > 1 ? (
        <Segmentos
          etiqueta="Tipo de daño"
          opciones={ataque.tipos.map((t) => ({ valor: t, texto: nombreDano(t) }))}
          valor={asalto.tipo}
          onElegir={asalto.setTipo}
        />
      ) : <p className="unica-forma">{nombreDano(asalto.tipo)}</p>;
    },
  };
  return <>{partes.map((p) => <Parte key={p}>{pintar[p]()}</Parte>)}</>;
}
const Parte = ({ children }: { children: ReactNode }) => <>{children}</>;

const LADO: Record<string, string> = { frente: 'Frente', flanco: 'Flanco', espalda: 'Espalda', sorpresa: 'Sorpresa' };

/** Por dónde llega el golpe, con lo que le quita a quien se defiende. */
export function PorDonde({ asalto }: { asalto: Asalto }) {
  return (
    <Segmentos
      etiqueta={asalto.modo === 'atacar' ? 'Por dónde le llega' : 'Por dónde te llega'}
      opciones={SITUACIONES.map((s) => ({
        valor: s.clave,
        texto: <>{LADO[s.clave] ?? s.nombre}{s.defensa !== 0 && <> <span>{numero(s.defensa)}</span></>}</>,
        titulo: s.defensa
          ? `${s.nombre}: ${numero(s.defensa)} a la defensa${s.ataque ? `, y ${numero(s.ataque)} al atacar estando así` : ''}`
          : `${s.nombre}: sin penalizador`,
      }))}
      valor={asalto.situacion}
      onElegir={asalto.setSituacion}
    />
  );
}

/** Lo que hay puesto, en una frase, para cuando los ajustes están recogidos. */
export const resumenDe = (asalto: Asalto, puesto: string): string =>
  `${asalto.como.nombre}, ${puesto.charAt(0).toLowerCase()}${puesto.slice(1)}` +
  (asalto.vez > 1 ? `, ${ORDINALES[asalto.vez - 1]} defensa` : '');

/** Un número con su nombre encima, que puede quedarse sin poner. */
function Casilla({ id, nombre, valor, onCambiar, vacio, min }: {
  id: string;
  nombre: string;
  valor: number | undefined;
  onCambiar: (n: number | undefined) => void;
  vacio?: string;
  min?: number;
}) {
  return (
    <div className="campo">
      <label htmlFor={id}>{nombre}</label>
      <NumeroOpcional id={id} valor={valor} onCambiar={onCambiar} min={min} placeholder={vacio} />
    </div>
  );
}

function TipoDeDano({ id, valor, onCambiar }: { id: string; valor: string; onCambiar: (t: string) => void }) {
  return (
    <div className="campo">
      <label htmlFor={id}>Tipo de daño</label>
      <select id={id} value={valor} onChange={(e) => onCambiar(e.target.value)}>
        {TIPOS_DANO.map((t) => <option key={t} value={t}>{nombreDano(t)}</option>)}
      </select>
    </div>
  );
}

/** Lo que no hace falta casi nunca: los dados de verdad, los números del otro y las defensas de más. */
export function MasOpciones({ asalto, boton, claseDelBoton }: {
  asalto: Asalto;
  boton: ReactNode;
  claseDelBoton?: string;
}) {
  const { modo, rival, suyos, cantado, setCantado, cambiarMano, vez, setVez, penalizacion, ataque, defensa } = asalto;
  const ataco = modo === 'atacar';
  const mio = ataco ? 'ataque' : 'defensa';
  const suyo = ataco ? 'defensa' : 'ataque';
  const poner = (cambios: Parameters<typeof cambiarMano>[1]) => cambiarMano(rival.id, cambios);
  // Lo que ya se sabe de él, porque está en el bestiario de este aparato.
  const sabido = (n: number | undefined) => (n === undefined ? 'no se sabe' : numero(n));
  const TA = rival.TA[asalto.tipo as keyof typeof rival.TA];
  return (
    <Emergente
      clase="mas-opciones"
      claseDelBoton={claseDelBoton}
      boton={boton}
      etiqueta="Más opciones"
      titulo="Más opciones"
    >
      <h3>Con dados de verdad</h3>
      <div className="rejilla corta">
        <Casilla
          id="mi-total" nombre={ataco ? 'Tu ataque ya tirado' : 'Tu defensa ya tirada'} vacio="lo tira la app"
          valor={cantado[mio]} onCambiar={(n) => setCantado((c) => ({ ...c, [mio]: n }))}
        />
        <Casilla
          id="su-total" nombre={ataco ? 'Su defensa ya tirada' : 'Su ataque ya tirado'}
          vacio={(ataco ? defensa : ataque) ? 'lo tira la app' : 'no se sabe'}
          valor={cantado[suyo]} onCambiar={(n) => setCantado((c) => ({ ...c, [suyo]: n }))}
        />
      </div>
      <h3>Lo que sabes de {rival.nombre}</h3>
      <div className="rejilla corta">
        {ataco ? (
          <>
            <Casilla id="su-defensa" nombre="Defensa" vacio={sabido(defensa?.habilidad)} valor={suyos.defensa} onCambiar={(n) => poner({ defensa: n })} />
            <Casilla id="su-ta" nombre="Armadura (TA)" min={0} vacio={defensa ? sabido(TA) : 'no se sabe'} valor={suyos.TA} onCambiar={(n) => poner({ TA: n })} />
            <Casilla
              id="sus-pv" nombre="PV que le quedan" min={0}
              vacio={Number.isFinite(rival.pv) ? numero(rival.pv) : 'no se sabe'}
              valor={suyos.pv} onCambiar={(n) => poner({ pv: n })}
            />
          </>
        ) : (
          <>
            <Casilla id="su-ataque" nombre="Ataque" vacio={sabido(ataque?.habilidad)} valor={suyos.ataque} onCambiar={(n) => poner({ ataque: n })} />
            <Casilla id="su-dano" nombre="Daño" min={0} vacio={sabido(ataque?.dano)} valor={suyos.dano} onCambiar={(n) => poner({ dano: n })} />
            <TipoDeDano id="su-tipo" valor={suyos.tipo ?? asalto.tipo} onCambiar={(t) => poner({ tipo: t })} />
          </>
        )}
      </div>
      <div className="campo cuantas-defensas">
        <label htmlFor="vez">{ataco ? 'Cuántas veces se ha defendido ya' : 'Qué defensa de este asalto es'}</label>
        <select id="vez" value={vez} onChange={(e) => setVez(Number(e.target.value))}>
          {ORDINALES.map((o, i) => {
            const p = penalizacion(i + 1);
            return (
              <option key={o} value={i + 1}>
                {ataco ? (i === 0 ? 'Ninguna' : `Es su ${o} defensa`) : `${o}`}{p !== 0 ? ` (${numero(p)})` : ''}
              </option>
            );
          })}
        </select>
      </div>
    </Emergente>
  );
}

/** El bono con el que se devuelve el golpe, mientras no se use. */
export function BonoPuesto({ asalto }: { asalto: Asalto }) {
  if (asalto.contraataque <= 0) return null;
  return (
    <p className="bono-puesto">
      Contraataque +{asalto.contraataque}
      <button type="button" aria-label="Quitar el bono del contraataque" onClick={() => asalto.setContraataque(0)}>
        <Icono nombre="cerrar" />
      </button>
    </p>
  );
}

/** Lo que se tarda en soltar el botón de atacar, para que un doble toque no deshaga lo hecho. */
const REPOSO = 500;
let tiradoEn = -REPOSO;
const conReposo = (cosa: () => void) => () => { if (performance.now() - tiradoEn >= REPOSO) cosa(); };

/**
 * El botón grande. Es siempre lo que toca: tirar la iniciativa si falta la mía, atacar o
 * defenderme.
 */
export function Tajo({ asalto, turno, onIniciativa, fondo }: {
  asalto: Asalto;
  turno?: EstadoTurno;
  onIniciativa: () => void;
  /** Lo que lleva dibujado detrás, en los estilos en los que no es un botón cuadrado. */
  fondo?: ReactNode;
}) {
  const ataco = asalto.modo === 'atacar';
  // Sin iniciativa no hay turno en el que atacar, pero defenderse se puede siempre.
  if (turno?.faltaLaMia && ataco) {
    return (
      <button type="button" className="tajo de-iniciativa" onClick={onIniciativa}>
        {fondo}<Icono nombre="dado" /> <span>Tirar mi iniciativa</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      className="tajo"
      disabled={!asalto.puede}
      onClick={() => { tiradoEn = performance.now(); asalto.resolver(); }}
    >
      {fondo}<Icono nombre={ataco ? 'espada' : 'escudo'} /> <span>{ataco ? 'Atacar' : 'Defenderse'}</span>
    </button>
  );
}

/** Lo que no toca, pero se puede: defenderse en el turno de uno, atacar en el de otro. */
export function OtraAccion({ asalto, turno }: { asalto: Asalto; turno?: EstadoTurno }) {
  const ataco = asalto.modo === 'atacar';
  const falta = turno?.faltaLaMia === true;
  return (
    <button type="button" className="accion otra" onClick={() => asalto.cambiarModo(ataco ? 'defender' : 'atacar')}>
      <Icono nombre={ataco ? 'escudo' : falta ? 'dado' : 'espada'} />
      {ataco ? 'Defenderse' : falta ? 'Iniciativa' : 'Atacar'}
    </button>
  );
}

/** Lo que se hace con el resultado delante: devolver el golpe, darlo por visto o deshacerlo. */
export function Despues({ asalto, lectura, fondo }: { asalto: Asalto; lectura: Lectura; fondo?: ReactNode }) {
  const vuelve = lectura.contraataque;
  return (
    <div className="golpes despues">
      {vuelve !== undefined && (
        <button type="button" className="tajo" onClick={conReposo(asalto.contraatacar)}>
          {fondo}
          <Icono nombre="espada" />
          <span>Contraatacar{vuelve > 0 && <small> con +{vuelve}</small>}</span>
        </button>
      )}
      <button type="button" className={`accion${vuelve === undefined ? ' listo' : ''}`} onClick={conReposo(asalto.cerrar)}>
        <Icono nombre="bien" /> Listo
      </button>
      {asalto.hecho?.clase === 'entero' && (
        <button type="button" className="accion deshacer" onClick={conReposo(asalto.deshacer)}>
          <Icono nombre="girar" /> Deshacer
        </button>
      )}
    </div>
  );
}

/** El botón grande y los de al lado, juntos: así los llevan los estilos que los ponen en fila. */
export function Golpes({ asalto, lectura, turno, onIniciativa, mas }: {
  asalto: Asalto;
  lectura?: Lectura;
  turno?: EstadoTurno;
  onIniciativa: () => void;
  /** El botón de más opciones. */
  mas?: ReactNode;
}) {
  if (lectura) return <Despues asalto={asalto} lectura={lectura} />;
  return (
    <div className="golpes">
      <Tajo asalto={asalto} turno={turno} onIniciativa={onIniciativa} />
      <OtraAccion asalto={asalto} turno={turno} />
      {mas}
    </div>
  );
}

/** Los botones que llevan a lo que hay más abajo en la página. */
export function MasAbajo({ sitios }: { sitios: { id: string; texto: string }[] }) {
  return (
    <>
      {sitios.map((x) => (
        <button
          key={x.id}
          type="button"
          className="accion"
          onClick={() => document.getElementById(x.id)?.scrollIntoView({ behavior: 'smooth' })}
        >
          {x.texto} <Icono nombre="abajo" />
        </button>
      ))}
    </>
  );
}

function UnTotal({ t, clase }: { t: Total; clase: string }) {
  return (
    <span className={`un-total ${clase}`}>
      <span className="rotulo">{t.rotulo}</span>
      <strong className="cifra">{t.total}</strong>
      <span className="cuenta">{t.cuenta}</span>
    </span>
  );
}

/** Los dos números, enfrentados. */
export function Totales({ lectura }: { lectura: Lectura }) {
  return (
    <div className="totales">
      <UnTotal t={lectura.mio} clase="mio" />
      {lectura.suyo && (
        <>
          <span className="contra">contra</span>
          <UnTotal t={lectura.suyo} clase="suyo" />
        </>
      )}
    </div>
  );
}

/** En qué ha quedado, y lo que significa. */
export function EnQueQueda({ lectura }: { lectura: Lectura }) {
  return (
    <div className={`en-que-queda ${lectura.tono}`}>
      <strong className="titular">{lectura.titulo}</strong>
      {lectura.detalles.map((d) => <p key={d}>{d}</p>)}
      {lectura.critico && (
        <>
          <strong className="critico-de">Crítico de nivel {lectura.critico.nivel}</strong>
          <p className="efecto">{lectura.critico.texto}</p>
        </>
      )}
    </div>
  );
}

/** Con lo mío tirado, lo que tiene que decir el otro para saber en qué acaba. */
function LoSuyo({ asalto, medio }: { asalto: Asalto; medio: MedioAsalto }) {
  const [total, setTotal] = useState(medio.suyo.total);
  const [TA, setTA] = useState(medio.suyo.TA);
  const [dano, setDano] = useState(medio.suyo.dano);
  const [tipo, setTipo] = useState(medio.suyo.tipo ?? 'FIL');
  const ataco = medio.lado === 'ataque';
  const listo = total !== undefined && (ataco ? TA !== undefined : dano !== undefined);
  const ver = (e: FormEvent) => {
    e.preventDefault();
    if (total !== undefined) asalto.completar({ total, TA, dano, tipo });
  };
  return (
    <form className="lo-suyo" onSubmit={ver}>
      <Casilla id="dice-total" nombre={ataco ? 'Su defensa' : 'Su ataque'} valor={total} onCambiar={setTotal} />
      {ataco ? (
        <Casilla id="dice-ta" nombre="Su TA" min={0} valor={TA} onCambiar={setTA} />
      ) : (
        <>
          <Casilla id="dice-dano" nombre="Su daño" min={0} valor={dano} onCambiar={setDano} />
          <TipoDeDano id="dice-tipo" valor={tipo} onCambiar={setTipo} />
        </>
      )}
      <button type="submit" className="accion" disabled={!listo}>{ataco ? 'Ver el daño' : 'Ver qué me hace'}</button>
    </form>
  );
}

/** Lo que ha pasado, entero. Al salir se lleva el foco, para que el teclado siga desde aquí. */
export function Desenlace({ asalto, lectura, children }: { asalto: Asalto; lectura: Lectura; children?: ReactNode }) {
  const caja = useRef<HTMLDivElement>(null);
  const { hecho } = asalto;
  useEffect(() => { caja.current?.focus({ preventScroll: true }); }, [hecho]);
  const falta = hecho?.clase === 'medio' && !(hecho.lado === 'ataque' && hecho.tirada.pifia);
  return (
    <div ref={caja} tabIndex={-1} className={`celda en-que-acaba ${lectura.tono}`} role="status">
      <Totales lectura={lectura} />
      <EnQueQueda lectura={lectura} />
      {falta && <LoSuyo key={hecho.total} asalto={asalto} medio={hecho} />}
      {children}
    </div>
  );
}
