/**
 * Las partes de la aplicación que se cargan aparte.
 *
 * Al entrar se baja sólo lo que se ve; lo demás —las otras pantallas, el catálogo de los
 * manuales, el lector de Excel— se va trayendo después. Un trozo puede no llegar por dos
 * motivos, y cada uno pide una cosa:
 *
 * - **No hay conexión.** Recargar sería quedarse sin aplicación: se espera a que vuelva y se
 *   sigue donde estaba.
 * - **Se ha publicado una versión nueva** con la aplicación abierta, y los trozos de la
 *   anterior ya no están en el servidor. Ahí sí hay que recargar, pero cuándo lo decide quien
 *   está jugando, que puede tener un ataque a medias.
 *
 * En el programa de escritorio los trozos van dentro y nada de esto llega a pasar.
 */
export type Falta = 'sin-red' | 'recargar';

type Trozo<T> = () => Promise<T>;

/** Lo que contesta el servidor: la misma versión que está abierta, otra, o nada. */
type Servidor = 'igual' | 'otra' | 'callado';

export interface Entorno {
  mirar: () => Promise<Servidor>;
  /** Hasta que merezca la pena volver a probar. */
  esperar: (intento: number) => Promise<void>;
  /** Vuelve a pedir lo que ha fallado sin fiarse de lo que haya guardado el navegador. */
  renovar: (error: unknown) => Promise<void>;
}

/** Con el servidor en su sitio, las veces que se pide un trozo antes de darlo por perdido. */
const INTENTOS = 3;

// ── Lo que falta ────────────────────────────────────────────────────────────

const esperando = new Set<symbol>();
const oyentes = new Set<() => void>();
let hayQueRecargar = false;

const cambio = () => oyentes.forEach((avisar) => avisar());

/** Si ahora mismo hace falta algo que no ha llegado. */
export function loQueFalta(): Falta | null {
  if (hayQueRecargar) return 'recargar';
  return esperando.size > 0 ? 'sin-red' : null;
}

export function alCambiarLoQueFalta(avisar: () => void): () => void {
  oyentes.add(avisar);
  return () => { oyentes.delete(avisar); };
}

// ── Pedirlos ────────────────────────────────────────────────────────────────

/**
 * Trae un trozo que hace falta ya. Si no llega no lanza: espera a la conexión, o deja dicho
 * que hay que recargar y no contesta nunca, porque lo siguiente es la página nueva.
 */
export async function traer<T>(pedir: Trozo<T>, entorno: Entorno = NAVEGADOR): Promise<T> {
  const yo = Symbol('trozo');
  try {
    return await insistir(pedir, entorno, () => {
      esperando.add(yo);
      cambio();
    });
  } catch (error) {
    console.error(error);
    hayQueRecargar = true;
    cambio();
    return await new Promise<never>(() => {});
  } finally {
    if (esperando.delete(yo)) cambio();
  }
}

/**
 * Va trayendo lo demás de uno en uno, cuando el navegador no tiene nada mejor que hacer. Con
 * todo cargado, ni un corte ni una versión nueva se notan a mitad de una partida.
 *
 * No avisa de lo que falle: todavía no le hace falta a nadie.
 */
export function adelantar(
  trozos: Trozo<unknown>[],
  ocio: () => Promise<void> = ratoLibre,
  entorno: Entorno = NAVEGADOR,
): () => void {
  let parado = false;
  const irTrayendo = async () => {
    for (const pedir of trozos) {
      await ocio();
      if (parado) return;
      await insistir(pedir, entorno);
    }
  };
  irTrayendo().catch(() => { /* Hay una versión nueva. Se dirá si llega a hacer falta. */ });
  return () => { parado = true; };
}

async function insistir<T>(pedir: Trozo<T>, entorno: Entorno, sinRed?: () => void): Promise<T> {
  let fallos = 0;
  for (let intento = 0; ; intento += 1) {
    try {
      return await pedir();
    } catch (error) {
      const servidor = await entorno.mirar();
      if (servidor === 'callado') {
        sinRed?.();
        await entorno.esperar(intento);
        continue;
      }
      fallos += 1;
      if (servidor === 'otra' || fallos >= INTENTOS) throw error;
      await entorno.renovar(error);
    }
  }
}

// ── El navegador ────────────────────────────────────────────────────────────

/** El programa de arranque lleva su versión en el nombre: si la página pide otro, hay otra. */
async function mirarServidor(): Promise<Servidor> {
  try {
    const respuesta = await fetch(location.pathname, { cache: 'no-store' });
    if (!respuesta.ok) return 'callado';
    const mio = document.querySelector('script[type="module"][src]')?.getAttribute('src');
    return !mio || (await respuesta.text()).includes(mio) ? 'igual' : 'otra';
  } catch {
    return 'callado';
  }
}

// Una ficha pide catorce trozos a la vez: si faltan, se pregunta una sola vez por todos.
let mirada: Promise<Servidor> | null = null;

const NAVEGADOR: Entorno = {
  mirar: () => (mirada ??= mirarServidor().finally(() => { mirada = null; })),

  esperar: (intento) =>
    new Promise((seguir) => {
      const listo = () => {
        clearTimeout(reloj);
        window.removeEventListener('online', listo);
        seguir();
      };
      const reloj = setTimeout(listo, Math.min(15_000, 2_000 * 2 ** intento));
      window.addEventListener('online', listo);
    }),

  // Los trozos se guardan un año: si alguna vez se guardó una respuesta mala, se quedaría.
  renovar: async (error) => {
    const direccion = /https?:\/\/\S+/.exec(String(error))?.[0];
    if (direccion) await fetch(direccion, { cache: 'reload' }).catch(() => undefined);
  },
};

function ratoLibre(): Promise<void> {
  return new Promise((seguir) => {
    // Safari no tiene `requestIdleCallback`.
    if ('requestIdleCallback' in window) window.requestIdleCallback(() => seguir());
    else setTimeout(seguir, 300);
  });
}
