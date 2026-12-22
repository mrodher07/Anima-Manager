import { useMemo, useState, type ReactNode } from 'react';
import { Buscador } from '../Buscador';
import { contiene } from '../texto';

/** Los textos de una entrada del manual, cada uno con su nombre. Los que no trae no salen. */
export function Fichero({ campos }: { campos: [nombre: string, texto: string | null | undefined][] }) {
  const llenos = campos.filter(([, texto]) => texto && texto !== '—' && texto !== 'Ninguno');
  return (
    <dl className="fichero">
      {llenos.map(([nombre, texto]) => (
        <div key={nombre}><dt>{nombre}</dt><dd className="prosa">{texto}</dd></div>
      ))}
    </dl>
  );
}

/** Lo que conviene saber de una cuenta: topes, requisitos y excepciones del manual. */
export function Avisos({ avisos }: { avisos: string[] }) {
  if (avisos.length === 0) return null;
  return <ul className="lista-seguida tenue">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>;
}

/** Una lista larga de entradas del manual: se busca por el nombre y se abre la que interesa. */
export function Entradas<T>({
  lista,
  claveDe,
  apunteDe,
  buscarEn,
  etiqueta,
  children,
}: {
  lista: T[];
  claveDe: (t: T) => string;
  /** Lo que se lee sin abrirla. */
  apunteDe: (t: T) => ReactNode;
  /** El texto en el que se busca. */
  buscarEn: (t: T) => string;
  etiqueta: string;
  children: (t: T) => ReactNode;
}) {
  const [busqueda, setBusqueda] = useState('');
  const visibles = useMemo(
    () => lista.filter((t) => contiene(buscarEn(t), busqueda)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lista, busqueda],
  );
  return (
    <section className="panel">
      <Buscador etiqueta={etiqueta} valor={busqueda} onCambiar={setBusqueda} />
      <div className="saberes">
        {visibles.map((t) => (
          <details key={claveDe(t)} className="saber">
            <summary>
              <span className="nombre">{claveDe(t)}</span>
              <span className="apunte">{apunteDe(t)}</span>
            </summary>
            {children(t)}
          </details>
        ))}
      </div>
      {visibles.length === 0 && <p className="debil">Nada coincide con «{busqueda}».</p>}
    </section>
  );
}
