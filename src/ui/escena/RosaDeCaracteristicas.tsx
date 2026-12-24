import { useEffect, useState } from 'react';
import { CARACTERISTICAS, type FichaCalculada } from '../../motor/personaje';
import { Tirable } from '../Dados';
import type { MesaPersonaje, Resultado } from '../mesaPersonaje';
import { NOMBRE_CARACTERISTICA } from '../nombres';
import { conSigno } from '../texto';
import { Cara } from './Retrato';
import { Roseton, conGrados } from './Roseton';

const FISICAS = new Set<string>(['AGI', 'CON', 'DES', 'FUE']);

/** Cuanto más alta, más luz deja pasar: de 2, apagada, a 13, a pleno sol. */
const luzDe = (valor: number) => Math.max(0, Math.min(1, (valor - 2) / 11));

/** Lo que se queda en el centro lo que acaba de salir, antes de volver a ser un retrato. */
const A_LA_VISTA = 12_000;

/** El centro: el retrato y, al tirar, lo que ha salido. También va escrito debajo, y ahí no se va. */
function Centro({ retratoId, nombre, ultimo }: { retratoId?: string | null; nombre: string; ultimo: Resultado | null }) {
  const [visto, setVisto] = useState(ultimo?.serie);
  const serie = ultimo?.serie;
  useEffect(() => {
    const reloj = setTimeout(() => setVisto(serie), A_LA_VISTA);
    return () => clearTimeout(reloj);
  }, [serie]);
  if (!ultimo || visto === serie) return <Cara id={retratoId} nombre={nombre} grande />;
  return (
    <div key={serie} className={`veredicto lo-tirado ${ultimo.tono ?? ''}`} aria-hidden="true">
      <strong>{ultimo.total}</strong>
      <span>{ultimo.que}</span>
    </div>
  );
}

/** La ficha en «Vidriera»: una rosa de ocho pétalos, uno por característica, que se tocan y se tiran. */
export function RosaDeCaracteristicas({ retratoId, nombre, ficha, mesa }: {
  retratoId?: string | null;
  nombre: string;
  /** Sin valor mientras se abre: la rosa está, pero apagada. */
  ficha: FichaCalculada | null;
  mesa: MesaPersonaje;
}) {
  return (
    <Roseton
      n={8}
      clase="de-caracteristicas"
      etiqueta="Características"
      vida={mesa.recursos.find((r) => r.clave === 'pvActuales')}
      petalos={CARACTERISTICAS.map((c, i) => ({
        id: c,
        grados: i * 45,
        clase: FISICAS.has(c) ? 'fisica' : 'mental',
        luz: ficha ? luzDe(ficha.caracteristicas[c].total) : 0,
      }))}
    >
      {ficha && CARACTERISTICAS.map((c, i) => (
        <div key={c} className="en-su-petalo" style={conGrados(i * 45)}>
          <span className="chapa">
            <abbr title={NOMBRE_CARACTERISTICA[c]}>{c}</abbr> <span className="bono">{conSigno(ficha.caracteristicas[c].bono)}</span>
          </span>
          <Tirable que={NOMBRE_CARACTERISTICA[c]} valor={ficha.caracteristicas[c].total} clase="caracteristica" />
        </div>
      ))}
      <div className="corazon"><Centro retratoId={retratoId} nombre={nombre} ultimo={mesa.ultimo} /></div>
    </Roseton>
  );
}
