import type { NombreIcono } from './Icono';

/**
 * Temas visuales.
 *
 * Cada tema es un bloque de variables CSS en `estilos/temas.css`, bajo `[data-tema='<id>']`.
 * Aquí sólo vive el catálogo: qué temas hay, cómo se llaman y en qué orden se ofrecen. Añadir
 * uno es escribir su bloque de variables y una entrada en esta lista.
 */

export interface Tema {
  id: string;
  nombre: string;
  descripcion: string;
  icono: NombreIcono;
  /** Le dice al navegador si los controles nativos van en claro u oscuro. */
  esquema: 'dark' | 'light';
}

export const TEMAS: readonly Tema[] = [
  {
    id: 'oscuro',
    nombre: 'Oscuro',
    descripcion: 'Tinta azul y hueso, como el icono.',
    icono: 'luna',
    esquema: 'dark',
  },
  {
    id: 'claro',
    nombre: 'Claro',
    descripcion: 'Papel gris, para jugar a plena luz sin que deslumbre.',
    icono: 'sol',
    esquema: 'light',
  },
  {
    id: 'steampunk',
    nombre: 'Steampunk',
    descripcion: 'Chapa esmaltada en verde de máquina y letras de latón.',
    icono: 'engranaje',
    esquema: 'dark',
  },
  {
    id: 'medieval',
    nombre: 'Medieval',
    descripcion: 'Pergamino, tinta y rúbricas en rojo minio.',
    icono: 'pluma',
    esquema: 'light',
  },
];

export const TEMA_POR_DEFECTO = 'oscuro';

const CLAVE = 'anima-manager:tema';

export function temaGuardado(): string {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado && TEMAS.some((t) => t.id === guardado)) return guardado;
  } catch {
    // Navegar en privado puede bloquear localStorage; no es motivo para fallar.
  }
  return TEMA_POR_DEFECTO;
}

export function guardarTema(id: string): void {
  try {
    localStorage.setItem(CLAVE, id);
  } catch {
    // Si no se puede guardar, el tema sigue aplicándose en esta sesión.
  }
}

export function temaDe(id: string): Tema {
  return TEMAS.find((t) => t.id === id) ?? TEMAS[0];
}

/** Aplica el tema al documento, y a la barra del navegador en el móvil. */
export function aplicarTema(id: string): void {
  const tema = temaDe(id);
  const raiz = document.documentElement;
  raiz.dataset.tema = tema.id;
  raiz.style.colorScheme = tema.esquema;
  const fondo = getComputedStyle(raiz).getPropertyValue('--fondo').trim();
  if (fondo) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo);
}
