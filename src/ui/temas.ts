import { createContext, useContext } from 'react';
import type { NombreIcono } from './Icono';

/**
 * Los aspectos de la aplicación.
 *
 * Un **tema** son sus colores y sus letras: un bloque de variables CSS en `estilos/temas.css`,
 * bajo `[data-tema='<id>']`. Un **estilo** es cómo se colocan la ficha y el combate: hay tres,
 * cada uno con su hoja (`campo.css`, `vinetas.css` y `vidriera.css`) bajo `[data-estilo]`.
 * «Campo de batalla» tiene cuatro temas; «Viñetas» y «Vidriera», uno cada uno.
 *
 * Aquí sólo vive el catálogo. Añadir otro tema a un estilo es escribir su bloque de variables y
 * una entrada en esta lista.
 */

export type Estilo = 'campo' | 'vinetas' | 'vidriera';

export interface Tema {
  id: string;
  nombre: string;
  descripcion: string;
  icono: NombreIcono;
  /** Le dice al navegador si los controles nativos van en claro u oscuro. */
  esquema: 'dark' | 'light';
  estilo: Estilo;
}

export const ESTILOS: readonly { id: Estilo; nombre: string; descripcion: string }[] = [
  {
    id: 'campo',
    nombre: 'Campo de batalla',
    descripcion: 'Tu retrato y el mapa llenan la pantalla, y los mandos van encima. Con cuatro ambientes.',
  },
  {
    id: 'vinetas',
    nombre: 'Viñetas',
    descripcion: 'Una página de manga: tu retrato, el del rival y el mapa se pasan a tinta.',
  },
  {
    id: 'vidriera',
    nombre: 'Vidriera',
    descripcion: 'Tus características y los turnos, en un rosetón de cristal. Los retratos, emplomados.',
  },
];

export const TEMAS: readonly Tema[] = [
  {
    id: 'oscuro',
    nombre: 'Oscuro',
    descripcion: 'De noche: verde de luna y brasas.',
    icono: 'luna',
    esquema: 'dark',
    estilo: 'campo',
  },
  {
    id: 'claro',
    nombre: 'Claro',
    descripcion: 'A mediodía, para jugar a plena luz sin que deslumbre.',
    icono: 'sol',
    esquema: 'light',
    estilo: 'campo',
  },
  {
    id: 'steampunk',
    nombre: 'Steampunk',
    descripcion: 'Chapa esmaltada en verde de máquina y letras de latón.',
    icono: 'engranaje',
    esquema: 'dark',
    estilo: 'campo',
  },
  {
    id: 'medieval',
    nombre: 'Medieval',
    descripcion: 'Pergamino, tinta y rúbricas en rojo minio.',
    icono: 'pluma',
    esquema: 'light',
    estilo: 'campo',
  },
  {
    id: 'vinetas',
    nombre: 'Viñetas',
    descripcion: 'Tinta y trama sobre papel. El rojo, sólo para la sangre.',
    icono: 'bocadillo',
    esquema: 'light',
    estilo: 'vinetas',
  },
  {
    id: 'vidriera',
    nombre: 'Vidriera',
    descripcion: 'Cristal de colores en un muro a oscuras, y losa clara para leer.',
    icono: 'roseton',
    esquema: 'light',
    estilo: 'vidriera',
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

/** Los temas de cada estilo, en su orden. */
export const temasDe = (estilo: Estilo): Tema[] => TEMAS.filter((t) => t.estilo === estilo);

/** Aplica el tema al documento, y a la barra del navegador en el móvil. */
export function aplicarTema(id: string): void {
  const tema = temaDe(id);
  const raiz = document.documentElement;
  raiz.dataset.tema = tema.id;
  raiz.dataset.estilo = tema.estilo;
  raiz.style.colorScheme = tema.esquema;
  const fondo = getComputedStyle(raiz).getPropertyValue('--fondo').trim();
  if (fondo) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fondo);
}

/** El estilo puesto. Lo miran la ficha y el combate, que en cada uno se dibujan de otra manera. */
export const EstiloActual = createContext<Estilo>('campo');
export const useEstilo = (): Estilo => useContext(EstiloActual);
