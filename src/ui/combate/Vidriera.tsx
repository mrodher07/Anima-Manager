import { useEffect, useRef, useState, type ReactNode } from 'react';
import { actuando, enJuego, type Combate } from '../../motor/combatePorTurnos';
import { Cara } from '../escena/Retrato';
import { Roseton, Rubi, conGrados } from '../escena/Roseton';
import { girarHasta, losQueCaben, reparto } from '../escena/roseton';
import { Icono } from '../Icono';
import { Cuaderno, Medidores, Situacion, loPuesto } from '../Mando';
import { BAJO, EN_LA_MANO, ESTRECHO, TUMBADO, useAltos, useMedia } from '../medir';
import type { MesaPersonaje } from '../mesaPersonaje';
import { numero } from '../texto';
import { A_MANO, type Contendiente } from './asalto';
import { rotulosDe, type PropsEscenario } from './escenario';
import type { Lectura } from './lectura';
import {
  Arma, BonoPuesto, Contra, Desenlace, Despues, MasAbajo, MasOpciones, Nombre, OtraAccion, PorDonde, Tajo, resumenDe,
} from './piezas';

interface EnLaRosa {
  id: string;
  nombre: string;
  retratoId?: string | null;
  bando: 'personaje' | 'enemigo';
  /** Su iniciativa. Sin combate no hay. */
  cifra?: string;
  /** Si es quien actúa, o si ya lo ha hecho en este asalto. */
  estado: '' | 'actua' | 'ya';
  soyYo: boolean;
}

/** Quiénes van en la rosa y por cuál se empieza: por quien actúa, que queda arriba. */
function quienesVan(combate: Combate | null, personajeId: string, yo: Contendiente, rival: Contendiente) {
  if (!combate) {
    const dos = [yo, ...(rival.id === A_MANO ? [] : [rival])];
    return {
      lista: dos.map((c, i): EnLaRosa => ({
        id: c.id, nombre: c.nombre, retratoId: c.retratoId, bando: c.bando, estado: '', soyYo: i === 0,
      })),
      desde: 0,
    };
  }
  const orden = enJuego(combate);
  const leToca = actuando(combate);
  const donde = leToca ? orden.findIndex((p) => p.id === leToca.id) : -1;
  return {
    lista: orden.map((p, i): EnLaRosa => ({
      id: p.id,
      nombre: p.nombre,
      retratoId: p.retratoId,
      bando: p.tipo,
      cifra: p.iniciativa === undefined ? '—' : numero(p.iniciativa),
      estado: i === donde ? 'actua' : i < donde ? 'ya' : '',
      soyYo: p.tipo === 'personaje' && p.refId === personajeId,
    })),
    desde: Math.max(0, donde),
  };
}

/**
 * La rosa de los turnos: un pétalo por participante, azul o rojo según el bando. Quien actúa está
 * arriba y encendido; los siguientes, en el sentido del reloj. Tocando a alguien se le elige como
 * rival, y en el centro va el botón de atacar.
 */
