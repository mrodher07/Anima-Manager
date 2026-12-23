import { Cara } from '../escena/Retrato';
import { Paisaje } from '../escena/Paisaje';
import type { Contendiente } from './asalto';

/** Sin mapa, los dos frente a frente. */
export function Duelo({ yo, rival, lejos, golpe }: {
  yo: Contendiente;
  rival: Contendiente;
  lejos?: string;
  /** Lo que se le acaba de quitar a uno de los dos: «−76». */
  golpe?: { id: string; texto: string };
}) {
  const cuadro = (quien: Contendiente, clase: string) => (
    <div className={`duelista ${clase} ${quien.bando}`}>
      <Cara id={quien.retratoId} nombre={quien.nombre} grande proporcion={0.75} />
      {golpe?.id === quien.id && <strong key={golpe.texto} className="golpe-de">{golpe.texto}</strong>}
    </div>
  );
  return (
    <div className="frente-a-frente" aria-hidden="true">
      <Paisaje />
      {cuadro(yo, 'yo')}
      <span className="entre">{lejos && <span>{lejos}</span>}</span>
      {cuadro(rival, 'el-otro')}
    </div>
  );
}
