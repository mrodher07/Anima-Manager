import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { Buscador } from './Buscador';
import { Icono } from './Icono';
import { contiene } from './texto';

export interface Marca {
  clave: string;
  nombre: ReactNode;
  /** Lo que cuesta o el nivel que pide. Va a la derecha. */
  detalle?: ReactNode;
  /** Qué hace, en una o dos líneas. Va debajo del nombre. */
  explica?: ReactNode;
  /** Cuánto cuelga de lo de arriba, en las listas que son un árbol. */
  hondura?: number;
}

/** Una lista de cosas que se marcan, con lo que cuesta cada una. */
export function ListaMarcas({
  marcas,
  elegidas,
  onAlternar,
}: {
  marcas: Marca[];
  elegidas: string[];
  onAlternar: (clave: string) => void;
}) {
  const id = useId();
  return (
    <ul className="lista-seleccion">
      {marcas.map((m) => {
        const elegida = elegidas.includes(m.clave);
        const suyo = `${id}-${m.clave}`;
        return (
          <li
            key={m.clave}
            className={elegida ? 'elegida' : undefined}
            style={m.hondura ? ({ '--hondura': m.hondura } as CSSProperties) : undefined}
          >
            <input id={suyo} type="checkbox" checked={elegida} onChange={() => onAlternar(m.clave)} />
            {/* Antes que el nombre: en el móvil flota a la derecha y la explicación lo rodea. */}
            {m.detalle && <span className="detalle">{m.detalle}</span>}
            <label htmlFor={suyo}>
              <span className="nombre">{m.nombre}</span>
              {m.explica && <small>{m.explica}</small>}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

interface Props<T> {
  /** Todas las opciones disponibles. */
  opciones: T[];
  /** Nombre único de cada opción. */
  claveDe: (o: T) => string;
  /** Cómo se lee, si no es su clave. */
  nombreDe?: (o: T) => string;
  /** Lo que cuesta o el nivel que pide. Va a la derecha. */
  detalleDe?: (o: T) => string;
  /** Qué hace, en una o dos líneas. Va debajo del nombre. */
  explicaDe?: (o: T) => string | undefined;
  /** Agrupador opcional (vía de magia, disciplina, tipo de ventaja…). */
  grupoDe?: (o: T) => string;
  seleccionadas: string[];
  onCambiar: (seleccionadas: string[]) => void;
  etiquetaBusqueda: string;
  vacio?: string;
}

/** Cuántas se pintan de una vez. Con más, se pide afinar la búsqueda. */
const TOPE = 120;

/**
 * Elegir de una lista larga: 284 ventajas, 640 conjuros, 125 poderes. Lo ya elegido va arriba,
 * fuera de la lista, para que no se pierda de vista al filtrar.
 */
export function Selector<T>({
  opciones,
  claveDe,
  nombreDe = claveDe,
  detalleDe,
  explicaDe,
  grupoDe,
  seleccionadas,
  onCambiar,
  etiquetaBusqueda,
  vacio = 'No hay nada que elegir todavía.',
}: Props<T>) {
  const [busqueda, setBusqueda] = useState('');
  const [grupo, setGrupo] = useState('');

  if (opciones.length === 0) return <p className="debil">{vacio}</p>;

  const grupos = grupoDe ? [...new Set(opciones.map(grupoDe).filter(Boolean))].sort((a, b) => a.localeCompare(b)) : [];
  const filtradas = opciones.filter(
    (o) => (!grupo || grupoDe?.(o) === grupo) && contiene(`${nombreDe(o)} ${claveDe(o)}`, busqueda),
  );
  const alternar = (clave: string) =>
    onCambiar(
      seleccionadas.includes(clave) ? seleccionadas.filter((s) => s !== clave) : [...seleccionadas, clave],
    );
  const nombreDeClave = (clave: string) => {
    const o = opciones.find((x) => claveDe(x) === clave);
    return o ? nombreDe(o) : clave;
  };

  return (
    <div className="selector">
      {seleccionadas.length > 0 && (
        <ul className="elegidas" aria-label="Lo que ya tiene">
          {seleccionadas.map((s) => (
            <li key={s}>
              <button type="button" onClick={() => alternar(s)} title="Quitar" aria-label={`Quitar ${nombreDeClave(s)}`}>
                {nombreDeClave(s)} <Icono nombre="cerrar" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="filtros">
        <Buscador etiqueta={etiquetaBusqueda} valor={busqueda} onCambiar={setBusqueda} />
        {grupos.length > 1 && (
          <select aria-label="Grupo" value={grupo} onChange={(e) => setGrupo(e.target.value)}>
            <option value="">Todos los grupos</option>
            {grupos.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        )}
      </div>

      <ListaMarcas
        marcas={filtradas.slice(0, TOPE).map((o) => ({
          clave: claveDe(o),
          nombre: nombreDe(o),
          detalle: detalleDe?.(o),
          explica: explicaDe?.(o),
        }))}
        elegidas={seleccionadas}
        onAlternar={alternar}
      />
      {filtradas.length > TOPE && (
        <p className="menor debil">
          Salen {TOPE} de {filtradas.length}. Busca por el nombre para ver las demás.
        </p>
      )}
      {filtradas.length === 0 && <p className="debil">Nada coincide con «{busqueda}».</p>}
    </div>
  );
}
