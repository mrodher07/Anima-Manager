import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  SITUACIONES,
  TIPOS_DANO,
  resolverAsalto,
  type HabilidadesArma,
  type ResultadoAsalto,
  type TipoDano,
} from '../motor/combate';
import { describirTirada, type Suerte } from '../motor/dados';
import type { FichaCalculada, Personaje } from '../motor/personaje';
import type { Reglamento } from '../motor/reglamento';
import type { Enemigo } from '../almacen/almacen';
import { Dato } from './Dato';
import { Icono } from './Icono';
import { nombreDano } from './nombres';
import { CampoNumero, NumeroOpcional } from './Numero';
import { Segmentos } from './Segmentos';
import { conSigno, numero } from './texto';

/** Alguien que puede atacar y defenderse, venga de una ficha, del bestiario o de la cabeza. */
export interface Contendiente {
  id: string;
  nombre: string;
  /** Bajo qué título sale en la lista: «En el combate», «Bestiario». */
  grupo?: string;
  /** De qué lado está: de entrada se ataca a alguien del otro. */
  bando: 'personaje' | 'enemigo';
  ataques: { nombre: string; habilidad: number; dano: number; tipos: string[] }[];
  defensas: { nombre: string; habilidad: number; tipo: 'Parada' | 'Esquiva' }[];
  TA: Record<TipoDano, number>;
  pv: number;
  pvMax: number;
  RF?: number;
  suerte?: Suerte;
  /** Deja sus PV en ese número. Sin ella, se dice cuánto pierde y lo apunta quien lo lleve. */
  ponerPV?: (pv: number) => void;
}

const conDefensas = (armas: HabilidadesArma[], esquiva: number): Contendiente['defensas'] => {
  const paradas = armas
    .filter((a) => a.utilizable)
    .map((a) => ({ nombre: `Parada con ${a.arma}`, habilidad: a.parada, tipo: 'Parada' as const }));
  const lista = [
    ...paradas,
    { nombre: 'Esquiva', habilidad: armas[0]?.esquiva ?? esquiva, tipo: 'Esquiva' as const },
  ];
  // Primero la mejor, que es la que pone la hoja.
  return lista.sort((a, b) => b.habilidad - a.habilidad);
};

/** Un personaje, con los números de su ficha. */
export function contendienteDeFicha(personaje: Personaje, ficha: FichaCalculada): Contendiente {
  const c = ficha.combate;
  const utiles = c.armas.filter((a) => a.utilizable);
  return {
    id: `personaje:${personaje.id}`,
    bando: 'personaje',
    nombre: personaje.nombre || 'Sin nombre',
    ataques: utiles.map((a) => ({ nombre: a.arma, habilidad: a.ataque, dano: a.dano, tipos: a.criticos })),
    defensas: utiles.length > 0
      ? conDefensas(utiles, c.HEsquiva.valor)
      : [
          { nombre: 'Parada', habilidad: c.HParada.valor, tipo: 'Parada' },
          { nombre: 'Esquiva', habilidad: c.HEsquiva.valor, tipo: 'Esquiva' },
        ],
    TA: c.proteccion.TA,
    pv: personaje.estado.pvActuales ?? ficha.puntosVida.valor,
    pvMax: ficha.puntosVida.valor,
    RF: ficha.resistencias.RF.valor,
    suerte: { pifia: ficha.efectos.pifia },
  };
}

/** Un enemigo del bestiario. En un combate, `pv` y `nombre` son los de ese bandido y no del tipo. */
export function contendienteDeEnemigo(
  enemigo: Enemigo,
  suyo: { id?: string; nombre?: string; pv?: number } = {},
): Contendiente {
  return {
    id: suyo.id ?? `enemigo:${enemigo.id}`,
    bando: 'enemigo',
    nombre: suyo.nombre ?? (enemigo.nombre || 'Sin nombre'),
    ataques: [{ nombre: 'Su ataque', habilidad: enemigo.ataque, dano: enemigo.dano, tipos: [enemigo.tipoDano] }],
    defensas: [{ nombre: enemigo.tipoDefensa, habilidad: enemigo.defensa, tipo: enemigo.tipoDefensa }],
    TA: enemigo.TA,
    pv: suyo.pv ?? enemigo.pvActuales ?? enemigo.puntosVida,
    pvMax: enemigo.puntosVida,
  };
}

