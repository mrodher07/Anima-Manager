import { useMemo } from 'react';
import type { Combate } from '../almacen/almacen';
import type { SistemaCombate } from '../motor/combateAlternativo';
import { calcular, nivelTotalDe, type Personaje } from '../motor/personaje';
import { Anillo } from './Anillo';
import { BandejaEditor } from './BandejaEditor';
import { CombatePersonaje } from './CombatePersonaje';
import { Lanzar } from './Dados';
import { EditorPersonaje } from './EditorPersonaje';
import { useDatosCalculo, type Contexto } from './estado';
import { FichaPersonaje } from './FichaPersonaje';
import { useMesaPersonaje } from './mesaPersonaje';
import { Pestanas } from './Pestanas';
import { VISTAS, ir, vistaDe } from './ruta';
import { describirPersonaje } from './VistaPersonajes';
import { enLinea } from './texto';

interface Props extends Contexto {
  personaje: Personaje;
  /** `combate`, `editar` o nada, que es la ficha. Va en la dirección. */
  vista?: string;
  /** La pestaña del editor. */
  pestana?: string;
  campanaId: string | null;
  /** El combate en marcha en su mesa. */
  combate: Combate | null;
  sistemaCombate: SistemaCombate;
  conMapa: boolean;
  /** Las campañas a las que puede pertenecer la ficha. */
  campanas: { id: string; nombre: string; mia: boolean }[];
  onCambiar: (p: Personaje) => void;
}

/**
 * Un personaje abierto. La ficha y el combate llenan la pantalla, cada estilo a su manera;
 * editar es un formulario y se parece al resto de la aplicación.
 */
export function VistaPersonaje({
  personaje,
  vista: pedida,
  pestana,
  catalogo,
  reglamento,
  campanaId,
  combate,
  sistemaCombate,
  conMapa,
  campanas,
  onCambiar,
}: Props) {
  const vista = vistaDe(pedida);
  const datos = useDatosCalculo(catalogo, personaje);
  // Una sola vez para todo lo que hay en pantalla. Es lo más caro que hace la aplicación, y
  // se repetía al pulsar cualquier botón.
  const ficha = useMemo(
    () => (datos ? calcular(personaje, datos, reglamento) : null),
    [personaje, datos, reglamento],
  );
  const mesa = useMesaPersonaje({ personaje, ficha, reglamento, campanaId, combate, onCambiar });

  const nombre = personaje.nombre || 'Sin nombre';
  const contexto = enLinea(`${describirPersonaje(personaje)}, nivel\u00a0${nivelTotalDe(personaje)}`, personaje.jugador);
  const pestanas = (
    <Pestanas
      etiqueta="Partes del personaje"
      pestanas={VISTAS}
      actual={vista}
      onElegir={(id) => ir(['personajes', personaje.id, id === 'ficha' ? null : id])}
    />
  );

  const pantalla = () => {
    if (vista === 'editar') {
      const vida = mesa.recursos.find((r) => r.clave === 'pvActuales');
      return (
        <div className="con-bandeja">
          <div className="pagina">
            <header className="cabecera-personaje">
              <Anillo
                nombre={nombre}
                imagenId={personaje.retratoId}
                parte={vida && vida.maximo > 0 ? vida.actual / vida.maximo : undefined}
              />
              <div className="quien">
                <h1>{nombre}</h1>
                <p>{contexto}</p>
              </div>
              {pestanas}
            </header>
            {datos && ficha ? (
              <EditorPersonaje
                personaje={personaje}
                datos={datos}
                ficha={ficha}
                catalogo={catalogo}
                onCambiar={onCambiar}
                campanas={campanas}
                pestana={pestana}
              />
            ) : (
              <p className="debil abriendo">Abriendo la ficha…</p>
            )}
          </div>
          {ficha && <BandejaEditor personaje={personaje} ficha={ficha} />}
        </div>
      );
    }
    if (vista === 'combate' && ficha) {
      return (
        <CombatePersonaje
          personaje={personaje}
          ficha={ficha}
          catalogo={catalogo}
          reglamento={reglamento}
          mesa={mesa}
          combate={combate}
          campanaId={campanaId}
          sistemaCombate={sistemaCombate}
          conMapa={conMapa}
          pestanas={pestanas}
        />
      );
    }
    return (
      <FichaPersonaje
        personaje={personaje}
        nombre={nombre}
        contexto={contexto}
        datos={datos}
        ficha={vista === 'combate' ? null : ficha}
        catalogo={catalogo}
        mesa={mesa}
        pestanas={pestanas}
      />
    );
  };

  return <Lanzar.Provider value={ficha ? mesa.lanzar : null}>{pantalla()}</Lanzar.Provider>;
}
