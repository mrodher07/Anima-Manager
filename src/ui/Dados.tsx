import { createContext, useContext, type ReactNode } from 'react';
import { conSigno, numero } from './texto';

/** Qué clase de tirada es. Las resistencias ni se abren ni se pifian; una característica va a 1d10. */
export type ClaseTirada = 'normal' | 'resistencia' | 'caracteristica' | 'iniciativa';

export interface Lanzamiento {
  /** Como saldrá en el registro: «Acrobacias», «Parada con Espada larga». */
  que: string;
  valor: number;
  clase?: ClaseTirada;
  /** Lo que significa el total, si se sabe: el efecto de un poder a esa dificultad. */
  lectura?: (total: number) => string | undefined;
}

/**
 * Quién tira. Lo pone la pantalla del personaje; donde no lo hay —la ficha de un jugador
 * vista por el máster—, los números se leen pero no se tiran.
 */
export const Lanzar = createContext<((l: Lanzamiento) => void) | null>(null);

/**
 * Un número de la ficha. Con punteado debajo es que se puede tirar: se pulsa y el resultado
 * sale en la bandeja, con su desglose y apuntado en el registro.
 */
export function Tirable({
  que,
  valor,
  clase = 'normal',
  signo = false,
  lectura,
  children,
}: Lanzamiento & { signo?: boolean; children?: ReactNode }) {
  const lanzar = useContext(Lanzar);
  const texto = children ?? (signo ? conSigno(valor) : numero(valor));
  if (!lanzar) return <span className="cifra">{texto}</span>;
  return (
    <button
      type="button"
      className="cifra tirable"
      aria-label={`Tirar ${que}: ${numero(valor)}`}
      title={`Tirar ${que}`}
      onClick={() => lanzar({ que, valor, clase, lectura })}
    >
      {texto}
    </button>
  );
}
