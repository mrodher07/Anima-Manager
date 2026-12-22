/**
 * El motor de sincronización: llevar y traer entre IndexedDB y Supabase.
 *
 * **IndexedDB sigue siendo con lo que trabaja la aplicación.** Nada de esto está en el
 * camino de guardar una ficha: se guarda en local, la pantalla responde al instante, y la
 * nube se entera cuando puede. Si no hay conexión, o no hay cuenta, o el servidor está
 * caído, la aplicación funciona igual. Eso es lo que significa «local-first», y es la razón
 * de que la sincronización viva aquí, aparte, y no dentro del almacén.
 *
 * Lo que decide **qué gana** está en `fusion.ts`, que son funciones puras y se pueden
 * probar. Este archivo es el que habla con la red: lee, aplica el plan y cuenta lo que ha
 * hecho.
 */

import type { SupabaseClient } from '@supabase/supabase-js';
import { almacen, type Campana, type Enemigo, type Tienda, type Tirada } from '../almacen/almacen';
import { migrarPersonaje, type Personaje } from '../motor/personaje';
import { migrarCombate, type Combate } from '../motor/combatePorTurnos';
import { planificar, lapidasPendientes, type FilaRemota, type Sincronizable } from './fusion';
import { sincronizarImagenes } from './imagenesNube';
import { esDeRed } from './supabase';

/** Cada tienda local se corresponde con una tabla que se llama igual. */
const TABLAS: Record<Tienda, string> = {
  personajes: 'personajes',
  campanas: 'campanas',
  enemigos: 'enemigos',
  tiradas: 'tiradas',
  combates: 'combates',
};

export interface ResultadoTienda {
  tienda: Tienda | 'imagenes';
  subidos: number;
  bajados: number;
  borradosAqui: number;
  lapidasEnviadas: number;
  error?: string;
}

export interface Resultado {
  ok: boolean;
  cuando: string;
  tiendas: ResultadoTienda[];
  /** El primer error que impidió terminar, si lo hubo. */
  error?: string;
  /** Si ha sido porque no hay conexión. No es un fallo de nada: se vuelve a probar y ya está. */
  sinRed?: boolean;
}

/** Nombres para enseñar; `imagenes` no es una tienda de IndexedDB pero cuenta igual. */
export const NOMBRE_COLECCION: Record<string, string> = {
  campanas: 'Campañas',
  personajes: 'Fichas',
  enemigos: 'Bestiario',
  tiradas: 'Tiradas',
  combates: 'Combates',
  imagenes: 'Imágenes',
};

/** Las columnas que se sacan del jsonb. El resto del registro vive dentro de `datos`. */
interface FilaEscribible {
  id: string;
  propietario: string;
  datos: unknown;
  actualizado_en: string;
  borrado: boolean;
  campana_id?: string | null;
}

/**
 * Las campañas van primero **por orden, no por gusto**: `personajes.campana_id` y
 * `enemigos.campana_id` apuntan a `campanas.id`. Si se subiera una ficha antes que su
 * campaña, la base de datos rechazaría la fila entera por clave ajena.
 */
const ORDEN: Tienda[] = ['campanas', 'personajes', 'enemigos', 'tiradas', 'combates'];

/**
 * Sincroniza las tres colecciones.
 *
 * Nunca lanza: una sincronización que falla no puede tumbar la aplicación, porque todo lo
 * importante ya está guardado en local. Los problemas se devuelven en el resultado para que
 * la pantalla pueda enseñarlos con calma.
 */
