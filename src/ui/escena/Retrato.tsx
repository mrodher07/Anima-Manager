import type { CSSProperties } from 'react';
import { iniciales } from '../Anillo';
import { useEstilo, type Estilo } from '../temas';
import { useEstampa, type Estampa, type Receta } from './estampa';

/** Cómo se enseña una cara en cada estilo. */
const RECETA: Record<Estilo, [chica: Receta, grande: Receta]> = {
  campo: ['color', 'color'],
  vinetas: ['tinta-cara', 'tinta'],
  vidriera: ['cristal-cara', 'cristal'],
};

/**
 * Dónde cae la imagen en una caja de esa proporción para que lo que se mira quede en `donde`: en
 * medio, si no se dice otra cosa. En un retrato de cuerpo entero la cara está arriba; en uno
 * apaisado, donde esté el dibujo.
 */
export function encuadre(
  e: Pick<Estampa, 'anchura' | 'altura' | 'foco'>,
  proporcion: number,
  donde = 0.5,
): string {
  const ancho = e.altura * proporcion;
  const sobra = e.anchura - ancho;
  const x = sobra > 0 ? ((e.foco * e.anchura - ancho * donde) / sobra) * 100 : 50;
  return `${Math.round(Math.max(0, Math.min(100, x)))}% 15%`;
}

/**
 * La cara de alguien con la técnica del estilo: a color, a tinta o en cristal. Quien no tiene
 * imagen lleva su inicial. El nombre va siempre escrito al lado, así que aquí no se repite.
 */
export function Cara({
  id,
  nombre,
  clase = '',
  proporcion = 1,
  donde,
  grande = false,
}: {
  id: string | null | undefined;
  nombre: string;
  clase?: string;
  /** Ancho entre alto de la caja donde va, para encuadrarla. */
  proporcion?: number;
  /** A qué altura del ancho tiene que quedar la cara, si no es en medio. */
  donde?: number;
  grande?: boolean;
}) {
  const receta = RECETA[useEstilo()][grande ? 1 : 0];
  const e = useEstampa(id, receta);
  return (
    <span className={`rostro${e?.transparente ? ' recortado' : ''} ${clase}`} aria-hidden="true">
      {e ? (
        <img
          src={e.url}
          alt=""
          draggable={false}
          className={e.hecha ? undefined : 'cruda'}
          style={{ objectPosition: encuadre(e, proporcion, donde) } as CSSProperties}
        />
      ) : e === null ? (
        <span className="inicial">{iniciales(nombre) || '?'}</span>
      ) : null}
    </span>
  );
}

/** Lo mismo en una ficha del mapa: la imagen sola, o sus dos letras. */
export function CaraDePeon({ id, nombre }: { id: string | null | undefined; nombre: string }) {
  const e = useEstampa(id, RECETA[useEstilo()][0]);
  if (!e) return <span className="iniciales">{e === null && nombre.slice(0, 2)}</span>;
  return (
    <img
      src={e.url}
      alt=""
      draggable={false}
      className={e.hecha ? undefined : 'cruda'}
      style={{ objectPosition: encuadre(e, 1) }}
    />
  );
}
