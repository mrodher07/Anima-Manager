import { useMemo } from 'react';
import type { Invocacion } from '../../datos/tipos';
import { agruparPoderes } from '../../motor/encarnaciones';
import { Dato } from '../Dato';
import { Entradas, Fichero } from './comun';
import { enLinea } from '../texto';

/** «NA» y «—» son la manera que tiene el manual de decir que no hay número. */
const hay = (v: string) => v !== 'NA' && v !== '—';

function Poder({ i, suelto }: { i: Invocacion; suelto?: boolean }) {
  return (
    <div className={suelto ? undefined : 'poder-de'}>
      {!suelto && <h2>{i.invocacion}</h2>}
      <div className="fila-datos">
        {hay(i.dificultad) && <Dato nombre="Dificultad" valor={i.dificultad} />}
        {hay(i.coste) && <Dato nombre="Coste" valor={i.coste} nota="de Zeón" />}
        {hay(i.hAtaque) && <Dato nombre="Ataque" valor={i.hAtaque} />}
        {hay(i.hDefensa) && <Dato nombre="Defensa" valor={i.hDefensa} />}
        {hay(i.accion) && <Dato nombre="Acción" valor={i.accion} />}
      </div>
      <Fichero
        campos={[
          ['Efecto', i.efecto],
          ['Duración', i.duracion],
          ['Pacto', i.pacto],
          ['Apariencia', i.apariencia],
          ['Nota', i.notas],
        ]}
      />
    </div>
  );
}

export function Invocaciones({ invocaciones }: { invocaciones: Invocacion[] }) {
  // Las que tienen varios poderes vienen repartidas en varias entradas: aquí van juntas.
  const grupos = useMemo(() => agruparPoderes(invocaciones), [invocaciones]);
  return (
    <Entradas
      lista={grupos}
      claveDe={(g) => g.madre.invocacion}
      apunteDe={({ madre }) =>
        enLinea(
          madre.grupo,
          hay(madre.dificultad) && `dificultad ${madre.dificultad}`,
          hay(madre.coste) && `${madre.coste} de Zeón`,
        )}
      buscarEn={(g) => [g.madre.invocacion, g.madre.grupo, ...g.poderes.map((p) => p.invocacion)].join(' ')}
      etiqueta="Buscar por nombre, grupo o poder"
    >
      {(g) => (
        <>
          {g.madre.descripcion && <p className="tenue prosa">{g.madre.descripcion}</p>}
          <Poder i={g.madre} suelto />
          {g.poderes.map((p) => <Poder key={p.invocacion} i={p} />)}
        </>
      )}
    </Entradas>
  );
}
