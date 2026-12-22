import { describe, expect, it } from 'vitest';
import { montarRuta, partirRuta } from './ruta';

describe('la dirección', () => {
  it('va y vuelve, también con nombres raros', () => {
    const partes = ['personajes', 'a/b ñ', 'editar'];
    expect(partirRuta(montarRuta(partes))).toEqual(partes);
  });

  it('se salta las partes vacías', () => {
    expect(montarRuta(['personajes', null, undefined, ''])).toBe('#/personajes');
    expect(partirRuta('#/')).toEqual([]);
  });

  it('no toca lo que deja Supabase al volver del correo', () => {
    expect(partirRuta('#access_token=abc&type=recovery')).toEqual([]);
  });

  it('una dirección mal escrita no rompe nada', () => {
    expect(partirRuta('#/personajes/%E0%A4%A')).toEqual(['personajes', '%E0%A4%A']);
  });
});
