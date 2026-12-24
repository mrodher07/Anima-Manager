import type { CSSProperties } from 'react';
import { iniciales } from '../Anillo';
import { useProporcion } from '../medir';
import { useEstilo, type Estilo } from '../temas';
import { useEstampa, type Estampa, type Receta } from './estampa';

/** Cómo se enseña una cara en cada estilo. */
const RECETA: Record<Estilo, [chica: Receta, grande: Receta]> = {
  campo: ['color', 'color'],
  vinetas: ['tinta-cara', 'tinta'],
  vidriera: ['cristal-cara', 'cristal'],
};

/**
 * Dónde cae la imagen en una caja de esa proporción para que la cara quede en `x`, `y`, contando
 * de 0 a 1 desde arriba a la izquierda. Si la imagen no da para tanto, hasta donde llegue.
 */
export function encuadre(
  { anchura, altura, foco }: Pick<Estampa, 'anchura' | 'altura' | 'foco'>,
  proporcion: number,
  x = 0.5,
  y = 0.46,
): string {
  // Lo que se ve de la imagen, en sus propios píxeles.
  const ancho = Math.min(anchura, altura * proporcion);
  const alto = Math.min(altura, anchura / proporcion);
  const donde = (cara: number, largo: number, visto: number, sitio: number) => {
    const sobra = largo - visto;
    return sobra < 1 ? 50 : Math.round(Math.max(0, Math.min(1, (cara * largo - visto * sitio) / sobra)) * 100);
  };
  return `${donde(foco.x, anchura, ancho, x)}% ${donde(foco.y, altura, alto, y)}%`;
}

/**
 * La cara de alguien con la técnica del estilo: a color, a tinta o en cristal. Quien no tiene
 * imagen lleva su inicial. El nombre va siempre escrito al lado, así que aquí no se repite.
 */
export function Cara({
  id,
  nombre,
  clase = '',
  donde,
  grande = false,
}: {
  id: string | null | undefined;
  nombre: string;
  clase?: string;
  /** Dónde tiene que quedar la cara en su caja, si no es en medio. */
  donde?: [x: number, y: number];
  grande?: boolean;
}) {
  const receta = RECETA[useEstilo()][grande ? 1 : 0];
  const e = useEstampa(id, receta);
  const [caja, proporcion] = useProporcion<HTMLSpanElement>(1);
  return (
    <span ref={caja} className={`rostro${e?.transparente ? ' recortado' : ''} ${clase}`} aria-hidden="true">
      {e ? (
        <img
          src={e.url}
          alt=""
          draggable={false}
          className={e.hecha ? undefined : 'cruda'}
          style={{ objectPosition: encuadre(e, proporcion, ...(donde ?? [])) } as CSSProperties}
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
