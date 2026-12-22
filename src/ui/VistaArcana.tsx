import type { ReactNode } from 'react';
import { ARCANA_EXXET, type Catalogo } from '../datos/paquetes';
import type { Reglamento } from '../motor/reglamento';
import { Encarnaciones } from './arcana/Encarnaciones';
import { Grimorios, Rituales } from './arcana/Escritos';
import { Invocaciones } from './arcana/Invocaciones';
import { Nodos } from './arcana/Nodos';
import { Teoremas } from './arcana/Teoremas';
import { useColeccion } from './estado';
import { Pestanas } from './Pestanas';
import { ir } from './ruta';

/** Lo sobrenatural que no es de ningún personaje: a quién se invoca, qué se estudia y dónde. */
export function VistaArcana({
  catalogo,
  reglamento,
  pestana: pedida,
}: {
  catalogo: Catalogo;
  reglamento: Reglamento;
  pestana?: string;
}) {
  const invocaciones = useColeccion(catalogo, 'invocaciones');
  const encarnaciones = useColeccion(catalogo, 'encarnaciones');
  const teoremas = useColeccion(catalogo, 'teoremas');
  const rituales = useColeccion(catalogo, 'rituales');
  const grimorios = useColeccion(catalogo, 'grimorios');

  const pestanas: { id: string; texto: string; hay: boolean; pintar: () => ReactNode }[] = [
    { id: 'invocaciones', texto: 'Invocaciones', hay: invocaciones.length > 0, pintar: () => <Invocaciones invocaciones={invocaciones} /> },
    { id: 'encarnaciones', texto: 'Encarnaciones', hay: encarnaciones.length > 0, pintar: () => <Encarnaciones encarnaciones={encarnaciones} /> },
    { id: 'teoremas', texto: 'Teoremas', hay: teoremas.length > 0, pintar: () => <Teoremas teoremas={teoremas} reglamento={reglamento} /> },
    { id: 'rituales', texto: 'Rituales', hay: rituales.length > 0, pintar: () => <Rituales rituales={rituales} /> },
    { id: 'grimorios', texto: 'Grimorios', hay: grimorios.length > 0, pintar: () => <Grimorios grimorios={grimorios} /> },
    { id: 'nodos', texto: 'Nodos', hay: teoremas.length > 0, pintar: () => <Nodos reglamento={reglamento} /> },
  ];
  // Con el manual puesto salen todas las pestañas desde el principio, aunque aún se estén
  // cargando: si no, se veía un instante el aviso de que falta.
  const conManual = catalogo.paquetesActivos.some((p) => p.id === ARCANA_EXXET.id);
  const visibles = pestanas.filter((p) => conManual || p.hay);
  const actual = visibles.find((p) => p.id === pedida) ?? visibles[0];

  return (
    <div className="pagina">
      <header className="cabecera-pagina">
        <div>
          <h1>Arcana</h1>
          <p>Aeones y Grandes Bestias, los héroes de la existencia y otras maneras de entender la magia.</p>
        </div>
      </header>
      {actual ? (
        <>
          <Pestanas
            etiqueta="Partes de Arcana"
            pestanas={visibles}
            actual={actual.id}
            onElegir={(id) => ir(['arcana', id === visibles[0].id ? null : id])}
          />
          {actual.pintar()}
        </>
      ) : (
        <div className="vacio">
          <h2>Falta el Arcana Exxet</h2>
          <p>
            Todo esto viene en ese manual, y no está entre los de esta campaña. Se marca en Campañas,
            en Ajustes.
          </p>
          <div className="acciones">
            <button type="button" className="accion" onClick={() => ir(['campanas', 'ajustes'])}>Ir a los manuales</button>
          </div>
        </div>
      )}
    </div>
  );
}
