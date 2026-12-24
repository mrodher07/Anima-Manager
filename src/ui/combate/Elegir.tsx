import { A_MANO, type Contendiente } from './asalto';

export const ORDINALES = ['1.ª', '2.ª', '3.ª', '4.ª', '5.ª o más'];

/** Las opciones de una lista de gente, cada una bajo el título de su grupo. */
export function OpcionesDe({ quienes, otro }: {
  quienes: Contendiente[];
  /** Cómo se dice el que no está en la lista. */
  otro: string;
}) {
  const grupos = [...new Set(quienes.map((q) => q.grupo))];
  const opcion = (q: Contendiente) => <option key={q.id} value={q.id}>{q.nombre}</option>;
  return (
    <>
      {grupos.map((g) =>
        g === undefined ? (
          quienes.filter((q) => !q.grupo).map(opcion)
        ) : (
          <optgroup key={g} label={g}>{quienes.filter((q) => q.grupo === g).map(opcion)}</optgroup>
        ),
      )}
      <option value={A_MANO}>{otro}</option>
    </>
  );
}
