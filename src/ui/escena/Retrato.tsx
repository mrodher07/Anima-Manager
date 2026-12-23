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
 * Dónde cae la imagen en una caja de esa proporción para que lo que se mira quede en medio. En
 * un retrato de cuerpo entero la cara está arriba; en uno apaisado, donde esté el dibujo.
 */
export function encuadre(e: Pick<Estampa, 'anchura' | 'altura' | 'foco'>, proporcion: number): string {
  const ancho = e.altura * proporcion;
  const sobra = e.anchura - ancho;
  const x = sobra > 0 ? ((e.foco * e.anchura - ancho / 2) / sobra) * 100 : 50;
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
  grande = false,
}: {
  id: string | null | undefined;
  nombre: string;
  clase?: string;
  /** Ancho entre alto de la caja donde va, para encuadrarla. */
  proporcion?: number;
  grande?: boolean;
}) {
  const receta = RECETA[useEstilo()][grande ? 1 : 0];
  const e = useEstampa(id, receta);
  return (
    <span className={`rostro ${clase}`} aria-hidden="true">
      {e ? (
        <img
          src={e.url}
          alt=""
          draggable={false}
          className={e.hecha ? undefined : 'cruda'}
          style={{ objectPosition: encuadre(e, proporcion) } as CSSProperties}
        />
      ) : e === null ? (
        <span className="inicial">{iniciales(nombre) || '?'}</span>
      ) : null}
    </span>
  );
}
