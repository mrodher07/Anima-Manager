import type { ReactNode } from 'react';
import type { Catalogo } from '../datos/paquetes';
import type { DatosCalculo, FichaCalculada, Personaje } from '../motor/personaje';
import { EscenaCampo } from './escena/EscenaCampo';
import { EscenaVinetas } from './escena/EscenaVinetas';
import { Cara } from './escena/Retrato';
import { MandoFicha } from './Mando';
import { useAltos } from './medir';
import { turnoDe, type MesaPersonaje } from './mesaPersonaje';
import { useEstilo } from './temas';
import { VistaFicha } from './VistaFicha';

/**
 * La ficha de un personaje: su retrato, la hoja y los mandos. Los tres estilos llevan las mismas
 * tres partes; dónde va cada una lo dice su hoja de estilos.
 */
export function FichaPersonaje({ personaje, nombre, contexto, datos, ficha, catalogo, mesa, pestanas }: {
  personaje: Personaje;
  nombre: string;
  /** «Jayán, Paladín Oscuro, nivel 1». */
  contexto: string;
  /** Sin valor mientras se abre. */
  datos: DatosCalculo | null;
  ficha: FichaCalculada | null;
  catalogo: Catalogo;
  mesa: MesaPersonaje;
  pestanas: ReactNode;
}) {
  const estilo = useEstilo();
  const caja = useAltos<HTMLDivElement>({ '--alto-mando': '.mando', '--alto-portada': '.portada' }, `${estilo}${Boolean(ficha)}`);
  const Escena = estilo === 'vinetas' ? EscenaVinetas : EscenaCampo;
  return (
    <div ref={caja} className="juego vista-ficha">
      <Escena retratoId={personaje.retratoId} nombre={nombre} />
      <header className="portada">
        <h1 className={nombre.length > 14 ? 'largo' : undefined}>{nombre}</h1>
        <p>{contexto}</p>
      </header>
      <div className="columna">
        <div className="cabeza">{pestanas}</div>
        {datos && ficha ? (
          <VistaFicha personaje={personaje} datos={datos} ficha={ficha} catalogo={catalogo} mesa={mesa} />
        ) : (
          <p className="debil abriendo">Abriendo la ficha…</p>
        )}
      </div>
      {ficha && (
        <MandoFicha
          mesa={mesa}
          turno={turnoDe(ficha)}
          retrato={estilo === 'vinetas' && <Cara id={personaje.retratoId} nombre={nombre} proporcion={1.6} />}
        />
      )}
    </div>
  );
}