export async function sincronizar(supa: SupabaseClient, usuario: string): Promise<Resultado> {
  const tiendas: ResultadoTienda[] = [];
  let error: string | undefined;

  // Qué campañas existen ya en el servidor, para no mandar una `campana_id` que la base de
  // datos no pueda resolver. Se calcula después de subir las campañas, así que se hace
  // dentro del bucle, en cuanto le toca a `campanas`.
  let campanasConocidas = new Set<string>();

  for (const tienda of ORDEN) {
    try {
      const resultado = await sincronizarTienda(supa, usuario, tienda, campanasConocidas);
      tiendas.push(resultado);
      if (tienda === 'campanas') campanasConocidas = await idsDeCampanas(supa);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      tiendas.push({
        tienda,
        subidos: 0,
        bajados: 0,
        borradosAqui: 0,
        lapidasEnviadas: 0,
        error: mensaje,
      });
      error ??= mensaje;
      // Sin conexión, las demás van a fallar igual: no hace falta comprobarlo una por una.
      if (esDeRed(mensaje)) return { ok: false, cuando: new Date().toISOString(), tiendas, error, sinRed: true };
    }
  }

  // Las imágenes al final, y por su cuenta: son las únicas que además del registro tienen
  // un archivo, y las únicas que pueden tardar de verdad. Que un mapa de 300 kB falle no
  // puede impedir que las fichas —lo que importa— ya estén subidas.
  try {
    const r = await sincronizarImagenes(supa, usuario);
    tiendas.push({
      tienda: 'imagenes',
      subidos: r.subidas,
      bajados: r.bajadas,
      borradosAqui: r.borradasAqui,
      lapidasEnviadas: r.lapidasEnviadas,
      error: r.fallos.length ? r.fallos.join('; ') : undefined,
    });
    if (r.fallos.length) error ??= r.fallos[0];
  } catch (e) {
    const m = mensajeDe(e);
    tiendas.push({
      tienda: 'imagenes',
      subidos: 0,
      bajados: 0,
      borradosAqui: 0,
      lapidasEnviadas: 0,
      error: m,
    });
    error ??= m;
  }

  return { ok: !error, cuando: new Date().toISOString(), tiendas, error, sinRed: error !== undefined && esDeRed(error) };
}

