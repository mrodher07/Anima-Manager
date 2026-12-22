import type { Catalogo } from '../../datos/paquetes';
import type { DatosCalculo, FichaCalculada, Personaje } from '../../motor/personaje';

/** Lo que recibe cada pestaña del editor. */
export interface PropsPestana {
  personaje: Personaje;
  datos: DatosCalculo;
  /** La ficha ya calculada, para ir viendo lo que sale mientras se escribe. */
  ficha: FichaCalculada;
  catalogo: Catalogo;
  /** Cambia una parte del personaje y deja lo demás como está. */
  set: (cambios: Partial<Personaje>) => void;
}
