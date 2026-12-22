/**
 * Las mesas en las que juego sin ser el máster, apuntadas en este aparato para cuando no
 * haya red.
 *
 * Con la campaña viajan las reglas de la casa, los manuales activos y el contenido propio: sin
 * ella, la ficha se calcula con otras reglas y salen otros números. No van con las campañas
 * propias a propósito —la sincronización intentaría subirlas y el servidor las rechazaría,
 * porque son de otro—: esto es sólo una copia de lectura, que se cambia por la buena en cuanto
 * se puede preguntar.
 */

import type { Campana } from '../almacen/almacen';

const clave = (usuario: string) => `anima-manager:mesas:${usuario}`;

export function mesasGuardadas(usuario: string): Campana[] {
  try {
    const lista: unknown = JSON.parse(localStorage.getItem(clave(usuario)) ?? '[]');
    return Array.isArray(lista) ? lista.filter((c) => typeof c?.id === 'string') : [];
  } catch {
    return [];
  }
}

export function guardarMesas(usuario: string, mesas: Campana[]): void {
  try {
    if (mesas.length > 0) localStorage.setItem(clave(usuario), JSON.stringify(mesas));
    else localStorage.removeItem(clave(usuario));
  } catch {
    // Sin sitio, o en una ventana privada: se volverán a pedir. No es para molestar a nadie.
  }
}