function RosaDeTurnos({ combate, personajeId, yo, rival, mesa, onElegir, children }: {
  combate: Combate | null;
  personajeId: string;
  yo: Contendiente;
  rival: Contendiente;
  mesa: MesaPersonaje;
  onElegir: (id: string) => void;
  children: ReactNode;
}) {
  const { lista, desde } = quienesVan(combate, personajeId, yo, rival);
  const { dentro, fuera } = losQueCaben(lista, desde, [lista.find((p) => p.soyYo)?.id, rival.id]);
  const { petalos: n, cada } = reparto(dentro.length + (fuera > 0 ? 1 : 0));

  // Al pasar el turno la rosa gira. Cada uno sigue desde donde estaba, sin dar la vuelta entera.
  const antes = useRef(new Map<string, number>());
  const sitios = dentro.map((p, i) => ({ ...p, grados: girarHasta((i * cada * 360) / n, antes.current.get(p.id)) }));
  useEffect(() => { antes.current = new Map(sitios.map((p) => [p.id, p.grados])); });

  const vida = mesa.recursos.find((r) => r.clave === 'pvActuales');
  const losDemas = ((n - 1) * 360) / n;
  const petalos = sitios.flatMap((p) => [
    { id: p.id, grados: p.grados, clase: `${p.bando} ${p.estado}` },
    ...Array.from({ length: cada - 1 }, (_, k) => ({
      id: `${p.id}-${k}`, grados: p.grados + ((k + 1) * 360) / n, clase: 'adorno',
    })),
  ]);
  if (fuera > 0) petalos.push({ id: 'los-demas', grados: losDemas, clase: 'resto' });

  return (
    <Roseton n={n} petalos={petalos} vida={vida} clase="de-turnos">
      <ol aria-label="Orden de iniciativa">
        {sitios.map((p) => {
          const dentro = (
            <>
              <Cara id={p.retratoId} nombre={p.nombre} />
              <span className="chapa">
                <Nombre de={p.nombre} />{p.cifra && <> <span className="cifra">{p.cifra}</span></>}
              </span>
            </>
          );
          const clase = ['en-su-petalo', p.bando, p.estado, p.soyYo ? 'yo' : ''].filter(Boolean).join(' ');
          return (
            <li key={p.id} aria-current={p.estado === 'actua' ? 'step' : undefined} style={conGrados(p.grados)}>
              {p.soyYo ? <span className={clase}>{dentro}</span> : (
                <button
                  type="button"
                  className={clase}
                  aria-pressed={p.id === rival.id}
                  title={`Elegir a ${p.nombre}`}
                  onClick={() => onElegir(p.id)}
                >
                  {dentro}
                </button>
              )}
            </li>
          );
        })}
        {fuera > 0 && (
          <li style={conGrados(losDemas)}>
            <span className="en-su-petalo resto">+{fuera}<span className="solo-lector"> más</span></span>
          </li>
        )}
      </ol>
      <div className="corazon">{children}</div>
    </Roseton>
  );
}

/** Lo que ha pasado, en el centro. Escrito para leerlo va con el resto, así que esto no se repite. */
const Veredicto = ({ lectura }: { lectura: Lectura }) => (
  <div className={`veredicto ${lectura.tono}`} aria-hidden="true">
    <strong className={lectura.titulo.length > 13 ? 'largo' : undefined}>{lectura.titulo}</strong>
  </div>
);

/**
 * El combate en «Vidriera»: a un lado el muro con el rosetón encendido, que son los turnos y el
 * botón de atacar; al otro, la losa donde cae su luz, con el mapa y todo lo que hay que leer.
 */
