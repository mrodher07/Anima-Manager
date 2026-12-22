import { useEffect, useRef, useState } from 'react';
import type { Personaje } from '../motor/personaje';
import type { Cuenta } from '../nube/cuenta';
import { unirseACampana } from '../nube/mesa';
import { NOMBRE_COLECCION } from '../nube/sincronizacion';
import { cliente, SIN_NUBE } from '../nube/supabase';
import { DialogoClave } from './DialogoClave';
import { Icono } from './Icono';
import { ir } from './ruta';
import { cuando } from './texto';

interface Props {
  cuenta: Cuenta;
  onRecargar: () => void;
  /** Al unirse a una mesa, esa pasa a ser la campaña activa. */
  onUnirse: (campanaId: string) => void;
  /** Mis fichas, para ofrecer llevar a la mesa las que ya tenía. */
  fichas: Personaje[];
  onGuardarFicha: (p: Personaje) => void;
}

/**
 * La cuenta. Su trabajo es que en todo momento se entienda **dónde están los datos**: sin
 * cuenta, en este aparato; con ella, aquí y en el servidor. En una campaña de rol lo que hay
 * dentro son años de partidas.
 */
export function VistaCuenta(props: Props) {
  const { cuenta } = props;
  switch (cuenta.estado) {
    case 'sin-configurar':
      return (
        <section className="panel">
          <h2>Todo está en este aparato</h2>
          <p>
            Esta copia de la aplicación no tiene nube, y no le hace falta para llevar fichas ni
            campañas. La nube sirve para abrirlas en otro sitio y para que tu máster vea la tuya.
          </p>
          <p className="tenue">Para no perder nada, guarda de vez en cuando una copia de seguridad.</p>
          <details>
            <summary>Si eres quien ha instalado la aplicación</summary>
            <p className="menor tenue">{SIN_NUBE}</p>
          </details>
        </section>
      );
    case 'comprobando':
      return <p className="debil">Comprobando la sesión…</p>;
    case 'dentro':
      return <Dentro {...props} />;
    default:
      return <Entrar cuenta={cuenta} />;
  }
}

function Entrar({ cuenta }: { cuenta: Cuenta }) {
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [modo, setModo] = useState<'entrar' | 'registrar'>('entrar');
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const campoCorreo = useRef<HTMLInputElement>(null);
  const entrando = modo === 'entrar';

  const enviar = async (accion: () => Promise<void>) => {
    setAviso('');
    setOcupado(true);
    try {
      await accion();
    } finally {
      setOcupado(false);
    }
  };

  return (
    <section className="panel estrecho">
      <h2>{entrando ? 'Entrar' : 'Crear una cuenta'}</h2>
      <p className="tenue">
        Con una cuenta abres tus fichas en el móvil y en el ordenador, y tu máster ve las de su
        campaña. Sin ella todo funciona igual, sólo que se queda en este aparato.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(() => (entrando ? cuenta.entrar(correo, clave) : cuenta.registrar(correo, clave)));
        }}
      >
        <div className="campo">
          <label htmlFor="cuenta-correo">Correo</label>
          <input
            ref={campoCorreo}
            id="cuenta-correo"
            type="email"
            autoComplete="email"
            required
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="cuenta-clave">Contraseña</label>
          <input
            id="cuenta-clave"
            type="password"
            autoComplete={entrando ? 'current-password' : 'new-password'}
            required
            minLength={6}
            value={clave}
            onChange={(e) => setClave(e.target.value)}
          />
          {!entrando && <small>Seis caracteres como poco. Que no sea la de otro sitio.</small>}
        </div>
        {(aviso || cuenta.mensaje) && <p className="aviso" role="status">{aviso || cuenta.mensaje}</p>}
        <div className="acciones">
          <button className="accion primaria" type="submit" disabled={ocupado}>
            {entrando ? 'Entrar' : 'Crear cuenta'}
          </button>
          <button className="accion" type="button" onClick={() => setModo(entrando ? 'registrar' : 'entrar')}>
            {entrando ? 'No tengo cuenta' : 'Ya tengo cuenta'}
          </button>
          {entrando && (
            <button
              className="accion callada"
              type="button"
              disabled={ocupado}
              onClick={() => {
                if (correo) { void enviar(() => cuenta.recuperar(correo)); return; }
                setAviso('Escribe tu correo y te mandamos un enlace para poner otra.');
                campoCorreo.current?.focus();
              }}
            >
              He olvidado la contraseña
            </button>
          )}
        </div>
      </form>
      <p className="menor debil">
        La primera vez que entres, lo que ya tengas en este aparato se sube a tu cuenta. No se borra
        nada.
      </p>
    </section>
  );
}

