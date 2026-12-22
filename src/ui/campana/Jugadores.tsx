import { useCallback, useEffect, useMemo, useState } from 'react';
import { almacen, type Campana } from '../../almacen/almacen';
import type { Catalogo } from '../../datos/paquetes';
import { calcular, nivelTotalDe, RESISTENCIAS, type Personaje } from '../../motor/personaje';
import type { Reglamento } from '../../motor/reglamento';
import type { Cuenta } from '../../nube/cuenta';
import {
  borrarInvitacion,
  crearInvitacion,
  invitacionesDe,
  miembrosDe,
  type Invitacion,
  type Miembro,
} from '../../nube/mesa';
import { subirRegistros } from '../../nube/sincronizacion';
import { cliente } from '../../nube/supabase';
import { Anillo } from '../Anillo';
import { useDialogos } from '../Dialogos';
import { useDatosCalculo } from '../estado';
import { useFichasDeLaMesa, useResumenes, type ResumenDeFicha } from '../estadoCombate';
import { Icono } from '../Icono';
import { NOMBRE_RESISTENCIA } from '../nombres';
import { contendienteDeFicha } from '../ResolverAsalto';
import { ir } from '../ruta';
import { enLinea, numero } from '../texto';
import { VistaFicha } from '../VistaFicha';
import { describirPersonaje } from '../VistaPersonajes';

/** Cada cuánto se mira quién se ha unido y qué fichas hay. */
const CADA_MESA = 15 * 1000;
/** Lo que un máster pregunta más veces en una sesión, después de la vida. */
const PERCEPCIONES = ['Advertir', 'Buscar'];

