/** Los picos de un grito. Se calculan una vez y siempre salen los mismos: ninguno igual a otro. */
const PICOS = Array.from({ length: 34 }, (_, i) => {
  const a = (i / 34) * 2 * Math.PI - Math.PI / 2;
  const r = i % 2 ? 0.735 + 0.05 * Math.sin(i * 2.3) : 0.94 + 0.06 * Math.sin(i * 1.7 + 1);
  return `${(50 + 50 * r * Math.cos(a)).toFixed(1)},${(50 + 50 * r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

/** El bocadillo de los gritos, en «Viñetas». Se estira con lo que lleve dentro. */
export const Estrella = () => (
  <svg className="estrella" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polygon points={PICOS} vectorEffect="non-scaling-stroke" />
  </svg>
);
