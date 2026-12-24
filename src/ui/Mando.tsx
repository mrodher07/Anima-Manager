import { useState, type ReactNode } from 'react';
import { DadoGrande, Registro } from './Bandeja';
import { Lanzar } from './Dados';
import { useSeCierra } from './Emergente';
import { Icono } from './Icono';
import type { ClaveRecurso, MesaPersonaje } from './mesaPersonaje';
import { conSigno, numero } from './texto';

/*
 * Los mandos de quien juega: lo que tiene y lo que hace antes y después de tirar. Son los
 * mismos en la ficha y en el combate, y en los tres estilos; lo que cambia es dónde van.
 */

const PASOS = [-10, -5, -1, 1, 5, 10];

/** Vida, Cansancio, Zeón y Ki. Cada uno es un botón, y al tocarlo salen sus pasos. */
export function Medidores({ mesa }: { mesa: MesaPersonaje }) {
  const [abierto, setAbierto] = useState<ClaveRecurso | null>(null);
  const caja = useSeCierra<HTMLDivElement>(abierto !== null, () => setAbierto(null));
  const r = mesa.recursos.find((x) => x.clave === abierto);
  const faltaAlgo = mesa.recursos.some((x) => x.actual !== x.maximo);
  return (
    <div className="medidores" {...caja}>
      {mesa.recursos.map((x) => (
        <button
          key={x.clave}
          type="button"
          className={`medidor ${x.energia}`}
          aria-expanded={x.clave === abierto}
          aria-label={`${x.nombre}: ${x.actual} de ${x.maximo}. Cambiarlo`}
          onClick={() => setAbierto(x.clave === abierto ? null : x.clave)}
        >
          <span className="rotulo">{x.nombre} <Icono nombre="mas" /></span>
          <span className="cuanto">
            <span className="cifra">{x.actual}</span>
            <span className="de-tope"> / {x.maximo}</span>
          </span>
          <span className="barra">
            <i style={{ width: `${x.maximo > 0 ? (x.actual / x.maximo) * 100 : 0}%` }} />
          </span>
        </button>
      ))}
      {r && (
        <div className={`pasos ${r.energia}`} role="group" aria-label={`Cambiar ${r.nombre}`}>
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
      )}
    </div>
  );
}

/** Lo que se declara antes de tirar: el modificador del momento y el Cansancio que se gasta. */
export function Situacion({ mesa }: { mesa: MesaPersonaje }) {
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

/** Lo que hay puesto para la próxima tirada, en una frase: «Modificador +10, Cansancio 1». */
export const loPuesto = (mesa: MesaPersonaje): string =>
  `Modificador\u00a0${conSigno(mesa.modificador)}${mesa.cansancio > 0 ? `, Cansancio\u00a0${mesa.cansancio}` : ''}`;

/** El registro de la partida, en la hoja que cada estilo le tenga guardada. */
export function Cuaderno({
  mesa,
  abierto,
  onCerrar,
}: {
  mesa: MesaPersonaje;
  /** Donde no cabe siempre a la vista, si se ha pedido verlo. */
  abierto: boolean;
  onCerrar: () => void;
}) {
  return (
    <div
      className={`cuaderno${abierto ? ' abierto' : ''}`}
      onKeyDown={(e) => { if (e.key === 'Escape' && abierto) { e.stopPropagation(); onCerrar(); } }}
    >
      <button type="button" className="accion callada solo-icono cerrar-cuaderno" aria-label="Cerrar el registro" onClick={onCerrar}>
        <Icono nombre="cerrar" />
      </button>
      <Registro tiradas={mesa.tiradas} onVaciar={mesa.vaciar} />
    </div>
  );
}

/**
 * El puesto de mando de la ficha: los recursos, el último dado, lo que se declara antes de
 * tirar, la iniciativa y el registro. Va siempre a la vista, por larga que sea la hoja.
 */
export function MandoFicha({ mesa, turno, retrato, pista = 'Toca un número marcado y se tira.' }: {
  mesa: MesaPersonaje;
  /** El turno con el que se tira la iniciativa si nadie dice otra cosa. */
  turno: number;
  /** El retrato en pequeño, para los estilos en los que quien tira es quien habla. */
  retrato?: ReactNode;
  /** Lo que se lee mientras no se ha tirado nada: qué hay que tocar. */
  pista?: string;
}) {
  const [registro, setRegistro] = useState(false);
  /** En el móvil, los ajustes están plegados hasta que hacen falta. */
  const [ajustes, setAjustes] = useState(false);
  const faltaIniciativa = mesa.miSitio && mesa.miSitio.iniciativa === undefined;
  return (
    <>
      <section className={`mando mando-ficha${ajustes ? ' con-ajustes' : ''}`} aria-label="Tus mandos">
        <Medidores mesa={mesa} />
        <DadoGrande
          ultimo={mesa.ultimo}
          vacio={<>{pista} <span className="de-mas">Lo que salga, sale aquí.</span></>}
        />
        <button
          type="button"
          className="accion resumen-ajustes"
          aria-expanded={ajustes}
          onClick={() => setAjustes(!ajustes)}
        >
          {retrato}<span>{loPuesto(mesa)}</span> <Icono nombre={ajustes ? 'abajo' : 'arriba'} />
        </button>
        <Situacion mesa={mesa} />
        <div className="mando-botones">
          <Lanzar.Consumer>
            {(lanzar) => (
              <button
                type="button"
                className={`accion tirar-iniciativa${faltaIniciativa ? ' golpe' : ''}`}
                onClick={() => lanzar?.({ que: 'Iniciativa', valor: turno, clase: 'iniciativa' })}
              >
                <Icono nombre="dado" />
                {mesa.miSitio ? 'Tirar mi iniciativa' : 'Tirar iniciativa'}
              </button>
            )}
          </Lanzar.Consumer>
          <button type="button" className="accion callada" aria-expanded={registro} onClick={() => setRegistro(!registro)}>
            <Icono nombre="libro" /> Registro
          </button>
        </div>
      </section>
      <Cuaderno mesa={mesa} abierto={registro} onCerrar={() => setRegistro(false)} />
    </>
  );
}
