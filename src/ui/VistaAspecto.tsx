import type { ReactNode } from 'react';
import { Estrella } from './escena/Estrella';
import { Paisaje } from './escena/Paisaje';
import { Cara } from './escena/Retrato';
import { conGrados, Roseton, Rubi } from './escena/Roseton';
import { Icono } from './Icono';
import { ESTILOS, EstiloActual, temasDe, type Estilo } from './temas';

/** De quien sale la cara en las muestras. */
export interface Modelo {
  id: string;
  nombre: string;
  retratoId?: string | null;
}

/** Con la aplicación recién estrenada no hay a quién poner. */
const NADIE: Modelo = { id: 'nadie', nombre: 'Meirmeister' };

const FLORES = [90, 135, 180, 225, 270];

/**
 * Un trozo de combate de cada estilo, con sus piezas de verdad y las caras de vuestros
 * personajes: así se ve lo que hace cada uno con vuestras imágenes.
 */
const MUESTRAS: Record<Estilo, (yo: Modelo, otros: Modelo[]) => ReactNode> = {
  campo: (yo, otros) => (
    <>
      <Paisaje />
      <Cara id={yo.retratoId} nombre={yo.nombre} clase="figura" grande />
      <span className="turnos">
        {[yo, ...otros].map((q) => <Cara key={q.id} id={q.retratoId} nombre={q.nombre} />)}
      </span>
      <span className="nombre">{yo.nombre}</span>
      <span className="mandos">
        <span className="vida"><i /></span>
        <span className="boton">Atacar</span>
      </span>
    </>
  ),
  vinetas: (yo) => (
    <>
      <span className="corte-de"><Cara id={yo.retratoId} nombre={yo.nombre} donde={[0.42, 0.42]} grande /></span>
      <span className="corte-de veloz" />
      <span className="nombre">{yo.nombre}</span>
      <span className="boton"><Estrella />Atacar</span>
    </>
  ),
  vidriera: (yo, otros) => {
    const van = [yo, ...otros].map((q, i) => ({ ...q, grados: [0, 45, -45, 90][i] }));
    return (
      <>
        <span className="pared">
          <Roseton
            n={8}
            clase="de-turnos"
            vida={{ actual: 82, maximo: 135 }}
            petalos={[
              ...van.map((q, i) => ({ id: q.id, grados: q.grados, clase: i ? 'personaje' : 'personaje actua' })),
              ...[45, -45, ...FLORES].slice(van.length - 1).map((g) => ({ id: `flor${g}`, grados: g, clase: 'adorno' })),
            ]}
          >
            {van.map((q) => (
              <span key={q.id} className="en-su-petalo" style={conGrados(q.grados)}>
                <Cara id={q.retratoId} nombre={q.nombre} />
              </span>
            ))}
            <span className="boton"><Rubi />Atacar</span>
          </Roseton>
        </span>
        <span className="losa-de">
          <span className="nombre">{yo.nombre}</span>
          <span className="cristales"><i /><i /></span>
          <span className="renglones"><i /><i /><i /></span>
        </span>
      </>
    );
  },
};

/** Elegir el aspecto viéndolo. Cada muestra se pinta con su tema, así que nunca se queda atrás. */
export function VistaAspecto({ tema, onTema, modelos }: {
  tema: string;
  onTema: (id: string) => void;
  /** Los personajes que hay en este aparato. */
  modelos: Modelo[];
}) {
  // Primero los que tienen retrato, que es lo que cambia de un estilo a otro.
  const [yo = NADIE, ...otros] = [...modelos].sort((a, b) => Number(!a.retratoId) - Number(!b.retratoId)).slice(0, 3);
  return (
    <>
      <div className="estilos" role="radiogroup" aria-label="Tema">
        {ESTILOS.map((e) => {
          const suyos = temasDe(e.id);
          return (
            <section key={e.id} className="panel">
              <h2>{e.nombre}</h2>
              <p className="debil">{e.descripcion}</p>
              <div className="temas">
                {suyos.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="radio"
                    aria-checked={t.id === tema}
                    className="muestra-tema"
                    onClick={() => onTema(t.id)}
                  >
                    <span className="muestra" data-tema={t.id} data-estilo={e.id} aria-hidden="true">
                      <EstiloActual.Provider value={e.id}>{MUESTRAS[e.id](yo, otros)}</EstiloActual.Provider>
                    </span>
                    <span className="cual">
                      <Icono nombre={t.icono} />
                      <span>
                        <strong className={suyos.length === 1 ? 'solo-lector' : undefined}>{t.nombre}</strong>
                        <small>{t.descripcion}</small>
                      </span>
                      {t.id === tema && <Icono nombre="bien" />}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <p className="menor debil">Se recuerda en este aparato y, si has entrado con tu cuenta, en los demás.</p>
    </>
  );
}