function mensajeDe(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

async function idsDeCampanas(supa: SupabaseClient): Promise<Set<string>> {
  const { data, error } = await supa.from('campanas').select('id');
  if (error) return new Set();
  return new Set((data ?? []).map((f) => String((f as { id: unknown }).id)));
}

async function sincronizarTienda(
  supa: SupabaseClient,
  usuario: string,
  tienda: Tienda,
  campanasConocidas: Set<string>,
): Promise<ResultadoTienda> {
  const tabla = TABLAS[tienda];

  // Sólo lo mío. Lo de los demás —las fichas de mis jugadores si soy máster— se consulta
  // aparte y no se guarda aquí: ver `fichasDeCampana`.
  const columnas =
    tienda === 'campanas'
      ? 'id, datos, actualizado_en, borrado'
      : 'id, datos, actualizado_en, borrado, campana_id';
  const { data, error } = await supa.from(tabla).select(columnas).eq('propietario', usuario);
  if (error) throw new Error(`No se pudo leer ${tabla}: ${error.message}`);

  const campanaRemotaDe = new Map<string, string | null>();
  const remotos: FilaRemota[] = (data ?? []).map((f) => {
    // Doble conversión: la lista de columnas se decide en tiempo de ejecución y los tipos
    // de supabase-js sólo saben deducir la forma de la fila con una cadena literal.
    const fila = f as unknown as {
      id: unknown;
      datos: unknown;
      actualizado_en: unknown;
      borrado: unknown;
      campana_id?: unknown;
    };
    const id = String(fila.id);
    if (tienda !== 'campanas') {
      campanaRemotaDe.set(id, fila.campana_id == null ? null : String(fila.campana_id));
    }
    return {
      id,
      datos: fila.datos,
      actualizado_en: String(fila.actualizado_en),
      borrado: Boolean(fila.borrado),
    };
  });

  const locales = await leerLocales(tienda);
  const lapidas = await almacen.listarLapidas(tienda);
  const borradosLocales = lapidas.map((l) => ({ id: l.registroId, actualizadoEn: l.actualizadoEn }));

  const plan = planificar(locales, remotos, borradosLocales);

  // ── Subir ────────────────────────────────────────────────────────────────
  if (plan.subir.length) {
    const filas = plan.subir.map((registro) => aFila(tienda, registro, usuario, campanasConocidas));
    const { error: fallo } = await supa.from(tabla).upsert(filas, { onConflict: 'id' });
    if (fallo) throw new Error(`No se pudo escribir en ${tabla}: ${fallo.message}`);

    // Una ficha creada antes de tener cuenta no tiene dueño. Al subirla pasa a ser mía, y
    // eso hay que apuntarlo también aquí — con su fecha original, para no provocar otra
    // subida en la siguiente vuelta.
    for (const registro of plan.subir) {
      if ('propietario' in registro && (registro as { propietario: unknown }).propietario !== usuario) {
        await almacen.guardarCrudo(tienda, { ...registro, propietario: usuario });
      }
    }
  }

  // ── Bajar ────────────────────────────────────────────────────────────────
  let bajados = 0;
  for (const fila of plan.bajar) {
    const registro = normalizar(tienda, fila);
    if (!registro) continue; // fila corrupta: se ignora antes que romper el almacén local
    await almacen.guardarCrudo(tienda, registro);
    bajados++;
  }

  // ── Borrar aquí lo que se borró en otro sitio ────────────────────────────
  for (const id of plan.borrarLocal) await almacen.borrarCrudo(tienda, id);

  // ── Arreglar la columna de campaña que se quedó a medias ─────────────────
  //
  // Al subir una ficha cuya campaña todavía no existía en el servidor, `campana_id` se dejó
  // a null para que la clave ajena no rechazara la fila. Si no se corrigiera nunca, el
  // máster no vería esa ficha —la busca por esa columna— y el fallo sería mudo: la ficha
  // está subida, con su campaña dentro del jsonb, pero invisible para la mesa. Como el
  // registro local ya no cambia, no vuelve a entrar en `subir` por su cuenta; hay que
  // buscarlo a propósito.
  let corregidos = 0;
  if (tienda !== 'campanas') {
    const aCorregir = locales.filter((l) => {
      if (plan.subir.includes(l)) return false; // ya se está subiendo entero
      const deseada = (l as { campanaId?: string | null }).campanaId ?? null;
      const resoluble = deseada && campanasConocidas.has(deseada) ? deseada : null;
      return campanaRemotaDe.has(l.id) && campanaRemotaDe.get(l.id) !== resoluble;
    });
    if (aCorregir.length) {
      const filas = aCorregir.map((l) => aFila(tienda, l, usuario, campanasConocidas));
      const { error: fallo } = await supa.from(tabla).upsert(filas, { onConflict: 'id' });
      if (fallo) throw new Error(`No se pudo asignar la campaña en ${tabla}: ${fallo.message}`);
      corregidos = aCorregir.length;
    }
  }

  // ── Contar nuestros borrados al servidor ─────────────────────────────────
  const pendientes = lapidasPendientes(borradosLocales, remotos);
  if (pendientes.length) {
    const filas: FilaEscribible[] = pendientes.map((p) => ({
      id: p.id,
      propietario: usuario,
      // La lápida no lleva los datos: borrar no es archivar. Se guarda el id y la fecha,
      // que es lo único que hace falta para que el resto de dispositivos se enteren.
      datos: {},
      actualizado_en: p.actualizadoEn,
      borrado: true,
      ...(tienda === 'campanas' ? {} : { campana_id: null }),
    }));
    const { error: fallo } = await supa.from(tabla).upsert(filas, { onConflict: 'id' });
    if (fallo) throw new Error(`No se pudieron comunicar los borrados de ${tabla}: ${fallo.message}`);
    for (const p of pendientes) await almacen.olvidarLapida(tienda, p.id);
  }

  return {
    tienda,
    subidos: plan.subir.length + corregidos,
    bajados,
    borradosAqui: plan.borrarLocal.length,
    lapidasEnviadas: pendientes.length,
  };
}

async function leerLocales(tienda: Tienda): Promise<Sincronizable[]> {
  if (tienda === 'personajes') return almacen.listarPersonajes();
  if (tienda === 'campanas') return almacen.listarCampanas();
  if (tienda === 'tiradas') return almacen.listarTiradas(null);
  if (tienda === 'combates') return almacen.listarCombates(null);
  return almacen.listarEnemigos(null);
}

/**
 * Sube **sólo** unos registros recién guardados, sin hacer una sincronización entera.
 *
 * Es lo que hace que una partida vaya en vivo. La sincronización completa lee todas las
 * filas de cada tabla para conciliar los dos lados, y está bien cada pocos minutos; para
 * cada clic de «Siguiente» o cada tirada de iniciativa es demasiado, y esperar a la
 * siguiente dejaba al resto de la mesa hasta tres minutos por detrás. Esto es una petición
 * por tabla con lo que ha cambiado y nada más.
 *
 * Lleva la misma fecha que el registro local, así que la sincronización siguiente lo verá
 * igual en los dos lados y no hará nada con él.
 *
 * Devuelve `false` si no ha podido —sin red, o una campaña que todavía no está arriba—:
 * quien llama pide entonces una sincronización completa, que sabe resolver esos casos.
 */
export async function subirRegistros(
  supa: SupabaseClient,
  usuario: string,
  tienda: Tienda,
  registros: Sincronizable[],
): Promise<boolean> {
  if (!registros.length) return true;
  // Se da por hecho que la campaña ya existe arriba; si no, la base de datos lo rechaza
  // por la clave foránea y se cae a la sincronización completa, que la sube antes.
  const campanas = new Set(
    registros.map((r) => (r as { campanaId?: string | null }).campanaId).filter(Boolean) as string[],
  );
  const filas = registros.map((r) => aFila(tienda, r, usuario, campanas));
  const { error } = await supa.from(TABLAS[tienda]).upsert(filas, { onConflict: 'id' });
  return !error;
}

function aFila(
  tienda: Tienda,
  registro: Sincronizable,
  usuario: string,
  campanasConocidas: Set<string>,
): FilaEscribible {
  const fila: FilaEscribible = {
    id: registro.id,
    propietario: usuario,
    datos: { ...registro, propietario: usuario },
    actualizado_en: registro.actualizadoEn,
    borrado: false,
  };
  if (tienda !== 'campanas') {
    // La columna es sólo para poder filtrar. La verdad está dentro de `datos`, así que si
    // la campaña todavía no existe en el servidor se deja a null en vez de fallar: cuando
    // la campaña suba, la siguiente sincronización la rellenará.
    const campanaId = (registro as { campanaId?: string | null }).campanaId ?? null;
    fila.campana_id = campanaId && campanasConocidas.has(campanaId) ? campanaId : null;
  }
  return fila;
}

/**
 * Convierte lo que baja del servidor en un registro que el almacén local pueda guardar.
 *
 * Devuelve `null` si la fila no tiene forma de registro. Es defensivo a propósito: `datos`
 * es un jsonb y podría venir de una versión más nueva de la aplicación, de una restauración
 * a medias o de alguien tocando la tabla a mano.
 */
function normalizar(tienda: Tienda, fila: FilaRemota): { id: string } | null {
  const datos = fila.datos;
  if (typeof datos !== 'object' || datos === null) return null;
  const registro = { ...(datos as Record<string, unknown>) };
  registro.id = fila.id;
  registro.actualizadoEn = fila.actualizado_en;
  if (tienda === 'personajes') return migrarPersonaje(registro as unknown as Personaje);
  return registro as unknown as { id: string };
}

/**
 * Las fichas de quienes juegan en una campaña, para el máster.
 *
 * **No se guardan en local a propósito.** El máster puede leerlas pero no escribirlas —así
 * están puestas las políticas, porque la ficha de un jugador es del jugador—, y si entraran
 * en IndexedDB acabarían mezcladas con las suyas y la siguiente sincronización intentaría
 * subirlas y se llevaría un rechazo. Se consultan cuando hacen falta y se enseñan, y ya.
 */
export async function fichasDeCampana(
  supa: SupabaseClient,
  campanaId: string,
): Promise<{ personajes: Personaje[]; error?: string }> {
  const { data, error } = await supa
    .from('personajes')
    .select('id, datos, actualizado_en, borrado')
    .eq('campana_id', campanaId)
    .eq('borrado', false);
  if (error) return { personajes: [], error: error.message };

  const personajes: Personaje[] = [];
  for (const f of data ?? []) {
    const fila = f as { id: unknown; datos: unknown; actualizado_en: unknown };
    const registro = normalizar('personajes', {
      id: String(fila.id),
      datos: fila.datos,
      actualizado_en: String(fila.actualizado_en),
      borrado: false,
    });
    if (registro) personajes.push(registro as unknown as Personaje);
  }
  return { personajes: personajes.sort((a, b) => a.nombre.localeCompare(b.nombre)) };
}

/**
 * El combate que se esté jugando ahora mismo en una campaña.
 *
 * Lo monta el máster y lo lee la mesa entera: las políticas dejan leer a cualquiera que
 * juegue en la campaña, y escribir sólo a quien lo creó. Un jugador no reordena la
 * iniciativa de los demás.
 *
 * **Tampoco se guarda en local**, por lo mismo que las fichas ajenas: si entrara en
 * IndexedDB, la siguiente sincronización intentaría subirlo y el servidor lo rechazaría
 * porque no es suyo. Se consulta y se enseña.
 *
 * Devuelve el que está en curso y, si no hay, el que se está montando: la iniciativa se
 * tira antes de empezar, y un jugador tiene que poder tirar la suya desde su pantalla. Los
 * terminados son un registro para el máster, no algo que haga falta tener delante.
 */
export async function combateDeCampana(
  supa: SupabaseClient,
  campanaId: string,
): Promise<{ combate: Combate | null; error?: string }> {
  const { data, error } = await supa
    .from('combates')
    .select('id, datos, actualizado_en, borrado')
    .eq('campana_id', campanaId)
    .eq('borrado', false)
    .order('actualizado_en', { ascending: false })
    .limit(20);
  if (error) return { combate: null, error: error.message };

  let montandose: Combate | null = null;
  for (const f of data ?? []) {
    const fila = f as { id: unknown; datos: unknown; actualizado_en: unknown };
    const registro = normalizar('combates', {
      id: String(fila.id),
      datos: fila.datos,
      actualizado_en: String(fila.actualizado_en),
      borrado: false,
    });
    if (!registro) continue;
    const combate = migrarCombate(registro as unknown as Combate);
    if (combate.estado === 'enCurso') return { combate };
    if (combate.estado === 'preparando' && !montandose) montandose = combate;
  }
  return { combate: montandose };
}

/**
 * Las tiradas de la mesa, para que el máster vea las de sus jugadores.
 *
 * Las políticas dejan leer las de la campaña a quien juegue en ella; cada uno sólo escribe
 * las suyas. Se usa para recoger las iniciativas que los jugadores tiran desde su pantalla.
 *
 * No se guardan en local, como todo lo ajeno: se consultan y se enseñan.
 */
export async function tiradasDeCampana(
  supa: SupabaseClient,
  campanaId: string,
  limite = 60,
): Promise<{ tiradas: Tirada[]; error?: string }> {
  const { data, error } = await supa
    .from('tiradas')
    .select('id, datos, actualizado_en, borrado')
    .eq('campana_id', campanaId)
    .eq('borrado', false)
    .order('actualizado_en', { ascending: false })
    .limit(limite);
  if (error) return { tiradas: [], error: error.message };

  const tiradas: Tirada[] = [];
  for (const f of data ?? []) {
    const fila = f as { id: unknown; datos: unknown; actualizado_en: unknown };
    const registro = normalizar('tiradas', {
      id: String(fila.id),
      datos: fila.datos,
      actualizado_en: String(fila.actualizado_en),
      borrado: false,
    });
    if (registro) tiradas.push(registro as unknown as Tirada);
  }
  return { tiradas };
}

/** Resumen de una sincronización, para enseñarlo de una línea. */
export function resumir(resultado: Resultado): string {
  if (resultado.sinRed) return 'Sin conexión. Lo que hagas se queda en este aparato y se sube al volver.';
  if (resultado.error) return `Error al sincronizar: ${resultado.error}`;
  const subidos = suma(resultado.tiendas, (t) => t.subidos + t.lapidasEnviadas);
  const bajados = suma(resultado.tiendas, (t) => t.bajados);
  const borrados = suma(resultado.tiendas, (t) => t.borradosAqui);
  const partes: string[] = [];
  if (subidos) partes.push(subidos === 1 ? '1 enviado' : `${subidos} enviados`);
  if (bajados) partes.push(bajados === 1 ? '1 recibido' : `${bajados} recibidos`);
  if (borrados) partes.push(borrados === 1 ? '1 borrado aquí' : `${borrados} borrados aquí`);
  return partes.length ? partes.join(', ') : 'Ya estaba todo al día';
}

function suma(tiendas: ResultadoTienda[], fn: (t: ResultadoTienda) => number): number {
  return tiendas.reduce((total, t) => total + fn(t), 0);
}

// Tipos re-exportados por comodidad de quien use el módulo.
export type { Campana, Enemigo };
