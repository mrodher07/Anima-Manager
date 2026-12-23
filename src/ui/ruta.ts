import { useSyncExternalStore } from 'react';

/**
 * Dónde está uno, en la dirección: `#/personajes/<id>/combate`.
 *
 * Va detrás de la almohadilla para que valga igual en la web, en el programa de escritorio
 * —que no tiene servidor— y sin conexión. Con esto, recargar no te saca de la ficha y el
 * botón «atrás» del móvil vuelve a la lista en vez de cerrar la aplicación.
 */
export function partirRuta(hash: string): string[] {
  // Lo que no empieza por «#/» no es nuestro: el enlace de recuperar la contraseña también
  // vuelve con cosas detrás de la almohadilla, y son de Supabase.
  if (!hash.startsWith('#/')) return [];
  return hash
    .slice(2)
    .split('/')
    .filter(Boolean)
    .map((p) => {
      try {
        return decodeURIComponent(p);
      } catch {
        return p;
      }
    });
}

export function montarRuta(partes: (string | null | undefined)[]): string {
  return `#/${partes.filter((p): p is string => Boolean(p)).map(encodeURIComponent).join('/')}`;
}

/** Las tres maneras de ver un personaje abierto. La ficha es la que sale si no se dice otra. */
export const VISTAS = [
  { id: 'ficha', texto: 'Ficha' },
  { id: 'combate', texto: 'Combate' },
  { id: 'editar', texto: 'Editar' },
] as const;
export type Vista = (typeof VISTAS)[number]['id'];
export const vistaDe = (pedida: string | undefined): Vista =>
  VISTAS.find((v) => v.id === pedida)?.id ?? 'ficha';

const suscribir = (avisar: () => void) => {
  window.addEventListener('hashchange', avisar);
  return () => window.removeEventListener('hashchange', avisar);
};

export function ir(partes: (string | null | undefined)[], { reemplazar = false } = {}): void {
  const destino = montarRuta(partes);
  if (destino === window.location.hash) return;
  if (reemplazar) {
    window.history.replaceState(window.history.state, '', destino);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = destino;
  }
}

/** Las partes de la dirección. Se vuelve a pintar cuando cambia. */
export function useRuta(): string[] {
  const hash = useSyncExternalStore(suscribir, () => window.location.hash, () => '');
  return partirRuta(hash);
}
