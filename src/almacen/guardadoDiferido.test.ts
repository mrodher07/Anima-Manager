import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { guardadoDiferido } from './guardadoDiferido';

describe('guardar con retardo', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  const montar = () => {
    const escritos: string[] = [];
    const g = guardadoDiferido<{ id: string; v: string }>(async (x) => { escritos.push(`${x.id}=${x.v}`); });
    return { escritos, g };
  };

  it('varias pulsaciones seguidas son una sola escritura, la última', () => {
    const { escritos, g } = montar();
    g.guardar({ id: 'a', v: 'M' });
    vi.advanceTimersByTime(200);
    g.guardar({ id: 'a', v: 'Me' });
    vi.advanceTimersByTime(200);
    expect(escritos).toEqual([]);
    vi.advanceTimersByTime(200);
    expect(escritos).toEqual(['a=Me']);
  });

  it('al cerrar la página se escribe lo que quedara, y no se repite después', async () => {
    const { escritos, g } = montar();
    g.guardar({ id: 'a', v: '1' });
    g.guardar({ id: 'b', v: '2' });
    await g.vaciar();
    expect(escritos).toEqual(['a=1', 'b=2']);
    vi.advanceTimersByTime(1000);
    expect(escritos).toHaveLength(2);
  });

  it('una ficha borrada no vuelve por un guardado que iba en camino', () => {
    const { escritos, g } = montar();
    g.guardar({ id: 'a', v: '1' });
    g.olvidar('a');
    vi.advanceTimersByTime(1000);
    expect(escritos).toEqual([]);
  });

  it('dice qué hay sin guardar, para no pisarlo al releer', () => {
    const { g } = montar();
    g.guardar({ id: 'a', v: '1' });
    expect(g.pendiente('a')?.v).toBe('1');
    vi.advanceTimersByTime(400);
    expect(g.pendiente('a')).toBeUndefined();
  });
});