function Dentro({ cuenta, onRecargar, onUnirse, fichas, onGuardarFicha }: Props) {
  const [nombre, setNombre] = useState(cuenta.nombre);
  const [cambiando, setCambiando] = useState(false);
  // El nombre llega del servidor después de pintar.
  useEffect(() => setNombre(cuenta.nombre), [cuenta.nombre]);
  const { ultima } = cuenta;

  return (
    <>
      <section className="panel">
        <h2>{cuenta.usuario?.correo}</h2>
        <p className="tenue">
          Tus fichas están en este aparato y copiadas en el servidor. Se sincronizan solas.
        </p>
        <div className="campo medio">
          <label htmlFor="cuenta-nombre">Cómo te ve el resto de la mesa</label>
          <input
            id="cuenta-nombre"
            value={nombre}
            maxLength={60}
            placeholder="Tu nombre"
            onChange={(e) => setNombre(e.target.value)}
            onBlur={() => { if (nombre.trim() !== cuenta.nombre) void cuenta.ponerNombre(nombre); }}
          />
          <small>Sale junto a tus fichas. Tu correo no lo ve nadie más.</small>
        </div>

        <p role="status" className={ultima && !ultima.ok ? 'aviso error' : 'tenue'}>
          {cuenta.sincronizando
            ? 'Sincronizando…'
            : cuenta.mensaje || (ultima ? `Última sincronización: ${cuando(ultima.cuando)}.` : '')}
        </p>
        <div className="acciones">
          <button type="button" className="accion primaria" disabled={cuenta.sincronizando} onClick={() => void cuenta.sincronizarAhora()}>
            Sincronizar ahora
          </button>
          <button type="button" className="accion" onClick={() => setCambiando(true)}>Cambiar la contraseña</button>
          <button type="button" className="accion" onClick={() => void cuenta.salir()}>Salir de la cuenta</button>
        </div>

        {ultima && (
          <details>
            <summary>Qué se movió la última vez</summary>
            <div className="desplazable">
              <table>
                <thead>
                  <tr>
                    <th>{cuando(ultima.cuando)}</th>
                    <th className="num">Enviados</th>
                    <th className="num">Recibidos</th>
                    <th className="num">Borrados aquí</th>
                  </tr>
                </thead>
                <tbody>
                  {ultima.tiendas.map((t) => (
                    <tr key={t.tienda}>
                      <td>
                        {NOMBRE_COLECCION[t.tienda] ?? t.tienda}
                        {t.error && <small className="alerta">{t.error}</small>}
                      </td>
                      <td className="num cifra">{t.subidos + t.lapidasEnviadas}</td>
                      <td className="num cifra">{t.bajados}</td>
                      <td className="num cifra">{t.borradosAqui}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </section>

      <Unirse cuenta={cuenta} onRecargar={onRecargar} onUnirse={onUnirse} fichas={fichas} onGuardarFicha={onGuardarFicha} />

      <section className="panel">
        <h2>Qué se sube y quién lo ve</h2>
        <ul className="lista-seguida">
          <li>Se suben tus fichas, campañas, bestiario, combates, tiradas e imágenes, y el tema que tengas puesto.</li>
          <li>Tu máster ve las fichas que tengas en su campaña, pero no puede cambiarlas.</li>
          <li>Las imágenes de una campaña las ve toda su mesa. Las que no son de ninguna, sólo tú.</li>
          <li>Si editas la misma ficha en dos sitios sin conexión, se queda la última que se guardó.</li>
          <li>
            Borrar también se sincroniza: lo que borres por error se borra en todas partes. Para eso
            está la copia de seguridad.
          </li>
        </ul>
      </section>

      {cambiando && <DialogoClave cuenta={cuenta} onCerrar={() => setCambiando(false)} />}
    </>
  );
}

function Unirse({ cuenta, onRecargar, onUnirse, fichas, onGuardarFicha }: Props) {
  const [codigo, setCodigo] = useState('');
  const [fallo, setFallo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  /** La mesa en la que acabo de entrar, para ofrecer llevar a ella las fichas que ya tenía. */
  const [mesa, setMesa] = useState<{ id: string; nombre: string; yaEstaba: boolean } | null>(null);

  const unirse = async () => {
    const supa = cliente();
    if (!supa) return;
    setOcupado(true);
    setFallo('');
    try {
      const r = await unirseACampana(supa, codigo.trim().toUpperCase());
      if (!r.ok || !r.campanaId) {
        setFallo(r.error ?? 'No se ha podido canjear el código.');
        return;
      }
      setCodigo('');
      await cuenta.sincronizarAhora();
      /*
       * La mesa a la que te unes pasa a ser la activa. Antes no: nadie sabía que hubiera que
       * activarla, y la ficha que se hacía justo después nacía sin campaña. El máster no la
       * veía en ninguna parte.
       */
      onUnirse(r.campanaId);
      setMesa({ id: r.campanaId, nombre: r.nombre ?? 'la campaña', yaEstaba: Boolean(r.yaEstaba) });
      onRecargar();
    } finally {
      setOcupado(false);
    }
  };

  const fuera = mesa ? fichas.filter((p) => p.campanaId !== mesa.id) : [];
  const dentro = mesa ? fichas.filter((p) => p.campanaId === mesa.id) : [];

  return (
    <section className="panel">
      <h2>Unirte a una mesa</h2>
      <p className="tenue">
        Pídele el código a tu máster: lo genera en Campañas, en Jugadores. Tu ficha pasará a
        calcularse con las reglas y los manuales de esa mesa, y tu máster podrá verla.
      </p>
      <form
        className="canjear"
        onSubmit={(e) => {
          e.preventDefault();
          void unirse();
        }}
      >
        <div className="campo">
          <label htmlFor="codigo-mesa">Código de invitación</label>
          <input
            id="codigo-mesa"
            className="codigo"
            value={codigo}
            maxLength={6}
            placeholder="ABC234"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(e) => setCodigo(e.target.value)}
          />
        </div>
        <button className="accion primaria" type="submit" disabled={!codigo.trim() || ocupado}>
          {ocupado ? 'Entrando…' : 'Unirme'}
        </button>
      </form>
      {fallo && <p className="aviso error" role="alert">{fallo}</p>}

      {mesa && (
        <div className="aviso bien" role="status">
          <p>
            {mesa.yaEstaba ? `Ya jugabas en «${mesa.nombre}».` : `Ya estás en «${mesa.nombre}».`}{' '}
            {fuera.length > 0
              ? '¿Con qué personajes juegas? Tu máster sólo ve los que estén en la campaña.'
              : 'Los personajes que hagas ahora serán de esta mesa.'}
          </p>
          <div className="acciones">
            {fuera.map((p) => (
              <button key={p.id} type="button" className="accion" onClick={() => onGuardarFicha({ ...p, campanaId: mesa.id })}>
                Llevar «{p.nombre || 'Sin nombre'}» a la campaña
              </button>
            ))}
            {dentro.map((p) => (
              <span key={p.id} className="ya-en-campana"><Icono nombre="bien" /> {p.nombre || 'Sin nombre'}</span>
            ))}
            {fichas.length === 0 && (
              <button type="button" className="accion" onClick={() => ir(['personajes'])}>Hacer mi personaje</button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
