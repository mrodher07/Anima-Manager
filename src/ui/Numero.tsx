import { useState, type InputHTMLAttributes } from 'react';

type Resto = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type' | 'min' | 'max'> & {
  min?: number;
  max?: number;
};

/** Lo escrito, dentro de los límites. */
export function acotar(n: number, min = -Infinity, max = Infinity): number {
  return Math.min(max, Math.max(min, n));
}

/**
 * Una casilla para un número que puede estar sin poner.
 *
 * Mientras se escribe manda lo escrito, aunque aún no sea un número: así se puede vaciar y se
 * puede empezar por el signo menos. Con el valor atado a la casilla, borrar para corregir
 * plantaba un cero y «−30» no había forma de teclearlo. Si el número cambia por otro lado
 * —los botones de al lado, la nube—, lo escrito deja de valer.
 */
export function NumeroOpcional({
  valor,
  vacio,
  onCambiar,
  min,
  max,
  onBlur,
  ...resto
}: Resto & {
  valor: number | undefined;
  /** Lo que vale la casilla sin nada escrito. */
  vacio?: number;
  onCambiar: (n: number | undefined) => void;
}) {
  const [escrito, setEscrito] = useState<{ texto: string; vale: number | undefined } | null>(null);
  const texto = escrito && escrito.vale === valor ? escrito.texto : (valor ?? '');
  return (
    <input
      inputMode={min !== undefined && min >= 0 ? 'numeric' : undefined}
      {...resto}
      type="number"
      min={min}
      max={max}
      value={texto}
      onChange={(e) => {
        const t = e.target.value;
        // Un «−» suelto también se lee como vacío; no es que se haya borrado el número.
        if (t === '' && e.target.validity.badInput) {
          setEscrito({ texto: t, vale: valor });
          return;
        }
        const vale = t === '' ? vacio : acotar(Number(t), min, max);
        setEscrito({ texto: t, vale });
        onCambiar(vale);
      }}
      onBlur={(e) => {
        setEscrito(null);
        onBlur?.(e);
      }}
    />
  );
}

/** Una casilla para un número. Vacía cuenta como cero, o como el mínimo si es mayor. */
export function Numero({
  valor,
  onCambiar,
  ...resto
}: Resto & { valor: number; onCambiar: (n: number) => void }) {
  const vacio = acotar(0, resto.min, resto.max);
  return <NumeroOpcional {...resto} valor={valor} vacio={vacio} onCambiar={(n) => onCambiar(n ?? vacio)} />;
}

/** La misma casilla con su nombre encima. */
export function CampoNumero({
  id,
  etiqueta,
  nota,
  ...resto
}: Resto & {
  id: string;
  etiqueta: string;
  nota?: string;
  valor: number;
  onCambiar: (n: number) => void;
}) {
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <Numero id={id} {...resto} />
      {nota && <small>{nota}</small>}
    </div>
  );
}
