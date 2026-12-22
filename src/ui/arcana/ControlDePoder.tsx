import { useId, useState, type ReactNode } from 'react';
import { carasQueBastan, tirarCaracteristica, valorDelDado } from '../../motor/dados';
import type { Reglamento } from '../../motor/reglamento';
import { Dato } from '../Dato';
import { NumeroOpcional } from '../Numero';
import { conSigno } from '../texto';

/**
 * Un control de Poder: 1d10 más el atributo contra una dificultad.
 *
 * Primero dice lo que hace falta sacar, que es lo que se pregunta antes de arriesgarse. El dado
 * se tira aquí o en la mesa y se escribe.
 */
export function ControlDePoder({
  valor,
  desglose,
  dificultad,
  reglamento,
  children,
}: {
  /** El Poder con todo lo que se le suma. */
  valor: number;
  /** De dónde sale, si no es el atributo pelado: «10 + 4». */
  desglose?: string;
  dificultad: number;
  reglamento: Reglamento;
  /** Qué pasa según por cuánto se supera o, en negativo, se falla. */
  children: (margen: number) => ReactNode;
}) {
  const id = useId();
  const [dado, setDado] = useState<number | undefined>();
  const bastan = carasQueBastan(valor, dificultad, reglamento);
  const cuenta = dado === undefined ? undefined : valorDelDado(dado, reglamento);
  const margen = cuenta === undefined ? undefined : valor + cuenta - dificultad;

  return (
    <>
      <div className="fila-datos">
        <Dato nombre="Control de Poder" valor={valor} nota={desglose} />
        <Dato nombre="Contra" valor={dificultad} />
        <Dato
          nombre="Hace falta un"
          valor={bastan.length === 0 ? '·' : bastan[0]}
          nota={
            bastan.length === 0
              ? 'No llega ni con un 10'
              : bastan.length === 10 ? 'Sale siempre' : `o más en 1d10 (${bastan.length * 10} %)`
          }
        />
      </div>
      <div className="tirada-suelta">
        <label htmlFor={id}>Lo que sale en el dado</label>
        <NumeroOpcional id={id} min={1} max={10} valor={dado} onCambiar={setDado} />
        <button
          type="button"
          className="accion primaria"
          onClick={() => setDado(tirarCaracteristica({ valor, dificultad, reglamento }).dado)}
        >
          Tirar 1d10
        </button>
      </div>
      {margen !== undefined && cuenta !== undefined && (
        <div role="status" className={`aviso ${margen >= 0 ? 'bien' : 'error'}`}>
          <p className="menor">
            {valor} {conSigno(cuenta)}{cuenta !== dado && ` (un ${dado} en el dado)`} = {valor + cuenta}{' '}
            contra {dificultad}: {margen >= 0 ? `le sobran ${margen}` : `falla por ${-margen}`}
          </p>
          {children(margen)}
        </div>
      )}
    </>
  );
}
