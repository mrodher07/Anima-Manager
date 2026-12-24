import type { ReactNode } from 'react';
import type { Catalogo } from '../datos/paquetes';
import type { DatosCalculo, FichaCalculada, Personaje } from '../motor/personaje';
import { EscenaCampo } from './escena/EscenaCampo';
import { EscenaVinetas } from './escena/EscenaVinetas';
import { Cara } from './escena/Retrato';
import { RosaDeCaracteristicas } from './escena/RosaDeCaracteristicas';
import { MandoFicha } from './Mando';
import { ESTRECHO, useAltos, useMedia } from './medir';
import { turnoDe, type MesaPersonaje } from './mesaPersonaje';
import { useEstilo } from './temas';
import { VistaFicha } from './VistaFicha';

/**
 * La ficha de un personaje: su retrato, la hoja y los mandos. Los tres estilos llevan las mismas
 * partes; dónde va cada una lo dice su hoja de estilos. En «Vidriera» el retrato es el centro de
 * un rosetón, que ya enseña las características, y va con los mandos en el muro.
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
  const estrecho = useMedia(ESTRECHO);
  const caja = useAltos<HTMLDivElement>(
    { '--alto-mando': '.mando', '--alto-portada': '.portada' },
    `${estilo}${estrecho}${Boolean(ficha)}`,
  );

  const portada = (
    <header className="portada">
      <h1 className={nombre.length > 14 ? 'largo' : undefined}>{nombre}</h1>
      <p>{contexto}</p>
    </header>
  );
  const cabeza = <div className="cabeza">{pestanas}</div>;
  const hoja = datos && ficha ? (
    <VistaFicha
      personaje={personaje}
      datos={datos}
      ficha={ficha}
      catalogo={catalogo}
      mesa={mesa}
      sinCaracteristicas={estilo === 'vidriera'}
    />
  ) : (
    <p className="debil abriendo">Abriendo la ficha…</p>
  );
  const mando = ficha && (
    <MandoFicha
      mesa={mesa}
      turno={turnoDe(ficha)}
      retrato={estilo === 'vinetas' && <Cara id={personaje.retratoId} nombre={nombre} />}
      pista={estilo === 'vidriera' ? 'Toca un cristal, o cualquier número azul, y se tira.' : undefined}
    />
  );

  if (estilo === 'vidriera') {
    return (
      <div ref={caja} className="juego vista-ficha nave">
        <div className="muro">
          {estrecho && portada}
          <RosaDeCaracteristicas retratoId={personaje.retratoId} nombre={nombre} ficha={ficha} mesa={mesa} />
          {!estrecho && mando}
        </div>
        <div className="losa">
          {cabeza}
          {!estrecho && portada}
          {hoja}
        </div>
        {estrecho && mando}
      </div>
    );
  }

  const Escena = estilo === 'vinetas' ? EscenaVinetas : EscenaCampo;
  return (
    <div ref={caja} className="juego vista-ficha">
      <Escena retratoId={personaje.retratoId} nombre={nombre} />
      {portada}
      <div className="columna">
        {cabeza}
        {hoja}
      </div>
      {mando}
    </div>
  );
}
