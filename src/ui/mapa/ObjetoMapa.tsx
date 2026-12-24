import type { ReactNode } from 'react';

/*
 * Las cosas de siempre del mapa, dibujadas.
 *
 * Cada una se guarda con su emoji (`ELEMENTOS_DE_SIEMPRE`), que es lo que va en los combates ya
 * empezados y en las copias. Aquí se cambia por un dibujo hecho con los materiales de
 * `mapa.css`, que en cada estilo son otros: pintura, tinta o cristal. Un emoji que se haya
 * inventado la mesa sale tal cual.
 */

interface Dibujo {
  /** Se estira con las casillas que ocupe: un muro, un charco. Lo demás guarda su proporción. */
  estira?: boolean;
  trazo: ReactNode;
}

const DIBUJOS: Record<string, Dibujo> = {
  // Barril, visto desde arriba: las duelas y el aro.
  '🛢️': {
    trazo: (
      <>
        <circle className="madera" cx="50" cy="50" r="39" />
        <circle className="madera clara" cx="50" cy="50" r="30" />
        <path className="veta" d="M50 20v60M35 24v52M65 24v52" />
        <circle className="metal solo-borde" cx="50" cy="50" r="35" />
        <circle className="hueco" cx="58" cy="42" r="4" />
      </>
    ),
  },
  // Caja: las tablas y el travesaño.
  '📦': {
    trazo: (
      <>
        <path className="madera" d="M14 14h72v72H14z" />
        <path className="madera clara" d="M24 24h52v52H24z" />
        <path className="veta" d="M24 41h52M24 59h52" />
        <path className="madera" d="M24 33l9-9 43 43v9h-9L24 33z" />
        <path className="clavo" d="M19 19h.1M81 19h.1M19 81h.1M81 81h.1" />
      </>
    ),
  },
  // Tronco, tumbado.
  '🪵': {
    estira: true,
    trazo: (
      <>
        <path className="madera" d="M16 28h66q12 0 12 22t-12 22H16z" />
        <path className="veta" d="M34 39h38M46 50h34M30 61h34" />
        <ellipse className="madera clara" cx="17" cy="50" rx="12" ry="22" />
        <ellipse className="veta" cx="17" cy="50" rx="6" ry="11" />
      </>
    ),
  },
  // Roca, con sus caras.
  '🪨': {
    trazo: (
      <>
        <path className="piedra" d="M12 60L24 26 52 12l28 14 10 32-20 28-38 2z" />
        <path className="piedra clara" d="M24 26L52 12l28 14-24 18z" />
        <path className="piedra media" d="M24 26l32 18-10 24-34-8z" />
        <path className="veta" d="M56 44l34 14M46 68l24 18" />
      </>
    ),
  },
  // Árbol: la copa.
  '🌳': {
    trazo: (
      <>
        <path className="hoja" d="M50 5c9-3 18 2 20 10 10-1 18 7 17 16 9 5 11 17 4 24 5 9 0 20-10 22-2 10-13 15-22 11-7 7-19 7-25 0-10 3-20-3-22-13-9-3-13-14-8-22-6-8-3-19 6-23 0-9 9-16 18-14 4-7 13-13 22-11z" />
        <path className="hoja clara" d="M47 19c8-3 16 2 17 9 9 0 14 8 11 16 5 7 1 16-7 18-3 8-13 11-20 6-8 3-17-2-18-10-8-3-10-13-4-19-2-8 5-15 13-14 1-3 4-5 8-6z" />
        <path className="veta" d="M42 34q6-6 13-3M34 50q5-7 12-5M52 57q8 0 11-7" />
      </>
    ),
  },
  // Fuego: los leños y la llama.
  '🔥': {
    trazo: (
      <>
        <path className="madera" d="M12 72l68-14 4 12-68 16zM16 58l72 16-4 12-70-16z" />
        <path className="fuego" d="M50 4c4 16 25 24 25 46 0 17-11 27-25 27S25 67 25 51c0-9 5-15 9-20 1 7 4 9 7 10 4-13 1-24 9-37z" />
        <path className="fuego claro" d="M51 36c3 9 12 14 12 25 0 9-6 14-13 14s-13-5-13-13c0-6 3-9 5-12 1 3 2 5 4 5 3-6 1-12 5-19z" />
      </>
    ),
  },
  // Puerta, de frente.
  '🚪': {
    trazo: (
      <>
        <path className="piedra" d="M14 94V42Q14 6 50 6t36 36v52z" />
        <path className="madera" d="M24 94V44q0-28 26-28t26 28v50z" />
        <path className="veta" d="M41 18v76M59 18v76" />
        <path className="metal" d="M24 40h30v6H24zM24 72h30v6H24z" />
        <circle className="oro" cx="66" cy="60" r="5" />
      </>
    ),
  },
  // Silla: el asiento y el respaldo.
  '🪑': {
    trazo: (
      <>
        <path className="madera" d="M22 30h56v52H22z" />
        <path className="tela" d="M30 38h40v36H30z" />
        <path className="madera" d="M16 14h68v16H16z" />
        <path className="veta" d="M32 14v16M50 14v16M68 14v16" />
      </>
    ),
  },
  // Cama: la almohada y la manta.
  '🛏️': {
    estira: true,
    trazo: (
      <>
        <path className="madera" d="M14 5h72v90H14z" />
        <path className="papel" d="M21 14h58v76H21z" />
        <path className="papel media" d="M29 18h42v17H29z" />
        <path className="tela" d="M21 44h58v46H21z" />
        <path className="veta" d="M21 53h58" />
      </>
    ),
  },
  // Urna.
  '⚱️': {
    trazo: (
      <>
        <path className="barro" d="M34 14h32v8l-6 6c14 6 20 16 20 28 0 16-10 26-18 32v6H38v-6c-8-6-18-16-18-32 0-12 6-22 20-28l-6-6z" />
        <path className="barro claro" d="M21 50h58q1 8-2 14H23q-3-6-2-14z" />
        <path className="veta" d="M27 57l6-5 6 5 6-5 6 5 6-5 6 5 6-5 5 4M34 22h32" />
      </>
    ),
  },
  // Tesoro: el arca, con lo que asoma.
  '💰': {
    trazo: (
      <>
        <path className="madera" d="M10 46Q10 18 34 18h32q24 0 24 28z" />
        <path className="oro" d="M14 46q4-9 11-6 4-9 13-5 6-8 13-1 7-6 13 1 8-4 12 5 7-3 10 6z" />
        <path className="madera clara" d="M10 46h80v38H10z" />
        <path className="metal" d="M24 46h8v38h-8zM68 46h8v38h-8z" />
        <path className="oro" d="M41 46h18v18q0 6-9 6t-9-6z" />
        <path className="hueco" d="M47 53h6v9h-6z" />
      </>
    ),
  },
  // Vela, encendida.
  '🕯️': {
    trazo: (
      <>
        <circle className="halo" cx="50" cy="28" r="26" />
        <path className="papel" d="M39 44h22v38H39z" />
        <path className="papel media" d="M39 44h22v7q-4 7-7 0-3 12-7 3-3 5-8-1z" />
        <path className="metal" d="M26 82h48l-6 11H32z" />
        <path className="fuego claro" d="M50 8c5 9 9 13 9 21 0 6-4 10-9 10s-9-4-9-10c0-8 4-12 9-21z" />
        <path className="veta" d="M50 34v10" />
      </>
    ),
  },
  // Sangre.
  '🩸': {
    estira: true,
    trazo: (
      <>
        <path className="sangre" d="M30 24c12-10 26 2 38-2 14-4 22 8 16 20-4 9 8 14 4 26-5 13-20 6-30 12-12 8-28 8-32-6-2-9-14-8-15-20-1-11 9-22 19-30z" />
        <path className="sangre" d="M88 14a5 5 0 1 0 .1 0zM12 80a6 6 0 1 0 .1 0zM76 88a4 4 0 1 0 .1 0z" />
        <path className="brillo" d="M36 34q8-6 17-2" />
      </>
    ),
  },
  // Agua: el charco y sus ondas.
  '💧': {
    estira: true,
    trazo: (
      <>
        <path className="agua" d="M20 30c14-16 32-8 46-12 16-4 28 12 24 26-3 12 4 22-8 34-13 12-30 6-44 10C22 92 6 82 8 62c1-12 4-22 12-32z" />
        <path className="agua clara" d="M30 40c10-9 22-4 32-6 11-2 18 7 15 17-2 8 0 15-8 21-9 6-20 2-30 4-11 2-20-5-18-18 1-8 4-13 9-18z" />
        <path className="brillo" d="M36 48q8-6 17-2M50 66q8 2 15-3" />
      </>
    ),
  },
  // Agujero.
  '🕳️': {
    estira: true,
    trazo: (
      <>
        <path className="piedra media" d="M22 18l30-10 28 12 12 30-12 30-30 12-30-12L8 48z" />
        <path className="hueco" d="M28 28l24-9 22 10 9 22-10 22-23 9-22-9-9-22z" />
        <path className="veta" d="M22 18l6 10M80 20l-6 9M92 50l-9 1M80 80l-7-7M8 48l11 3" />
      </>
    ),
  },
  // Muro: llena la casilla, para que varios seguidos hagan pared.
  '⬛': {
    estira: true,
    trazo: (
      <>
        <path className="piedra" d="M0 0h100v100H0z" />
        <path className="piedra clara" d="M3 3h44v28H3zM53 36h44v28H53zM3 69h28v28H3z" />
        <path className="piedra media" d="M53 3h44v28H53zM3 36h44v28H3zM37 69h60v28H37z" />
      </>
    ),
  },
};

/** El dibujo de una cosa, o su emoji si es de los que se ha inventado la mesa. */
export function ObjetoMapa({ icono = '⬛' }: { icono?: string }) {
  const dibujo = DIBUJOS[icono];
  if (!dibujo) return <span className="emoji" aria-hidden="true">{icono}</span>;
  return (
    <svg
      className={`objeto${dibujo.estira ? ' estira' : ''}`}
      viewBox="0 0 100 100"
      preserveAspectRatio={dibujo.estira ? 'none' : undefined}
      aria-hidden="true"
    >
      {dibujo.trazo}
    </svg>
  );
}

/** Los que tienen dibujo: la prueba mira que no falte ninguno de los de siempre. */
export const CON_DIBUJO: readonly string[] = Object.keys(DIBUJOS);