const A_MANO = 'a-mano';
const ORDINALES = ['1.ª', '2.ª', '3.ª', '4.ª', '5.ª o más'];

function Elegir({
  id,
  etiqueta,
  quienes,
  valor,
  onElegir,
}: {
  id: string;
  etiqueta: string;
  quienes: Contendiente[];
  valor: string;
  onElegir: (id: string) => void;
}) {
  const grupos = [...new Set(quienes.map((q) => q.grupo))];
  const opcion = (q: Contendiente) => (
    <option key={q.id} value={q.id}>{q.nombre}</option>
  );
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <select id={id} value={valor} onChange={(e) => onElegir(e.target.value)}>
        {grupos.map((g) =>
          g === undefined ? (
            quienes.filter((q) => !q.grupo).map(opcion)
          ) : (
            <optgroup key={g} label={g}>{quienes.filter((q) => q.grupo === g).map(opcion)}</optgroup>
          ),
        )}
        <option value={A_MANO}>Otro, con los números a mano</option>
      </select>
    </div>
  );
}

/**
 * Quien ha tirado su dado de verdad canta el total y aquí no se tira por él. Es lo normal en
 * una mesa: el máster dice «te ataco con 165» y al jugador sólo le toca defenderse.
 */
function TotalCantado({
  id,
  valor,
  onCambiar,
}: {
  id: string;
  valor: number | undefined;
  onCambiar: (n: number | undefined) => void;
}) {
  return (
    <div className="campo">
      <label htmlFor={id}>Total, si ya ha tirado</label>
      <NumeroOpcional id={id} valor={valor} onCambiar={onCambiar} placeholder="lo tira la app" />
    </div>
  );
}

interface Hecho {
  r: ResultadoAsalto;
  atacante: Contendiente;
  defensor: Contendiente;
  dano: number;
  tipo: string;
  habilidades: [number, number];
  /** Los PV de antes, para poder deshacerlo. */
  antes: number;
  puesto: boolean;
}

