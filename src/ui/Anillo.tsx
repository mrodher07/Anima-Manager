import type { CSSProperties } from 'react';
import { Imagen } from './Imagen';

const RADIO = 48;
const LARGO = 2 * Math.PI * RADIO;

/** Un trazo radial a `parte` de la vuelta, de un radio a otro. */
const radio = (parte: number, desde: number, hasta: number) => {
  const a = parte * 2 * Math.PI;
  const [x, y] = [Math.sin(a), -Math.cos(a)];
  const n = (v: number) => (60 + v).toFixed(2);
  return `M${n(desde * x)} ${n(desde * y)}L${n(hasta * x)} ${n(hasta * y)}`;
};

const LIMBO = Array.from({ length: 60 }, (_, i) => radio(i / 60, 54, 57)).join('');
/** La mitad de los PV, el tercio y el cuarto: donde una regla empieza a contar. */
const UMBRALES = [1 / 4, 1 / 3, 1 / 2].map((p) => radio(p, 45, 51)).join('');

/** «Nerea de Alberia» → «NA». */
export const iniciales = (nombre: string) =>
  nombre
    .replace(/[«»"()]/g, '')
    .split(/\s+/)
    .filter((p) => p.length > 2 || /^[A-ZÁÉÍÓÚÑ]/.test(p))
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

/**
 * Un retrato dentro del astrolabio del icono. El arco es la vida que le queda.
 *
 * Sale en la cabecera de la ficha, en la lista, en el orden de iniciativa y en el bestiario:
 * es la forma de decir «quién es y cómo está» sin leer un número.
 */
export function Anillo({
  nombre,
  imagenId,
  parte,
  lado,
  sencillo = false,
}: {
  nombre: string;
  imagenId?: string | null;
  /** De 0 a 1. Sin valor, no hay arco: no se sabe o no se debe decir. */
  parte?: number;
  /** El tamaño, en rem. */
  lado?: number;
  /** Sin el limbo graduado: a tamaño pequeño sólo ensucia. */
  sencillo?: boolean;
}) {
  const queda = parte === undefined ? 0 : Math.max(0, Math.min(1, parte));
  return (
    <span
      className={`anillo${sencillo ? ' sencillo' : ''}`}
      style={lado ? ({ '--lado': `${lado}rem` } as CSSProperties) : undefined}
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 120">
        {!sencillo && (
          <>
            <circle className="limbo" cx="60" cy="60" r="57" />
            <path className="limbo" d={LIMBO} />
          </>
        )}
        <circle className="pista" cx="60" cy="60" r={RADIO} />
        {parte !== undefined && (
          <>
            <circle
              className="arco"
              cx="60"
              cy="60"
              r={RADIO}
              transform="rotate(-90 60 60)"
              strokeDasharray={LARGO}
              strokeDashoffset={LARGO * (1 - queda)}
            />
            {!sencillo && <path className="umbrales" d={UMBRALES} />}
          </>
        )}
        {!sencillo &&
          [0, 90, 180, 270].map((giro) => (
            <path
              key={giro}
              className="astro"
              transform={`rotate(${giro} 60 60) translate(60 3)`}
              d="M0-5q.5 4.5 5 5-4.5.5-5 5-.5-4.5-5-5 4.5-.5 5-5z"
            />
          ))}
      </svg>
      <span className="cara">
        {imagenId ? <Imagen id={imagenId} alt="" /> : iniciales(nombre) || '?'}
      </span>
    </span>
  );
}