const dia = (fecha: string) => new Date(fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

interface Props {
  campana: Campana;
  soyElMaster: boolean;
  cuenta: Cuenta;
  catalogo: Catalogo;
  reglamento: Reglamento;
  /** Las fichas que son mías. */
  fichas: Personaje[];
  /** La ficha de un jugador que se está mirando. Va en la dirección. */
  mirandoId?: string;
}

/** Quién juega, con qué personaje y cómo invitar a alguien más. */
export function Jugadores({ campana, soyElMaster, cuenta, catalogo, reglamento, fichas, mirandoId }: Props) {
  const conNube = cuenta.estado === 'dentro';
  const mias = useMemo(() => fichas.filter((p) => p.campanaId === campana.id), [fichas, campana.id]);
  const deLaMesa = useFichasDeLaMesa(campana.id, mias, CADA_MESA);
  const deEstaMesa = useMemo(() => () => ({ catalogo, reglamento }), [catalogo, reglamento]);
  const resumenes = useResumenes(deLaMesa, deEstaMesa);
  const miembros = useMiembros(conNube ? campana.id : null);
  const nombreDe = (p: Personaje) =>
    p.jugador || (p.propietario && miembros.find((m) => m.usuario === p.propietario)?.nombre) || '';

  const mirando = deLaMesa.find((p) => p.id === mirandoId);
  if (mirando) {
    return <FichaDeJugador personaje={mirando} jugador={nombreDe(mirando)} catalogo={catalogo} reglamento={reglamento} />;
  }

  return (
    <>
      <section className="panel">
        <h2>{soyElMaster ? 'Los personajes de la mesa' : 'Tus personajes en esta mesa'}</h2>
        {deLaMesa.length === 0 ? (
          <p className="tenue">
            {soyElMaster && conNube
              ? 'Ningún jugador ha traído todavía el suyo. Al unirse con el código se les ofrece traer los que ya tenían. También se puede elegir la campaña en la propia ficha, en Editar, en Identidad.'
              : 'Ninguna ficha de este aparato está en esta campaña. Se mete desde la propia ficha, en Editar, en Identidad.'}
          </p>
        ) : (
          <CuadroDeMesa
            personajes={deLaMesa}
            resumenes={resumenes}
            jugadorDe={nombreDe}
            onAbrir={(p) => ir(mias.some((x) => x.id === p.id) ? ['personajes', p.id] : ['campanas', 'jugadores', p.id])}
          />
        )}
      </section>

      {conNube ? (
        <>
          <section className="panel">
            <h2>Quién juega</h2>
            {miembros.length === 0 ? (
              <p className="tenue">
                {soyElMaster
                  ? 'Todavía no se ha unido nadie. Genera un código y pásaselo a tus jugadores.'
                  : 'Esta campaña aún no está compartida.'}
              </p>
            ) : (
              <ul className="gente">
                {miembros.map((m) => (
                  <li key={m.usuario}>
                    <strong>{m.nombre}{m.usuario === cuenta.usuario?.id && ' (tú)'}</strong>
                    <span className="menor debil">
                      {m.papel === 'master' ? 'Máster' : `Desde el ${dia(m.unidoEn)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {soyElMaster && <Invitaciones campanaId={campana.id} cuantosJuegan={miembros.length} />}
        </>
      ) : (
        soyElMaster && (
          <section className="panel">
            <h2>Jugar cada uno desde su aparato</h2>
            <p className="tenue">
              {cuenta.estado === 'sin-configurar'
                ? 'Esta copia de la aplicación no tiene nube, así que la campaña vive sólo en este aparato. Las fichas de los demás se pueden traer con un archivo, desde Personajes.'
                : 'Con una cuenta puedes invitar a tus jugadores, ver aquí sus fichas y que tiren desde su móvil. Sin ella todo funciona igual, en este aparato.'}
            </p>
            {cuenta.estado === 'fuera' && (
              <p>
                <button type="button" className="accion" onClick={() => ir(['ajustes', 'cuenta'])}>Entrar o crear una cuenta</button>
              </p>
            )}
          </section>
        )
      )}
    </>
  );
}

function useMiembros(campanaId: string | null): Miembro[] {
  const [miembros, setMiembros] = useState<Miembro[]>([]);
  /*
   * Se vuelve a pedir cada poco. El máster abre esta pantalla para generar el código y se
   * queda en ella mientras los demás se unen: tiene que verlos llegar.
   */
  useEffect(() => {
    const supa = campanaId ? cliente() : null;
    if (!supa || !campanaId) { setMiembros([]); return; }
    let vigente = true;
    const mirar = async () => {
      if (document.visibilityState !== 'visible') return;
      const lista = await miembrosDe(supa, campanaId);
      if (vigente) setMiembros(lista);
    };
    void mirar();
    const reloj = setInterval(() => void mirar(), CADA_MESA);
    return () => { vigente = false; clearInterval(reloj); };
  }, [campanaId]);
  return miembros;
}

/**
 * La mesa de un vistazo: lo que hace falta para no ir preguntando «¿cuánto tienes de…?».
 */
function CuadroDeMesa({
  personajes,
  resumenes,
  jugadorDe,
  onAbrir,
}: {
  personajes: Personaje[];
  resumenes: Map<string, ResumenDeFicha>;
  jugadorDe: (p: Personaje) => string;
  onAbrir: (p: Personaje) => void;
}) {
  return (
    <div className="desplazable">
      <table className="cuadro-mesa">
        <thead>
          <tr>
            <th>Personaje</th>
            <th className="num">Vida</th>
            <th className="num">Turno</th>
            <th className="num">Ataque</th>
            <th className="num">Defensa</th>
            {PERCEPCIONES.map((s) => <th key={s} className="num">{s}</th>)}
            {RESISTENCIAS.map((r) => (
              <th key={r} className="num"><abbr title={`Resistencia ${NOMBRE_RESISTENCIA[r]}`}>{r}</abbr></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {personajes.map((p) => {
            const r = resumenes.get(p.id);
            const c = r && contendienteDeFicha(p, r.ficha);
            const jugador = jugadorDe(p);
            const cifra = (n: number | undefined) => (n === undefined ? '·' : numero(n));
            return (
              <tr key={p.id}>
                <td className="quien">
                  <div className="con-cara">
                    <Anillo
                      nombre={p.nombre || 'Sin nombre'}
                      imagenId={p.retratoId}
                      parte={r && r.pvMax > 0 ? r.pv / r.pvMax : undefined}
                      lado={2.6}
                      sencillo
                    />
                    <span>
                      <button type="button" className="abrir" onClick={() => onAbrir(p)}>{p.nombre || 'Sin nombre'}</button>
                      <small>{enLinea(jugador, `${describirPersonaje(p)}, nivel\u00a0${nivelTotalDe(p)}`)}</small>
                    </span>
                  </div>
                </td>
                <td className="num" data-que="Vida">
                  <span className="cifra">{r ? <>{r.pv}<span className="de-tope"> / {r.pvMax}</span></> : '·'}</span>
                </td>
                <td className="num" data-que="Turno"><span className="cifra">{cifra(r?.turno)}</span></td>
                <td className="num" data-que="Ataque"><span className="cifra">{cifra(c?.ataques[0]?.habilidad)}</span></td>
                <td className="num" data-que="Defensa"><span className="cifra">{cifra(c?.defensas[0]?.habilidad)}</span></td>
                {PERCEPCIONES.map((s) => (
                  <td key={s} className="num" data-que={s}>
                    <span className="cifra">{cifra(r?.ficha.secundarias[s]?.valor)}</span>
                  </td>
                ))}
                {RESISTENCIAS.map((x) => (
                  <td key={x} className="num" data-que={x}>
                    <span className="cifra">{cifra(r?.ficha.resistencias[x].valor)}</span>
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** La ficha de un jugador, de sólo lectura, calculada con las reglas de esta mesa. */
function FichaDeJugador({
  personaje,
  jugador,
  catalogo,
  reglamento,
}: {
  personaje: Personaje;
  jugador: string;
  catalogo: Catalogo;
  reglamento: Reglamento;
}) {
  const datos = useDatosCalculo(catalogo, personaje);
  const ficha = useMemo(() => (datos ? calcular(personaje, datos, reglamento) : null), [personaje, datos, reglamento]);
  const nombre = personaje.nombre || 'Sin nombre';
  return (
    <>
      <p>
        <button type="button" className="accion callada volver" onClick={() => ir(['campanas'])}>
          <Icono nombre="izquierda" /> Toda la mesa
        </button>
      </p>
      <header className="cabecera-personaje">
        <Anillo
          nombre={nombre}
          imagenId={personaje.retratoId}
          parte={ficha ? (personaje.estado.pvActuales ?? ficha.puntosVida.valor) / Math.max(1, ficha.puntosVida.valor) : undefined}
        />
        <div className="quien">
          <h2>{nombre}</h2>
          <p>{describirPersonaje(personaje)}, nivel {nivelTotalDe(personaje)}{jugador && ` · ${jugador}`}</p>
          <p className="menor debil">Sólo se lee: la ficha la lleva quien la juega.</p>
        </div>
      </header>
      {datos && ficha
        ? <VistaFicha personaje={personaje} datos={datos} ficha={ficha} catalogo={catalogo} />
        : <p className="debil">Abriendo la ficha…</p>}
    </>
  );
}

function Invitaciones({
  campanaId,
  cuantosJuegan,
}: {
  campanaId: string;
  /** Al llegar alguien se vuelven a pedir: acaba de gastarse un uso. */
  cuantosJuegan: number;
}) {
  const { confirmar, avisar } = useDialogos();
  const [invitaciones, setInvitaciones] = useState<Invitacion[]>([]);
  const [nuevo, setNuevo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const recargar = useCallback(async () => {
    const supa = cliente();
    if (supa) setInvitaciones(await invitacionesDe(supa, campanaId));
  }, [campanaId]);
  useEffect(() => { void recargar(); }, [recargar, cuantosJuegan]);

  const generar = async () => {
    const supa = cliente();
    if (!supa) return;
    setOcupado(true);
    try {
      /*
       * La campaña tiene que estar en el servidor para poder invitar a ella: es él quien
       * comprueba que eres su máster. Recién creada podía no haber subido todavía, y entonces
       * le contestaba al propio máster «sólo el máster puede invitar».
       */
      const { data: sesion } = await supa.auth.getSession();
      const propia = (await almacen.listarCampanas()).find((c) => c.id === campanaId);
      if (propia && sesion.session) await subirRegistros(supa, sesion.session.user.id, 'campanas', [propia]);
      const r = await crearInvitacion(supa, campanaId);
      if (r.codigo) setNuevo(r.codigo);
      else avisar(r.error ?? 'No se ha podido crear el código.', { tono: 'error' });
      await recargar();
    } catch {
      avisar('No se ha podido hablar con el servidor. ¿Hay conexión?', { tono: 'error' });
    } finally {
      setOcupado(false);
    }
  };

  const copiar = async (codigo: string) => {
    try {
      await navigator.clipboard.writeText(codigo);
      avisar(`Código ${codigo} copiado.`);
    } catch {
      avisar(`No se ha podido copiar. El código es ${codigo}.`, { tono: 'error' });
    }
  };

  const borrar = async (codigo: string) => {
    const supa = cliente();
    const si = supa && await confirmar({
      titulo: `¿Borrar el código ${codigo}?`,
      texto: 'Nadie más podrá entrar con él. Los que ya estén dentro se quedan.',
      confirmar: 'Borrar el código',
      peligro: true,
    });
    if (!supa || !si) return;
    await borrarInvitacion(supa, codigo);
    await recargar();
  };

  // El que se acaba de hacer, el primero: es el que se va a dictar.
  const lista = [...invitaciones].sort((a, b) => Number(b.codigo === nuevo) - Number(a.codigo === nuevo));

  return (
    <section className="panel">
      <h2>Invitar</h2>
      <p className="tenue">
        Tus jugadores canjean el código en Ajustes, en Cuenta. Caduca a los 30 días y vale para 20
        personas. Si se te escapa por un chat, bórralo y genera otro.
      </p>
      <p>
        <button type="button" className="accion primaria" disabled={ocupado} onClick={() => void generar()}>
          {ocupado ? 'Generando…' : 'Generar un código'}
        </button>
      </p>
      {lista.length > 0 && (
        <ul className="invitaciones">
          {lista.map((i) => {
            const caducada = i.caducaEn ? new Date(i.caducaEn) < new Date() : false;
            const agotada = i.usos >= i.usosMaximos;
            return (
              <li key={i.codigo} className={caducada || agotada ? 'gastada' : undefined}>
                <code>{i.codigo}</code>
                <span className="menor debil">
                  {caducada
                    ? 'Caducado'
                    : agotada
                      ? 'Sin usos'
                      : [
                          i.usos === 0 ? 'Sin usar' : `${i.usos} de ${i.usosMaximos} usos`,
                          i.caducaEn && `hasta el ${dia(i.caducaEn)}`,
                        ].filter(Boolean).join(', ')}
                </span>
                {!caducada && !agotada && (
                  <button type="button" className="accion" onClick={() => void copiar(i.codigo)}>
                    <Icono nombre="copiar" /> Copiar
                  </button>
                )}
                <button type="button" className="accion callada solo-icono" aria-label={`Borrar el código ${i.codigo}`} onClick={() => void borrar(i.codigo)}>
                  <Icono nombre="borrar" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
