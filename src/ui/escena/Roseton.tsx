import type { CSSProperties, ReactNode } from 'react';
import cristal from './cristal.webp';
import { medallon, nervios, pasoDeVida, petalo, punto } from './roseton';

/** Un pétalo de la rosa, mirando hacia donde digan sus grados. */
export interface Petalo {
  id: string;
  grados: number;
  /** De qué cristal es: «fisica», «personaje», «adorno»… Los colores los pone la hoja. */
  clase: string;
  /** Cuánta luz deja pasar, de 0 a 1, en los que la llevan. */
  luz?: number;
}

export const conGrados = (grados: number, luz?: number) =>
  ({ '--g': `${grados}deg`, ...(luz === undefined ? {} : { '--luz': `${Math.round(luz * 100)}%` }) }) as CSSProperties;

/** Por dónde empieza y dónde acaba el cristal de un pétalo, contando desde el centro. */
const DENTRO = 210;
const FUERA = 537;

/** El rosetón encendido: un aro con la vida, el marco de piedra y los pétalos, emplomados. */
export function Roseton({ n, petalos, vida, clase = '', etiqueta, children }: {
  /** De cuántos pétalos es la rosa. */
  n: number;
  petalos: readonly Petalo[];
  vida?: { actual: number; maximo: number };
  clase?: string;
  etiqueta?: string;
  /** Lo que va encima: las caras, los números y lo que haya en el centro. */
  children: ReactNode;
}) {
  const borde = petalo(n, DENTRO, FUERA);
  const vidrio = petalo(n, DENTRO + 19, FUERA - 30, 0.83, 4);
  const cruces = nervios(n, DENTRO, FUERA);
  const { r, radio } = medallon(n);
  // Entre pétalo y pétalo, un clavo de cristal dorado.
  const [cx, cy] = punto(492, 180 / n);
  const clavo = Math.max(20, 216 / n);

  // El plomo, por encima de la luz del cristal. Se dibuja dos veces: la de debajo es su filo.
  const plomos = petalos.map((p) => (
    <g key={p.id} className="petalo" style={conGrados(p.grados)}>
      <path d={borde} strokeWidth="12" />
      <path d={`${vidrio}${cruces}`} strokeWidth="8" />
      <circle cx={cx} cy={cy} r={clavo} strokeWidth="10" />
      {!p.clase.includes('adorno') && <circle cy={-r} r={radio + 4} strokeWidth="10" />}
    </g>
  ));

  return (
    <div
      className={`roseton ${clase}`}
      role={etiqueta ? 'group' : undefined}
      aria-label={etiqueta}
      style={{ '--sitio': r, '--medida': radio * 2 } as CSSProperties}
    >
      <svg className="cristalera" viewBox="-700 -700 1400 1400" aria-hidden="true">
        <circle className="plomo" r="686" />
        {vida && <AroDeVida {...vida} />}
        <circle className="plomo" r="606" />
        <circle className="piedra" r="596" />
        <circle className="piedra canto" r="566" />
        <circle className="piedra honda" r="553" />
        <circle className="plomo" r="546" />
        <circle className="laton" r="500" />
        {petalos.map((p) => (
          <g key={p.id} className={`petalo ${p.clase}`} style={conGrados(p.grados, p.luz)}>
            <path className="sombra" d={borde} />
            <path className="vidrio" d={vidrio} />
            <circle className="clavo" cx={cx} cy={cy} r={clavo} />
            {p.clase.includes('adorno')
              ? <path className="flor" d={FLOR} transform={`translate(0 ${-r})`} />
              : <circle className="medalla" cy={-r} r={radio} />}
          </g>
        ))}
        <image className="aguas" href={cristal} x="-598" y="-598" width="1196" height="1196" />
        <g className="plomos filo" transform="translate(-2 -3.5)">{plomos}</g>
        <g className="plomos">{plomos}</g>
        <circle className="plomo" r={DENTRO - 3} />
      </svg>
      {children}
    </div>
  );
}

/** Una flor de cuatro hojas, para los pétalos en los que no hay nadie. */
const FLOR = 'M0-74a37 37 0 0 1 37 37 37 37 0 0 1 37 37 37 37 0 0 1-37 37 37 37 0 0 1-37 37 37 37 0 0 1-37-37 37 37 0 0 1-37-37 37 37 0 0 1 37-37 37 37 0 0 1 37-37z';

/** La vida, en un aro de cristal que se va apagando. Un trozo son siempre los mismos PV. */
function AroDeVida({ actual, maximo }: { actual: number; maximo: number }) {
  const tope = Math.max(1, maximo);
  const queda = Math.max(0, Math.min(tope, actual));
  const paso = pasoDeVida(tope);
  return (
    <g className="aro-de-vida" transform="rotate(-90)">
      <circle className="gastada" r="646" strokeWidth="46" />
      {queda > 0 && (
        <circle className="queda" r="646" strokeWidth="46" pathLength={tope} strokeDasharray={`${queda} ${tope}`} />
      )}
      <circle
        className="juntas"
        r="646"
        strokeWidth="48"
        pathLength={tope}
        strokeDasharray={`${paso * 0.12} ${paso * 0.88}`}
        strokeDashoffset={paso * 0.06}
      />
    </g>
  );
}

/** El rubí del centro: es el botón de atacar. */
export function Rubi() {
  const lados = Array.from({ length: 12 }, (_, i) => [punto(570, i * 30), punto(570, i * 30 + 30)]);
  return (
    <svg className="rubi" viewBox="-600 -600 1200 1200" aria-hidden="true">
      <circle className="plomo" r="600" />
      {lados.map(([a, b], i) => (
        <path key={i} className={i % 2 ? 'faceta' : 'faceta clara'} d={`M0 0L${a.join(' ')}A570 570 0 0 1 ${b.join(' ')}Z`} />
      ))}
      <circle className="mesa" r="430" />
      <image className="aguas" href={cristal} x="-590" y="-590" width="1180" height="1180" />
      <g className="plomos">
        {lados.map(([a], i) => {
          const [x, y] = punto(430, i * 30);
          return <path key={i} d={`M${x} ${y}L${a.join(' ')}`} strokeWidth="16" />;
        })}
        <circle r="430" strokeWidth="18" />
      </g>
    </svg>
  );
}