function Desenlace({
  hecho,
  onDeshacer,
  onContraatacar,
}: {
  hecho: Hecho;
  onDeshacer: () => void;
  onContraatacar: () => void;
}) {
  const { r, atacante, defensor, dano, tipo, habilidades, antes, puesto } = hecho;
  const cuentaDe = (habilidad: number, total: number, t: ResultadoAsalto['tiradaAtaque']) => {
    if (t.dados.length === 0) return 'total cantado';
    const resto = total - habilidad - t.total;
    return `${numero(habilidad)}${resto !== 0 ? ` ${resto > 0 ? '+' : '−'} ${Math.abs(resto)}` : ''} + ${describirTirada(t)}`;
  };
  return (
    <div className={`desenlace${r.critico ? ' critico' : ''}`} role="status">
      <div className="duelo">
        <div>
          <span className="rotulo">{atacante.nombre} ataca</span>
          <span className="cifra">{numero(r.totalAtaque)}</span>
          <small>{cuentaDe(habilidades[0], r.totalAtaque, r.tiradaAtaque)}</small>
        </div>
        <span className="contra" aria-hidden="true">contra</span>
        <div>
          <span className="rotulo">{defensor.nombre} se defiende</span>
          <span className="cifra">{numero(r.totalDefensa)}</span>
          <small>{cuentaDe(habilidades[1], r.totalDefensa, r.tiradaDefensa)}</small>
        </div>
      </div>

      {r.danoInfligido > 0 ? (
        <>
          <p className="veredicto">
            <strong className="cifra vida">{r.danoInfligido}</strong> PV menos para {defensor.nombre}
          </p>
          <p className="tenue">
            Gana por {r.resultado}, la armadura absorbe {r.absorcion} y queda un margen de {r.margen}: el{' '}
            {r.porcentajeDano} % de {dano} ({nombreDano(tipo).toLowerCase()}).
          </p>
          {r.detalleCritico && (
            <p className="alerta">
              <strong>Crítico de nivel {r.detalleCritico.nivel}.</strong>{' '}
              {r.detalleCritico.totalRF !== undefined && `Su Resistencia Física llega a ${r.detalleCritico.totalRF}. `}
              {r.detalleCritico.efecto}
            </p>
          )}
          <p className="acciones">
            {puesto ? (
              <>
                <span className="tenue">
                  Le quedan {Math.max(0, antes - r.danoInfligido)} de {defensor.pvMax}.
                </span>
                <button type="button" className="accion callada" onClick={onDeshacer}>Deshacer</button>
              </>
            ) : (
              <span className="tenue">Los PV los apunta quien lleve a {defensor.nombre}.</span>
            )}
          </p>
        </>
      ) : (
        <>
          <p className="veredicto">
            {r.impacta ? 'La armadura lo para' : r.contraataque ? `${defensor.nombre} se defiende` : 'Empate'}
          </p>
          <p className="tenue">{r.descripcion}</p>
          {r.contraataque && (
            <p className="acciones">
              <button type="button" className="accion" onClick={onContraatacar}>
                <Icono nombre="girar" /> Contraatacar
                {r.bonoContraataque > 0 && ` con +${r.bonoContraataque}`}
              </button>
            </p>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Resolver un ataque: quién a quién, con qué y desde dónde.
 *
 * Es el mismo para el jugador y para el máster. Con `yo`, uno de los dos lados es siempre
 * ese y sólo se elige si ataca o se defiende.
 */
export function ResolverAsalto({
  quienes,
  yo,
  reglamento,
  modificadorPropio,
  onAnotar,
  leToca,
  aviso,
}: {
  quienes: Contendiente[];
  /** El personaje del que es la pantalla. */
  yo?: Contendiente;
  reglamento: Reglamento;
  /**
   * Lo que suma lo que tenga puesto en la bandeja. Se llama justo al tirar, porque gastar
   * Cansancio es parte de la tirada.
   */
  modificadorPropio?: () => { suma: number; cuenta: string };
  onAnotar: (titulo: string, detalle: string, critico: boolean) => void;
  /** El que actúa ahora mismo en el combate: sale puesto como atacante. */
  leToca?: string;
  aviso?: ReactNode;
}) {
  const [modo, setModo] = useState<'atacar' | 'defender'>('atacar');
  const [elegidos, setElegidos] = useState<{ atacante?: string; defensor?: string }>({});
  const [arma, setArma] = useState(0);
  const [tipoElegido, setTipoElegido] = useState('');
  const [guardia, setGuardia] = useState(0);
  const [situacion, setSituacion] = useState('frente');
  const [vez, setVez] = useState(1);
  const [cantado, setCantado] = useState<{ ataque?: number; defensa?: number }>({});
  const [sueltos, setSueltos] = useState({ ataque: 0, defensa: 0 });
  const [contraataque, setContraataque] = useState(0);
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const [mano, setMano] = useState({ ataque: 60, dano: 40, tipo: 'FIL', defensa: 60, TA: 2, pv: 100 });

  // Al pasar el turno, quien ataca es quien actúa ahora, no a quien se eligió para el anterior.
  useEffect(() => {
    setElegidos((e) => ({ ...e, atacante: undefined }));
    setArma(0);
    setVez(1);
    setContraataque(0);
  }, [leToca]);

  const aMano: Contendiente = useMemo(
    () => ({
      id: A_MANO,
      bando: 'enemigo',
      nombre: 'El otro',
      ataques: [{ nombre: 'Su ataque', habilidad: mano.ataque, dano: mano.dano, tipos: [mano.tipo] }],
      defensas: [{ nombre: 'Su defensa', habilidad: mano.defensa, tipo: 'Parada' }],
      TA: Object.fromEntries(TIPOS_DANO.map((t) => [t, mano.TA])) as Record<TipoDano, number>,
      pv: mano.pv,
      pvMax: mano.pv,
      ponerPV: (pv) => setMano((m) => ({ ...m, pv })),
    }),
    [mano],
  );

  const buscar = (id: string | undefined, enfrente?: Contendiente) => {
    if (id === A_MANO) return aMano;
    const otros = quienes.filter((q) => q.id !== enfrente?.id);
    return otros.find((q) => q.id === id) ?? otros.find((q) => q.bando !== enfrente?.bando) ?? otros[0] ?? aMano;
  };

  const atacante = yo && modo === 'atacar' ? yo : buscar(elegidos.atacante ?? leToca, modo === 'defender' ? yo : undefined);
  const defensor = yo && modo === 'defender' ? yo : buscar(elegidos.defensor, atacante);
  const ataque = atacante.ataques[arma] ?? atacante.ataques[0];
  const defensa = defensor.defensas[guardia] ?? defensor.defensas[0];
  const tipo = ataque?.tipos.includes(tipoElegido) ? tipoElegido : (ataque?.tipos[0] ?? 'CON');
  const como = SITUACIONES.find((s) => s.clave === situacion) ?? SITUACIONES[0];
  const penalizacion = (n: number) => reglamento.aplicar('defensaAdicional', { numero: n });

  const elegir = (lado: 'atacante' | 'defensor', id: string) => {
    setElegidos((e) => ({ ...e, [lado]: id }));
    if (lado === 'atacante') setArma(0);
    else setGuardia(0);
  };

  const resolver = () => {
    if (!ataque || !defensa) return;
    const mio = modificadorPropio?.() ?? { suma: 0, cuenta: '' };
    const deAtaque = (yo && atacante === yo ? mio.suma : sueltos.ataque) + contraataque;
    const deDefensa = (yo && defensor === yo ? mio.suma : sueltos.defensa) + como.defensa;
    const r = resolverAsalto(
      {
        nombre: atacante.nombre,
        habilidadAtaque: ataque.habilidad,
        dano: ataque.dano,
        tipoDano: tipo as TipoDano,
        modificador: deAtaque,
        suerte: atacante.suerte,
        totalCantado: cantado.ataque,
      },
      {
        nombre: defensor.nombre,
        habilidadDefensa: defensa.habilidad,
        tipoDefensa: defensa.tipo,
        TA: defensor.TA,
        pvActuales: defensor.pv,
        pvMaximos: defensor.pvMax,
        modificador: deDefensa,
        suerte: defensor.suerte,
        numeroDefensa: vez,
        RF: defensor.RF,
        totalCantado: cantado.defensa,
      },
      reglamento,
    );
    if (r.danoInfligido > 0) defensor.ponerPV?.(Math.max(0, defensor.pv - r.danoInfligido));
    setHecho({
      r, atacante, defensor, dano: ataque.dano, tipo,
      habilidades: [ataque.habilidad, defensa.habilidad],
      antes: defensor.pv,
      puesto: r.danoInfligido > 0 && Boolean(defensor.ponerPV),
    });
    setCantado({});
    setContraataque(0);

    const titulo = r.descripcion.startsWith(defensor.nombre) || r.descripcion.startsWith(atacante.nombre)
      ? r.descripcion
      : `${atacante.nombre} contra ${defensor.nombre}: ${r.descripcion}`;
    onAnotar(
      titulo,
      `Ataque ${numero(r.totalAtaque)} (${atacante.nombre}, ${ataque.nombre}) · ` +
        `Defensa ${numero(r.totalDefensa)} (${defensor.nombre}, ${defensa.nombre.toLowerCase()}` +
        `${como.clave === 'frente' ? '' : `, ${como.nombre.toLowerCase()}`}${vez > 1 ? `, ${vez}.ª defensa` : ''}) · ` +
        `Resultado ${numero(r.resultado)} − absorción ${r.absorcion} = ${numero(r.margen)}`,
      r.critico || r.tiradaAtaque.pifia || r.tiradaDefensa.pifia,
    );
  };

  const contraatacar = () => {
    if (!hecho) return;
    // El que se defendía ataca, y el que atacaba se defiende.
    if (yo) setModo((m) => (m === 'atacar' ? 'defender' : 'atacar'));
    setElegidos({ atacante: hecho.defensor.id, defensor: hecho.atacante.id });
    setArma(0);
    setGuardia(0);
    setSituacion('frente');
    setContraataque(hecho.r.bonoContraataque);
    setHecho(null);
  };

  return (
    <div className="resolver">
      {yo && (
        <Segmentos
          etiqueta="Atacas o te atacan"
          opciones={[
            { valor: 'atacar', texto: 'Atacar' },
            { valor: 'defender', texto: 'Defenderse' },
          ]}
          valor={modo}
          onElegir={(m) => {
            setModo(m);
            setArma(0);
            setGuardia(0);
            setCantado({});
            setContraataque(0);
            // El de enfrente sigue siendo el mismo, cambie quien cambie de lado.
            setElegidos((e) => ({ atacante: e.defensor, defensor: e.atacante }));
          }}
        />
      )}
      {aviso}

      <div className="lados">
        <section aria-label="Quien ataca">
          <h3>{yo && modo === 'atacar' ? 'Tu ataque' : 'Quien ataca'}</h3>
          {!(yo && modo === 'atacar') && (
            <Elegir id="atacante" etiqueta="Quién" quienes={quienes} valor={atacante.id} onElegir={(id) => elegir('atacante', id)} />
          )}
          {atacante.id === A_MANO ? (
            <div className="rejilla corta">
              <CampoNumero id="mano-ataque" etiqueta="Ataque" valor={mano.ataque} onCambiar={(n) => setMano((m) => ({ ...m, ataque: n }))} />
              <CampoNumero id="mano-dano" etiqueta="Daño" min={0} valor={mano.dano} onCambiar={(n) => setMano((m) => ({ ...m, dano: n }))} />
              <div className="campo">
                <label htmlFor="mano-tipo">Tipo de daño</label>
                <select id="mano-tipo" value={mano.tipo} onChange={(e) => setMano((m) => ({ ...m, tipo: e.target.value }))}>
                  {TIPOS_DANO.map((t) => <option key={t} value={t}>{nombreDano(t)}</option>)}
                </select>
              </div>
            </div>
          ) : !ataque ? (
            <p className="tenue">
              No lleva ningún arma que pueda usar. Se le pone en Editar, en Equipo.
            </p>
          ) : (
            <>
              {atacante.ataques.length > 1 && (
                <div className="campo">
                  <label htmlFor="arma">Arma</label>
                  <select id="arma" value={arma} onChange={(e) => setArma(Number(e.target.value))}>
                    {atacante.ataques.map((a, i) => <option key={i} value={i}>{a.nombre}</option>)}
                  </select>
                </div>
              )}
              <div className="fila-datos">
                <Dato nombre={atacante.ataques.length > 1 ? 'Ataque' : ataque.nombre} valor={numero(ataque.habilidad)} />
                <Dato nombre="Daño" valor={numero(ataque.dano)} nota={ataque.tipos.length === 1 ? nombreDano(tipo).toLowerCase() : undefined} />
              </div>
              {ataque.tipos.length > 1 && (
                <Segmentos
                  etiqueta="Tipo de daño"
                  opciones={ataque.tipos.map((t) => ({ valor: t, texto: nombreDano(t) }))}
                  valor={tipo}
                  onElegir={setTipoElegido}
                />
              )}
            </>
          )}
          {ataque && (
            <div className="rejilla corta">
              <TotalCantado id="total-ataque" valor={cantado.ataque} onCambiar={(n) => setCantado((c) => ({ ...c, ataque: n }))} />
              {!(yo && atacante === yo) && (
                <CampoNumero id="mod-ataque" etiqueta="Modificador" valor={sueltos.ataque} onCambiar={(n) => setSueltos((s) => ({ ...s, ataque: n }))} />
              )}
            </div>
          )}
          {contraataque > 0 && (
            <p className="aviso bien">
              Contraataca con {conSigno(contraataque)}.{' '}
              <button type="button" className="enlace" onClick={() => setContraataque(0)}>Quitarlo</button>
            </p>
          )}
        </section>

        <section aria-label="Quien se defiende">
          <h3>{yo && modo === 'defender' ? 'Tu defensa' : 'Quien se defiende'}</h3>
          {!(yo && modo === 'defender') && (
            <Elegir id="defensor" etiqueta="Quién" quienes={quienes.filter((q) => q.id !== atacante.id)} valor={defensor.id} onElegir={(id) => elegir('defensor', id)} />
          )}
          {defensor.id === A_MANO ? (
            <div className="rejilla corta">
              <CampoNumero id="def" etiqueta="Defensa" valor={mano.defensa} onCambiar={(n) => setMano((m) => ({ ...m, defensa: n }))} />
              <CampoNumero id="ta" etiqueta="TA" min={0} valor={mano.TA} onCambiar={(n) => setMano((m) => ({ ...m, TA: n }))} />
              <CampoNumero id="pve" etiqueta="PV" min={0} valor={mano.pv} onCambiar={(n) => setMano((m) => ({ ...m, pv: n }))} />
            </div>
          ) : (
            <>
              {defensor.defensas.length > 1 && (
                <div className="campo">
                  <label htmlFor="guardia">Cómo</label>
                  <select id="guardia" value={guardia} onChange={(e) => setGuardia(Number(e.target.value))}>
                    {defensor.defensas.map((d, i) => (
                      <option key={i} value={i}>{d.nombre}, {numero(d.habilidad)}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="fila-datos">
                <Dato nombre={defensor.defensas.length > 1 ? 'Defensa' : defensa.nombre} valor={numero(defensa.habilidad)} />
                <Dato nombre={`TA ${nombreDano(tipo).toLowerCase()}`} valor={defensor.TA[tipo as TipoDano] ?? 0} />
                <Dato nombre="PV" valor={<>{defensor.pv}<span className="de-tope"> / {defensor.pvMax}</span></>} />
              </div>
              {defensor.ponerPV && defensor.pv < defensor.pvMax && !(yo && defensor === yo) && (
                <p>
                  <button type="button" className="enlace" onClick={() => defensor.ponerPV!(defensor.pvMax)}>
                    Curar del todo a {defensor.nombre}
                  </button>
                </p>
              )}
            </>
          )}
          <Segmentos
            etiqueta="Por dónde le llega"
            opciones={SITUACIONES.map((s) => ({
              valor: s.clave,
              texto: s.nombre,
              titulo: s.defensa
                ? `${numero(s.defensa)} a su defensa${s.ataque ? `, y ${numero(s.ataque)} si ataca estando así` : ''}`
                : 'Sin penalizador',
            }))}
            valor={situacion}
            onElegir={setSituacion}
          />
          <div className="rejilla corta">
            <div className="campo">
              <label htmlFor="vez">Defensa de este asalto</label>
              <select id="vez" value={vez} onChange={(e) => setVez(Number(e.target.value))}>
                {ORDINALES.map((o, i) => {
                  const p = penalizacion(i + 1);
                  return <option key={o} value={i + 1}>{o}{p !== 0 ? `, ${numero(p)}` : ''}</option>;
                })}
              </select>
            </div>
            <TotalCantado id="total-defensa" valor={cantado.defensa} onCambiar={(n) => setCantado((c) => ({ ...c, defensa: n }))} />
            {!(yo && defensor === yo) && (
              <CampoNumero id="mod-defensa" etiqueta="Modificador" valor={sueltos.defensa} onCambiar={(n) => setSueltos((s) => ({ ...s, defensa: n }))} />
            )}
          </div>
        </section>
      </div>

      <p className="acciones">
        <button type="button" className="accion primaria" disabled={!ataque} onClick={resolver}>
          <Icono nombre="espada" />
          {!yo ? 'Resolver el ataque' : modo === 'atacar' ? 'Atacar' : 'Defenderse'}
        </button>
        {yo && <span className="menor debil">Cuentan el modificador y el Cansancio que pongas en la bandeja.</span>}
      </p>

      {hecho && (
        <Desenlace
          hecho={hecho}
          onDeshacer={() => {
            // Sobre el de ahora, no sobre el de entonces: puede haber cambiado algo más.
            const id = hecho.defensor.id;
            const actual = yo?.id === id ? yo : id === A_MANO ? aMano : quienes.find((q) => q.id === id);
            actual?.ponerPV?.(hecho.antes);
            setHecho({ ...hecho, puesto: false });
          }}
          onContraatacar={contraatacar}
        />
      )}
    </div>
  );
}
