import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Tirada } from '../almacen/almacen';
import { useDialogos } from './Dialogos';
import { Icono } from './Icono';
import { Lanzar } from './Dados';
import type { MesaPersonaje, RecursoMesa, Resultado } from './mesaPersonaje';
import { cuando, numero, partirTirada } from './texto';

/**
 * La bandeja: a la derecha en el ordenador, un cajón que sube desde abajo en el móvil.
 *
 * Aquí va todo lo que cambia mientras se juega, y sólo eso. La hoja de al lado puede ser tan
 * larga como haga falta: la vida y el último dado no se mueven de sitio.
 */
export function Bandeja({
  asa,
  etiqueta,
  novedad,
  children,
}: {
  /** Lo que se lee en el móvil con el cajón cerrado. */
  asa: ReactNode;
  etiqueta: string;
  /** Cuando cambia, el dado se asoma un momento aunque el cajón esté cerrado. */
  novedad?: number;
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const [asoma, setAsoma] = useState(false);
  const primera = useRef(novedad);

  useEffect(() => {
    if (novedad === undefined || novedad === primera.current) return;
    setAsoma(true);
    const reloj = setTimeout(() => setAsoma(false), 6000);
    return () => clearTimeout(reloj);
  }, [novedad]);

  return (
    <aside
      className={`bandeja${abierta ? ' abierta' : asoma ? ' asoma' : ''}`}
      aria-label={etiqueta}
      onClick={(e) => {
        // El velo es del propio cajón: tocar fuera lo cierra.
        if (e.target === e.currentTarget) setAbierta(false);
      }}
      onKeyDown={(e) => e.key === 'Escape' && setAbierta(false)}
    >
      <button
        type="button"
        className="bandeja-asa"
        aria-expanded={abierta}
        aria-label={abierta ? `Cerrar ${etiqueta}` : `Abrir ${etiqueta}`}
        onClick={() => {
          setAbierta((a) => !a);
          setAsoma(false);
        }}
      >
        {asa}
        <Icono nombre={abierta ? 'abajo' : 'arriba'} />
      </button>
      {children}
    </aside>
  );
}

const PASOS = [-10, -5, -1, 1, 5, 10];

/** Vida, Cansancio, Zeón y Ki, y los pasos para mover el que esté elegido. */
function Recursos({ mesa }: { mesa: MesaPersonaje }) {
  const [elegido, setElegido] = useState<RecursoMesa['clave']>('pvActuales');
  const r = mesa.recursos.find((x) => x.clave === elegido) ?? mesa.recursos[0];
  if (!r) return null;
  const faltaAlgo = mesa.recursos.some((x) => x.actual !== x.maximo);
  return (
    <section aria-label="Recursos">
      <div className="recursos-bandeja">
        {mesa.recursos.map((x) => (
          <button
            key={x.clave}
            type="button"
            className={`recurso-bandeja ${x.energia}`}
            aria-pressed={x.clave === r.clave}
            aria-label={`${x.nombre}: ${x.actual} de ${x.maximo}. Elegir para subir o bajar`}
            onClick={() => setElegido(x.clave)}
          >
            <span className="rotulo">{x.nombre}</span>
            <span className="cifra">
              {x.actual}
              <span className="de-tope"> / {x.maximo}</span>
            </span>
            <span className="barra">
              <i style={{ width: `${x.maximo > 0 ? (x.actual / x.maximo) * 100 : 0}%` }} />
            </span>
          </button>
        ))}
      </div>
      <div className={`pasos-recurso ${r.energia}`}>
        {PASOS.map((d) => (
          <button
            key={d}
            type="button"
            className="accion"
            aria-label={`${d > 0 ? 'Subir' : 'Bajar'} ${r.nombre} ${Math.abs(d)}`}
            onClick={() => mesa.ajustar(r.clave, d)}
          >
            {d > 0 ? `+${d}` : numero(d)}
          </button>
        ))}
      </div>
      <div className="descanso">
        <button
          type="button"
          className="accion callada"
          disabled={r.actual === r.maximo}
          onClick={() => mesa.ajustar(r.clave, r.maximo - r.actual)}
        >
          {r.nombre} al máximo
        </button>
        <button type="button" className="accion callada" disabled={!faltaAlgo} onClick={mesa.descansar}>
          Descanso completo
        </button>
      </div>
    </section>
  );
}

/** Lo último que ha salido, en grande. */
export function DadoGrande({ ultimo, vacio }: { ultimo: Resultado | null; vacio: ReactNode }) {
  return (
    <div className={`dado-bandeja${ultimo?.tono ? ` ${ultimo.tono}` : ''}`} role="status">
      <span className="cara-dado"><Icono nombre="dado" /></span>
      {ultimo ? (
        // La clave hace que cada tirada entre de nuevo, aunque salga lo mismo dos veces.
        <div key={ultimo.serie} className="caida">
          <span className="que">{ultimo.que}</span>
          <strong className="total cifra">{ultimo.total}</strong>
          <p className="cuenta">{ultimo.cuenta}</p>
          {ultimo.remate && <p className="llega">{ultimo.remate}</p>}
        </div>
      ) : (
        <p className="que vacia">{vacio}</p>
      )}
    </div>
  );
}

/** Lo que se declara antes de tirar: el modificador del momento y el Cansancio que se gasta. */
function Situacion({ mesa }: { mesa: MesaPersonaje }) {
  const cansancio = mesa.recursos.find((r) => r.clave === 'cansancioActual')?.actual ?? 0;
  const { modificador, setModificador } = mesa;
  return (
    <div className="situacion">
      <div className={modificador !== 0 ? 'puesto' : undefined}>
        <span className="rotulo" id="rotulo-modificador">Modificador</span>
        <div className="pasador" role="group" aria-labelledby="rotulo-modificador">
          <button type="button" aria-label="Bajar el modificador 5" onClick={() => setModificador((m) => m - 5)}>
            <Icono nombre="menos" />
          </button>
          <input
            type="number"
            inputMode="numeric"
            aria-label="Modificador para las próximas tiradas"
            value={modificador === 0 ? '' : modificador}
            placeholder="0"
            onChange={(e) => setModificador(Number(e.target.value) || 0)}
          />
          <button type="button" aria-label="Subir el modificador 5" onClick={() => setModificador((m) => m + 5)}>
            <Icono nombre="mas" />
          </button>
        </div>
      </div>
      <div className={mesa.cansancio > 0 ? 'puesto' : undefined}>
        <span className="rotulo" id="rotulo-cansancio">Gastar Cansancio</span>
        <div className="pasador" role="group" aria-labelledby="rotulo-cansancio">
          {[0, 1, 2].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={mesa.cansancio === n}
              disabled={n > cansancio}
              onClick={() => mesa.setCansancio(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** El registro de la partida: lo que ha tirado cada uno, lo último primero. */
export function Registro({
  tiradas,
  propias = tiradas.length,
  onVaciar,
}: {
  tiradas: Tirada[];
  /** Cuántas se pueden borrar desde aquí. Las de los demás de la mesa son suyas. */
  propias?: number;
  onVaciar: () => Promise<unknown>;
}) {
  const { confirmar, avisar } = useDialogos();
  return (
    <section className="registro" aria-label="Registro de la partida">
      <header>
        <h2>Registro</h2>
        {propias > 0 && (
          <button
            type="button"
            className="accion callada"
            onClick={async () => {
              const si = await confirmar({
                titulo: '¿Vaciar el registro?',
                texto:
                  `Se borra lo que se ha apuntado desde este aparato en esta campaña (${propias === 1 ? 'una tirada' : `${propias} tiradas`}) y no se puede recuperar.` +
                  (propias < tiradas.length ? ' Lo que han tirado los demás se queda: es suyo.' : ''),
                confirmar: 'Vaciar el registro',
                peligro: true,
              });
              if (!si) return;
              await onVaciar();
              avisar('Registro vaciado.');
            }}
          >
            Vaciar
          </button>
        )}
      </header>
      {tiradas.length === 0 ? (
        <p className="debil">Aquí queda apuntado lo que tire cada uno.</p>
      ) : (
        <ol>
          {tiradas.map((t) => {
            const { que, total } = partirTirada(t.texto);
            return (
              <li key={t.id} className={t.critico ? 'critico' : undefined}>
                <span className="texto">{que}</span>
                {total !== null && <span className="cifra">{total}</span>}
                <span className="detalle">{t.detalle}</span>
                <span className="quien">{t.autor}, {cuando(t.actualizadoEn)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

/** La bandeja del personaje. */
export function BandejaPersonaje({
  mesa,
  turno,
}: {
  mesa: MesaPersonaje;
  /** El turno con el que se tira la iniciativa si nadie dice otra cosa. */
  turno: number;
}) {
  const faltaIniciativa = mesa.miSitio && mesa.miSitio.iniciativa === undefined;
  return (
    <Bandeja
      etiqueta="la bandeja del personaje"
      novedad={mesa.ultimo?.serie}
      asa={
        <>
          <span className="asa-recursos">
            {mesa.recursos.map((r) => (
              <span key={r.clave} className={r.energia}>
                <small>{r.nombre}</small>
                <span className="cifra">{r.actual}</span>
              </span>
            ))}
          </span>
          {mesa.ultimo && (
            <span className="asa-ultimo">
              <small>{mesa.ultimo.que}</small>
              <span className="cifra">{mesa.ultimo.total}</span>
            </span>
          )}
        </>
      }
    >
      <Recursos mesa={mesa} />
      <DadoGrande
        ultimo={mesa.ultimo}
        vacio="Toca cualquier número de la ficha con puntos debajo y se tira. Lo que salga, sale aquí."
      />
      <Situacion mesa={mesa} />
      <Lanzar.Consumer>
        {(lanzar) => (
          <button
            type="button"
            className={`accion tirar-iniciativa${faltaIniciativa ? ' primaria' : ''}`}
            onClick={() => lanzar?.({ que: 'Iniciativa', valor: turno, clase: 'iniciativa' })}
          >
            <Icono nombre="dado" />
            {mesa.miSitio ? 'Tirar mi iniciativa' : 'Tirar iniciativa'}
          </button>
        )}
      </Lanzar.Consumer>
      <Registro tiradas={mesa.tiradas} onVaciar={mesa.vaciar} />
    </Bandeja>
  );
}