export function Vidriera({
  yo, personajeId, mesa, combate, turno, asalto, lectura, lejos, pestanas, mapa, onIniciativa, masAbajo,
}: PropsEscenario) {
  const [registro, setRegistro] = useState(false);
  /** En el móvil, por dónde llega y los modificadores están plegados hasta que hacen falta. */
  const [ajustes, setAjustes] = useState(false);
  const estrecho = useMedia(ESTRECHO);
  const caja = useAltos<HTMLElement>({ '--alto-mando': '.mando', '--alto-cabeza': '.cabeza' }, estrecho);
  const enLaMano = useMedia(EN_LA_MANO);
  const bajo = useMedia(BAJO);
  const tumbado = useMedia(TUMBADO);
  // Con mucho que leer y poco sitio, el mapa se aparta: a quién y cuánto ya lo dice la rosa.
  const seAparta = lectura !== undefined && (tumbado || (enLaMano && (bajo || lectura.critico !== undefined)));
  const ataco = asalto.modo === 'atacar';
  // Con dos maneras de defenderse son dos botones; con más, una lista, que va donde el arma.
  const defensas = asalto.defensor.defensas.length;
  const aElegir = ataco ? Boolean(asalto.ataque) : defensas === 2;
  const rotulos = rotulosDe({ combate, turno });

  const cabeza = <div className="cabeza">{pestanas}</div>;
  const titulo = (
    <div className="de-quien" role="status">
      <h1 className={rotulos.titulo.length > 14 ? 'largo' : undefined}>{rotulos.titulo}</h1>
      <p>
        {rotulos.detalle && <strong>{rotulos.detalle}. </strong>}
        {rotulos.asalto && <span className="asalto">{rotulos.asalto}<span className="donde">. </span></span>}
        <span className="donde">{rotulos.nombre}</span>
      </p>
    </div>
  );
  const rosa = (
    <RosaDeTurnos
      combate={combate}
      personajeId={personajeId}
      yo={yo}
      rival={asalto.rival}
      mesa={mesa}
      onElegir={asalto.elegirRival}
    >
      {lectura
        ? <Veredicto lectura={lectura} />
        : <Tajo asalto={asalto} turno={turno} onIniciativa={onIniciativa} fondo={<Rubi />} />}
    </RosaDeTurnos>
  );
  const contra = <Contra asalto={asalto} rotulo={ataco ? 'Contra' : 'Te ataca'} lejos={lejos} />;
  const desenlace = lectura && (
    <Desenlace asalto={asalto} lectura={lectura}>
      <Despues asalto={asalto} lectura={lectura} />
    </Desenlace>
  );
  const mas = <MasOpciones asalto={asalto} boton={<Icono nombre="ajustes" />} claseDelBoton="accion solo-icono" />;
  const cuaderno = <Cuaderno mesa={mesa} abierto={registro} onCerrar={() => setRegistro(false)} />;
  const clase = ['nave', mapa && !seAparta ? '' : 'sin-mapa', lectura ? 'con-desenlace' : ''].filter(Boolean).join(' ');

  if (estrecho) {
    const abrirRegistro = (
      <button
        type="button"
        className="accion solo-icono abrir-cuaderno"
        aria-label="Registro"
        title="Registro"
        aria-expanded={registro}
        onClick={() => setRegistro(!registro)}
      >
        <Icono nombre="libro" />
      </button>
    );
    return (
      <section ref={caja} className={`${clase} muro`} data-modo={asalto.modo} aria-label={combate?.nombre ?? 'Combate'}>
        {cabeza}
        <div className="vista">
          {mapa && <div className="marco-mapa">{mapa}</div>}
          {titulo}
          {abrirRegistro}
        </div>
        {rosa}
        <section className={`mando mando-pelea${ajustes ? ' con-ajustes' : ''}`} aria-label="Tus mandos">
          <Medidores mesa={mesa} />
          {desenlace ?? (
            <>
              <Arma asalto={asalto} partes={['cifras']} />
              <div className="con-lo-que">
                {contra}
                <Arma asalto={asalto} partes={['nombre', 'forma']} />
                <BonoPuesto asalto={asalto} />
              </div>
              {ajustes && (
                <div className="lugar">
                  <PorDonde asalto={asalto} />
                  <Situacion mesa={mesa} />
                </div>
              )}
              <div className="otras">
                <button
                  type="button"
                  className="accion resumen-ajustes"
                  aria-expanded={ajustes}
                  onClick={() => setAjustes(!ajustes)}
                >
                  <span>{resumenDe(asalto, loPuesto(mesa))}</span> <Icono nombre={ajustes ? 'abajo' : 'arriba'} />
                </button>
                <OtraAccion asalto={asalto} turno={turno} />
                {mas}
              </div>
            </>
          )}
          {masAbajo.length > 0 && <div className="esquina"><MasAbajo sitios={masAbajo} /></div>}
        </section>
        {cuaderno}
      </section>
    );
  }

  return (
    <section ref={caja} className={clase} data-modo={asalto.modo} aria-label={combate?.nombre ?? 'Combate'}>
      <div className="muro">
        {rosa}
        <section className="mando mando-pelea" aria-label="Tus mandos">
          <Medidores mesa={mesa} />
          <Situacion mesa={mesa} />
          <div className="otras">
            <OtraAccion asalto={asalto} turno={turno} />
            {mas}
          </div>
        </section>
      </div>
      <div className="losa">
        {cabeza}
        {titulo}
        {mapa && <div className="marco-mapa">{mapa}</div>}
        {desenlace ?? (
          <section className="con-lo-que" aria-label={ataco ? 'Tu ataque' : 'Tu defensa'}>
            <div className="fila-ataque">
              <div className="a-quien-y-con-que">
                {contra}
                {(ataco || defensas > 2) && <Arma asalto={asalto} partes={['nombre']} />}
                <BonoPuesto asalto={asalto} />
              </div>
              <Arma asalto={asalto} partes={['cifras']} />
            </div>
            <div className="fila-ataque">
              {aElegir && (
                <div className="como">
                  <span className="rotulo">{ataco ? 'Tipo de daño' : 'Cómo te defiendes'}</span>
                  <Arma asalto={asalto} partes={['forma']} />
                </div>
              )}
              <div className="por-donde">
                <span className="rotulo">{ataco ? 'Le llega por' : 'Te llega por'}</span>
                <PorDonde asalto={asalto} />
              </div>
            </div>
          </section>
        )}
        {cuaderno}
        {masAbajo.length > 0 && <div className="otras"><MasAbajo sitios={masAbajo} /></div>}
      </div>
    </section>
  );
}
