/** Cómo se escriben los números y cómo se busca en una lista. */

/** Un número con el signo menos de verdad, no con un guion: «−35». */
export function numero(n: number): string {
  return n < 0 ? `−${Math.abs(n)}` : String(n);
}

/** Con el signo siempre a la vista, para los bonos: «+15», «−5», «0». */
export function conSigno(n: number): string {
  return n > 0 ? `+${n}` : numero(n);
}

/** Sin tildes ni mayúsculas: quien busca «hipolito» quiere encontrar a «Hipólito». */
export function paraBuscar(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

/** Si un texto contiene lo buscado. Con la búsqueda vacía, todo vale. */
export function contiene(texto: string, busqueda: string): boolean {
  const b = paraBuscar(busqueda);
  return !b || paraBuscar(texto).includes(b);
}

const NO_BASTA_SOLA = /^(el|la|los|las|un|una|don|doña|san|santa|fray|sir|lord|lady|madre|padre)$/i;

/**
 * Cómo se llama a alguien donde no cabe entero: «Verena, la jefa» → «Verena», «La Dama Negra»
 * → «La Dama». El número de los que van en grupo se queda, que es lo que distingue a uno de otro.
 */
export function nombreCorto(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/);
  const cuantas = NO_BASTA_SOLA.test(palabras[0]) ? 2 : 1;
  const ultima = palabras[palabras.length - 1];
  const cual = palabras.length > cuantas && /^#?\d+$/.test(ultima) ? ` ${ultima}` : '';
  return palabras.slice(0, cuantas).join(' ').replace(/[,.;:]+$/, '') + cual;
}

/** Apuntes sueltos en una línea: «Humano · Mentalista · nivel 2». Los que falten se saltan. */
export function enLinea(...partes: (string | number | null | undefined | false)[]): string {
  // Con el espacio duro, si la línea se parte el punto no se va solo a la siguiente.
  return partes.filter((p) => p !== '' && p !== null && p !== undefined && p !== false).join('\u00a0· ');
}

/** «Acrobacias: 186» → lo que se tiró y lo que salió, para poner el número en grande. */
export function partirTirada(texto: string): { que: string; total: string | null } {
  const m = /^(.*\S)\s*:\s*([−-]?\d+)$/.exec(texto);
  return m ? { que: m[1], total: m[2].replace('-', '−') } : { que: texto, total: null };
}

/** «hace un momento», «21:14», «ayer 21:14», «3 mar 21:14». */
export function cuando(fecha: string, ahora = new Date()): string {
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return '';
  const hora = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((dia(ahora) - dia(d)) / 86_400_000);
  if (dias === 0) return hora;
  if (dias === 1) return `ayer ${hora}`;
  return `${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} ${hora}`;
}
