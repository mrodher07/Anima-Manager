import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { ESTILOS, TEMAS, TEMA_POR_DEFECTO, temaDe, temasDe, temaGuardado, guardarTema } from './temas';

const aqui = new URL('./', import.meta.url);
const leer = (ruta: string) => readFileSync(new URL(ruta, aqui), 'utf8');
const css = leer('estilos/temas.css');

/** Lo que cualquier tema tiene que definir para que la interfaz no se rompa. */
const VARIABLES = [
  '--fondo', '--fondo-2', '--panel', '--panel-alto', '--borde', '--borde-campo', '--borde-suave',
  '--texto', '--texto-tenue', '--texto-debil', '--titulo',
  '--acento', '--acento-vivo', '--sobre-acento',
  '--vida', '--cansancio', '--zeon', '--ki', '--psique',
  '--golpe', '--sobre-golpe', '--golpe-texto', '--aliado', '--enemigo', '--tirable',
  '--tinte-vida', '--tinte-aviso', '--tinte-bien', '--velo', '--sombra',
  '--letra-titulo', '--letra-cifra', '--letra-texto',
  '--peso-titulo', '--peso-cifra', '--peso-texto', '--peso-fuerte',
  '--escala', '--radio', '--radio-caja', '--filete', '--remate',
];

/** Las variables que define una regla, buscándola por su selector. */
function variablesEn(hoja: string, selector: string): Map<string, string> {
  const inicio = hoja.indexOf(`${selector} {`);
  if (inicio < 0) return new Map();
  const bloque = hoja.slice(inicio, hoja.indexOf('\n}', inicio));
  return new Map([...bloque.matchAll(/^\s*(--[\w-]+):\s*(.+);$/gm)].map((m) => [m[1], m[2]]));
}

const variablesDe = (id: string) => variablesEn(css, `[data-tema='${id}']`);

describe('catálogo de temas', () => {
  it('están los cuatro ambientes, las viñetas y la vidriera, con el oscuro por defecto', () => {
    // Los identificadores están guardados en los aparatos y en las cuentas: no se cambian.
    expect(TEMAS.map((t) => t.id)).toEqual(['oscuro', 'claro', 'steampunk', 'medieval', 'vinetas', 'vidriera']);
    expect(TEMA_POR_DEFECTO).toBe('oscuro');
  });

  it('cada estilo tiene al menos un tema, y todos los temas son de un estilo', () => {
    expect(ESTILOS.map((e) => [e.id, temasDe(e.id).length])).toEqual([['campo', 4], ['vinetas', 1], ['vidriera', 1]]);
  });

  it('lo que se pone antes de pintar la página es lo mismo que se pone después', () => {
    // `public/tema.js` no puede importar el catálogo: se carga suelto, antes que nada.
    const documentElement = { dataset: {} as Record<string, string> };
    for (const t of TEMAS) {
      new Function('localStorage', 'document', leer('../../public/tema.js'))(
        { getItem: () => t.id }, { documentElement },
      );
      expect(documentElement.dataset).toEqual({ tema: t.id, estilo: t.estilo });
    }
  });

  it('cada tema tiene nombre, descripción y esquema de color', () => {
    for (const t of TEMAS) {
      expect(t.nombre.length, t.id).toBeGreaterThan(0);
      expect(t.descripcion.length, t.id).toBeGreaterThan(10);
      expect(['dark', 'light'], t.id).toContain(t.esquema);
    }
  });

  it('cada tema define las mismas variables, y ninguna de más', () => {
    for (const t of TEMAS) {
      expect([...variablesDe(t.id).keys()].sort(), t.id).toEqual([...VARIABLES].sort());
    }
  });

  it('temaDe cae en el tema por defecto si el id no existe', () => {
    expect(temaDe('steampunk').nombre).toBe('Steampunk');
    expect(temaDe('inventado').id).toBe(TEMA_POR_DEFECTO);
  });
});

