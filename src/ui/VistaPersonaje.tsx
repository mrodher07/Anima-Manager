import { useMemo } from 'react';
import type { Combate } from '../almacen/almacen';
import type { SistemaCombate } from '../motor/combateAlternativo';
import { calcular, nivelTotalDe, type Personaje } from '../motor/personaje';
import { Anillo } from './Anillo';
import { BandejaEditor } from './BandejaEditor';
import { BandejaPersonaje } from './Bandeja';
import { CombatePersonaje } from './CombatePersonaje';
import { Lanzar } from './Dados';
import { EditorPersonaje } from './EditorPersonaje';
import { useDatosCalculo, type Contexto } from './estado';
import { turnoDe, useMesaPersonaje } from './mesaPersonaje';
import { Pestanas } from './Pestanas';
import { ir } from './ruta';
import { VistaFicha } from './VistaFicha';
import { describirPersonaje } from './VistaPersonajes';
import { enLinea } from './texto';

const VISTAS = [
  { id: 'ficha', texto: 'Ficha' },
  { id: 'combate', texto: 'Combate' },
  { id: 'editar', texto: 'Editar' },
] as const;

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
 * Un personaje abierto: su hoja a la izquierda y, a la derecha, la bandeja con lo que cambia
 * durante la partida.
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
  const vista = VISTAS.find((v) => v.id === pedida)?.id ?? 'ficha';
  const datos = useDatosCalculo(catalogo, personaje);
  // Una sola vez para todo lo que hay en pantalla. Es lo más caro que hace la aplicación, y
  // se repetía al pulsar cualquier botón.
  const ficha = useMemo(
    () => (datos ? calcular(personaje, datos, reglamento) : null),
    [personaje, datos, reglamento],
  );
  const mesa = useMesaPersonaje({ personaje, ficha, reglamento, campanaId, combate, onCambiar });

  const nombre = personaje.nombre || 'Sin nombre';
  const vida = mesa.recursos.find((r) => r.clave === 'pvActuales');
  const contexto = enLinea(`${describirPersonaje(personaje)}, nivel\u00a0${nivelTotalDe(personaje)}`, personaje.jugador);

  return (
    <Lanzar.Provider value={ficha ? mesa.lanzar : null}>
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
            <Pestanas
              etiqueta="Partes del personaje"
              pestanas={VISTAS}
              actual={vista}
              onElegir={(id) => ir(['personajes', personaje.id, id === 'ficha' ? null : id])}
            />
          </header>

          {!datos || !ficha ? (
            <p className="debil">Abriendo la ficha…</p>
          ) : vista === 'editar' ? (
            <EditorPersonaje
              personaje={personaje}
              datos={datos}
              ficha={ficha}
              catalogo={catalogo}
              onCambiar={onCambiar}
              campanas={campanas}
              pestana={pestana}
            />
          ) : vista === 'combate' ? (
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
            />
          ) : (
            <VistaFicha personaje={personaje} datos={datos} ficha={ficha} catalogo={catalogo} mesa={mesa} />
          )}
        </div>

        {ficha && (vista === 'editar'
          ? <BandejaEditor personaje={personaje} ficha={ficha} />
          : <BandejaPersonaje mesa={mesa} turno={turnoDe(ficha)} />)}
      </div>
    </Lanzar.Provider>
  );
}
