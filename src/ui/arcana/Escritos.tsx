import type { Grimorio, RitualMistico } from '../../datos/tipos';
import { Entradas, Fichero } from './comun';

/** Rituales místicos: no piden el Don, sólo conocerlos y tener las habilidades que exigen. */
export function Rituales({ rituales }: { rituales: RitualMistico[] }) {
  return (
    <>
      <p className="tenue">
        No hace falta el Don: basta con conocer el ritual y cumplir lo que pide. El Zeón se puede
        repartir entre todos los que participan.
      </p>
      <Entradas
        lista={rituales}
        claveDe={(r) => r.ritual}
        apunteDe={(r) => r.requerimientos}
        buscarEn={(r) => [r.ritual, r.efecto, r.requerimientos].join(' ')}
        etiqueta="Buscar por nombre, efecto o habilidad"
      >
        {(r) => (
          <>
            {r.descripcion && <p className="tenue prosa">{r.descripcion}</p>}
            <Fichero
              campos={[
                ['Integrantes', r.integrantes],
                ['Tiempo', r.tiempo],
                ['Zeón', r.coste],
                ['Pide', r.requerimientos],
                ['Realización', r.realizacion],
                ['Efecto', r.efecto],
                ['In Momentum', r.inMomentum],
              ]}
            />
          </>
        )}
      </Entradas>
    </>
  );
}

export function Grimorios({ grimorios }: { grimorios: Grimorio[] }) {
  return (
    <Entradas
      lista={grimorios}
      claveDe={(g) => g.grimorio}
      apunteDe={(g) => `en ${g.idioma}`}
      buscarEn={(g) => Object.values(g).join(' ')}
      etiqueta="Buscar un grimorio, o lo que trae dentro"
    >
      {(g) => (
        <>
          {g.descripcion && <p className="tenue prosa">{g.descripcion}</p>}
          <Fichero
            campos={[
              ['Conjuros', g.conjuros],
              ['Rituales', g.rituales],
              ['Invocaciones', g.invocaciones],
              ['Criaturas', g.criaturas],
              ['Teoría Mágica', g.teoriaMagica],
              ['Conocimiento', g.conocimiento],
              ['Especial', g.especial],
            ]}
          />
          {g.pagina && <p className="menor debil">Arcana Exxet, página {g.pagina}.</p>}
        </>
      )}
    </Entradas>
  );
}