describe('las hojas de estilo', () => {
  const hojas = readdirSync(new URL('estilos/', aqui)).filter((n) => n.endsWith('.css'));
  const pantallas = (readdirSync(aqui, { recursive: true }) as string[]).filter((n) => n.endsWith('.tsx'));
  const textos = [
    ...hojas.map((n) => [n, leer(`estilos/${n}`)]),
    ...pantallas.map((n) => [n, leer(n)]),
  ];

  it('no usan ninguna variable que nadie defina', () => {
    const definidas = new Set(textos.flatMap(([, t]) => [...t.matchAll(/['"\s{(](--[a-z][\w-]*)['"]?\s*:/g)].map((m) => m[1])));
    const sueltas = textos.flatMap(([archivo, t]) =>
      // `var(--x, algo)` vale sin definir: trae su propio valor por si acaso.
      [...t.matchAll(/var\((--[\w-]+)\s*\)/g)].filter((m) => !definidas.has(m[1])).map((m) => `${archivo}: ${m[1]}`));
    expect([...new Set(sueltas)]).toEqual([]);
  });

  it('se cargan todas', () => {
    const indice = leer('estilos/index.css');
    expect(hojas.filter((n) => n !== 'index.css' && !indice.includes(`./${n}`))).toEqual([]);
  });
});

/** Luminancia relativa de un `#rrggbb`: 0 es negro y 1 blanco. */
const luz = (c: string) =>
  [1, 3, 5]
    .map((i) => parseInt(c.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((s, x, i) => s + x * [0.2126, 0.7152, 0.0722][i], 0);

/** Contraste entre dos colores, como lo mide la WCAG: de 1 a 21. */
function contraste(a: string, b: string): number {
  const [alta, baja] = [luz(a), luz(b)].sort((x, y) => y - x);
  return (alta + 0.05) / (baja + 0.05);
}

describe('se lee en todos los temas', () => {
  const FONDOS = ['--fondo', '--fondo-2', '--panel', '--panel-alto'];
  const LETRAS = [
    '--texto', '--texto-tenue', '--texto-debil', '--titulo',
    '--vida', '--cansancio', '--zeon', '--ki', '--psique', '--golpe-texto',
  ];

  /** Los pares de color que no llegan a lo que piden. */
  const flojos = (v: Map<string, string>) => {
    const color = (n: string) => v.get(n)!;
    // Los mínimos de la WCAG: 4,5 para leer y 3 para ver dónde empieza un campo vacío.
    const pares: [string, string, number][] = [
      ...LETRAS.flatMap((l) => FONDOS.map((f): [string, string, number] => [l, f, 4.5])),
      ['--sobre-acento', '--acento', 4.5],
      ['--sobre-acento', '--acento-vivo', 4.5],
      ['--sobre-golpe', '--golpe', 4.5],
      // De qué bando es cada ficha se ve en su aro.
      ...FONDOS.flatMap((f): [string, string, number][] => [['--aliado', f, 3], ['--enemigo', f, 3]]),
      ...FONDOS.map((f): [string, string, number] => ['--borde-campo', f, 3]),
    ];
    return pares
      .map(([l, f, minimo]) => ({ par: `${l} sobre ${f}`, minimo, hay: contraste(color(l), color(f)) }))
      .filter((x) => x.hay < x.minimo)
      .map((x) => `${x.par}: ${x.hay.toFixed(2)}`);
  };

  it.each(TEMAS.map((t) => t.id))('%s', (id) => {
    expect(flojos(variablesDe(id))).toEqual([]);
  });

  it('y en el muro de la vidriera, que es de piedra y no de pergamino', () => {
    const muro = variablesEn(leer('estilos/vidriera.css'), "[data-estilo='vidriera'] :is(.armazon, .muro, .mando)");
    expect(muro.size).toBeGreaterThan(20);
    expect(flojos(new Map([...variablesDe('vidriera'), ...muro]))).toEqual([]);
  });

  it('y ninguno deslumbra: ni una superficie pasa de L*94', () => {
    // El blanco puro es L*100. Con él, los temas claros quemaban, sobre todo de noche.
    const claridad = (c: string) => 116 * Math.cbrt(luz(c)) - 16;
    for (const t of TEMAS) {
      for (const f of FONDOS) expect(claridad(variablesDe(t.id).get(f)!), `${f} de ${t.id}`).toBeLessThan(94);
    }
  });
});

describe('preferencia guardada', () => {
  beforeEach(() => {
    const almacen = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => almacen.get(k) ?? null,
      setItem: (k: string, v: string) => void almacen.set(k, v),
    });
  });

  it('recuerda el tema elegido', () => {
    expect(temaGuardado()).toBe(TEMA_POR_DEFECTO);
    guardarTema('medieval');
    expect(temaGuardado()).toBe('medieval');
  });

  it('ignora un tema guardado que ya no existe', () => {
    guardarTema('inventado');
    expect(temaGuardado()).toBe(TEMA_POR_DEFECTO);
  });

  it('no falla si el navegador bloquea localStorage', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('bloqueado'); },
      setItem: () => { throw new Error('bloqueado'); },
    });
    expect(() => guardarTema('claro')).not.toThrow();
    expect(temaGuardado()).toBe(TEMA_POR_DEFECTO);
  });
});
