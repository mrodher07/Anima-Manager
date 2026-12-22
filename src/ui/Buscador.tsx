import { Icono } from './Icono';

/** Una casilla para buscar en la lista que tiene debajo. */
export function Buscador({
  etiqueta,
  valor,
  onCambiar,
}: {
  /** «Buscar una habilidad». Se lee en la casilla y en voz alta. */
  etiqueta: string;
  valor: string;
  onCambiar: (v: string) => void;
}) {
  return (
    <label className="buscador">
      <Icono nombre="buscar" />
      <span className="solo-lector">{etiqueta}</span>
      <input type="search" placeholder={etiqueta} value={valor} onChange={(e) => onCambiar(e.target.value)} />
    </label>
  );
}
