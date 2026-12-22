import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Entorno } from './trozos';

/** El módulo guarda lo que falta en esta página: cada prueba estrena la suya. */
let m: typeof import('./trozos');
beforeEach(async () => {
  vi.spyOn(console, 'error').mockReset().mockImplementation(() => {});
  vi.resetModules();
  m = await import('./trozos');
});

type Servidor = Awaited<ReturnType<Entorno['mirar']>>;

/** Un servidor que va contestando lo que se le diga, y se queda con lo último. */
function entorno(...respuestas: Servidor[]) {
  let volver = () => {};
  return {
    mirar: vi.fn(async () => (respuestas.length > 1 ? respuestas.shift()! : respuestas[0])),
    esperar: vi.fn(() => new Promise<void>((seguir) => { volver = seguir; })),
    renovar: vi.fn(async () => {}),
    vuelveLaRed: () => volver(),
  };
}

/** Un trozo que falla las veces que se diga antes de llegar. */
function trozo(fallos: number) {
  let quedan = fallos;
  return vi.fn(async () => {
    if (quedan-- > 0) throw new Error('Failed to fetch dynamically imported module: https://x/assets/a.js');
    return 'aquí está';
  });
}

const unRato = () => new Promise((seguir) => setTimeout(seguir, 5));

describe('traer un trozo que hace falta', () => {
  it('si llega, ni se mira el servidor', async () => {
    const e = entorno('igual');
    expect(await m.traer(trozo(0), e)).toBe('aquí está');
    expect(e.mirar).not.toHaveBeenCalled();
    expect(m.loQueFalta()).toBeNull();
  });

  it('sin conexión lo dice, espera, y al volver sigue solo', async () => {
    const e = entorno('callado');
    const pedido = m.traer(trozo(1), e);
    await unRato();
    expect(m.loQueFalta()).toBe('sin-red');

    e.vuelveLaRed();
    expect(await pedido).toBe('aquí está');
    expect(m.loQueFalta()).toBeNull();
  });

  it('un corte largo no gasta los intentos: nunca pide recargar sin red', async () => {
    const e = entorno('callado');
    const pedido = m.traer(trozo(8), e);
    for (let i = 0; i < 8; i += 1) {
      await unRato();
      expect(m.loQueFalta()).toBe('sin-red');
      e.vuelveLaRed();
    }
    expect(await pedido).toBe('aquí está');
  });

  it('con varios esperando, el aviso no se quita hasta que llegan todos', async () => {
    const [a, b] = [entorno('callado'), entorno('callado')];
    const primero = m.traer(trozo(1), a);
    const segundo = m.traer(trozo(1), b);
    await unRato();
    a.vuelveLaRed();
    await primero;
    expect(m.loQueFalta()).toBe('sin-red');
    b.vuelveLaRed();
    await segundo;
    expect(m.loQueFalta()).toBeNull();
  });

  it('con una versión nueva publicada pide recargar, y no lanza', async () => {
    const pedir = trozo(9);
    const contestado = vi.fn();
    void m.traer(pedir, entorno('otra')).then(contestado, contestado);
    await unRato();
    expect(m.loQueFalta()).toBe('recargar');
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(contestado).not.toHaveBeenCalled();
  });

  it('si vuelve la red y resulta que hay otra versión, también', async () => {
    const e = entorno('callado', 'otra');
    void m.traer(trozo(9), e);
    await unRato();
    e.vuelveLaRed();
    await unRato();
    expect(m.loQueFalta()).toBe('recargar');
  });

  it('con el servidor en su sitio lo pide de nuevo sin fiarse de lo guardado', async () => {
    const e = entorno('igual');
    expect(await m.traer(trozo(2), e)).toBe('aquí está');
    expect(e.renovar).toHaveBeenCalledTimes(2);
    expect(m.loQueFalta()).toBeNull();
  });

  it('y si aun así no llega, no insiste para siempre', async () => {
    const pedir = trozo(9);
    void m.traer(pedir, entorno('igual'));
    await unRato();
    expect(pedir).toHaveBeenCalledTimes(3);
    expect(m.loQueFalta()).toBe('recargar');
    // Lo que se enseña es qué hacer; lo que ha pasado queda en la consola.
    expect(console.error).toHaveBeenCalledOnce();
  });
});

describe('adelantar los demás', () => {
  const yaMismo = async () => {};

  it('van de uno en uno y por orden', async () => {
    const orden: string[] = [];
    const lento = (nombre: string) => async () => {
      orden.push(`empieza ${nombre}`);
      await unRato();
      orden.push(`acaba ${nombre}`);
    };
    m.adelantar([lento('a'), lento('b')], yaMismo, entorno('igual'));
    await vi.waitFor(() => expect(orden).toHaveLength(4));
    expect(orden).toEqual(['empieza a', 'acaba a', 'empieza b', 'acaba b']);
  });

  it('sin red espera sin molestar, y sigue por donde iba', async () => {
    const e = entorno('callado');
    const [a, b] = [trozo(1), trozo(0)];
    m.adelantar([a, b], yaMismo, e);
    await unRato();
    expect(m.loQueFalta()).toBeNull();
    expect(b).not.toHaveBeenCalled();
    e.vuelveLaRed();
    await vi.waitFor(() => expect(b).toHaveBeenCalledOnce());
  });

  it('con una versión nueva lo deja, y no dice nada', async () => {
    const [a, b] = [trozo(9), trozo(0)];
    m.adelantar([a, b], yaMismo, entorno('otra'));
    await unRato();
    expect(a).toHaveBeenCalledOnce();
    expect(b).not.toHaveBeenCalled();
    expect(m.loQueFalta()).toBeNull();
  });

  it('se puede parar', async () => {
    const [a, b] = [trozo(0), trozo(0)];
    const parar = m.adelantar([a, b], unRato as () => Promise<void>, entorno('igual'));
    parar();
    await unRato();
    await unRato();
    expect(a).not.toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
  });
});
