import { useCallback, useEffect, useMemo, useState } from 'react';
import { Catalogo, PERSONALIZADOS_VACIOS, paquetePersonalizado } from '../datos/paquetes';
import type { Colecciones, NombreColeccion } from '../datos/tipos';
import { almacen, type Campana, type Tirada } from '../almacen/almacen';
import { guardadoDiferido } from '../almacen/guardadoDiferido';
import { cargarDatosCalculo, personajeVacio, type DatosCalculo, type Personaje } from '../motor/personaje';
import { REGLAMENTO_OFICIAL, Reglamento } from '../motor/reglamento';

export function nuevoId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Carga diferida de una colección del catálogo. */
export function useColeccion<K extends NombreColeccion>(
  catalogo: Catalogo,
  coleccion: K,
): Colecciones[K][] {
  const [datos, setDatos] = useState<Colecciones[K][]>([]);
  useEffect(() => {
    let vigente = true;
    catalogo.obtener(coleccion).then((d) => { if (vigente) setDatos(d); });
    return () => { vigente = false; };
  }, [catalogo, coleccion]);
  return datos;
}

/** Los datos que necesita el cálculo de una ficha concreta. */
export function useDatosCalculo(catalogo: Catalogo, personaje: Personaje | null): DatosCalculo | null {
  const [datos, setDatos] = useState<DatosCalculo | null>(null);
  const clave = personaje
    ? `${personaje.raza}|${personaje.categorias.map((c) => `${c.categoria}:${c.nivel}`).join(',')}`
    : '';
  useEffect(() => {
    if (!personaje) { setDatos(null); return; }
    let vigente = true;
    cargarDatosCalculo(personaje, catalogo).then((d) => { if (vigente) setDatos(d); });
    return () => { vigente = false; };
    // Sólo hace falta recargar si cambian la raza o la categoría.
  }, [catalogo, clave]); // eslint-disable-line react-hooks/exhaustive-deps
  return datos;
}

/*
 * La campaña activa, recordada.
 *
 * No se guardaba en ningún sitio: cada vez que recargabas la página salías de la campaña y
 * había que volver a entrar. Y como de la campaña cuelgan las reglas caseras, los manuales
 * activos y el nivel inicial, lo que perdías no era una pantalla sino la mesa entera.
 *
 * Va a los dos sitios a propósito: en `localStorage` para que funcione sin cuenta y esté
 * puesta antes del primer pintado, y en las preferencias de la nube para que al abrir el
 * móvil estés donde estabas en el ordenador.
 */
const CLAVE_CAMPANA = 'anima-manager:campana';

export function campanaGuardada(): string | null {
  try {
    return localStorage.getItem(CLAVE_CAMPANA) || null;
  } catch {
    // Navegar en privado puede bloquear localStorage; no es motivo para fallar.
    return null;
  }
}

export function guardarCampanaActiva(id: string | null): void {
  try {
    if (id) localStorage.setItem(CLAVE_CAMPANA, id);
    else localStorage.removeItem(CLAVE_CAMPANA);
  } catch {
    // Sin guardar, la campaña sigue activa en esta sesión.
  }
}

/**
 * Las fichas de una cuenta.
 *
 * El almacén local es del **navegador**, no de la cuenta: si en el mismo ordenador entran
 * dos personas, las fichas de las dos acaban en la misma base de datos y las dos las veían.
 * Aquí se separan.
 *
 * Una ficha es tuya si la tienes puesta a tu nombre o si **no tiene dueño todavía**: las
 * que se crean sin haber entrado nacen huérfanas y pasan a ser tuyas en la primera
 * sincronización, así que esconderlas mientras tanto sería perder trabajo hecho.
 *
 * Sin sesión iniciada no se filtra nada. La aplicación funciona sin cuenta —eso es una
 * propiedad del programa, no un descuido— y sin sesión no hay forma de saber de quién es
 * cada ficha; esconderlas dejaría a alguien sin sus propias fichas por estar desconectado.
 */
export function fichasDe(personajes: Personaje[], usuarioId: string | null): Personaje[] {
  if (!usuarioId) return personajes;
  return personajes.filter((p) => p.propietario === usuarioId || p.propietario == null);
}

/**
 * Los personajes de este aparato. Se pintan al momento y se guardan con un poco de retardo,
 * para no escribir en el disco en cada pulsación.
 */
export function usePersonajes() {
  const [personajes, setPersonajes] = useState<Personaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [cola] = useState(() => guardadoDiferido<Personaje>((p) => almacen.guardarPersonaje(p)));

  const recargar = useCallback(async () => {
    const guardados = await almacen.listarPersonajes();
    // Lo que se esté escribiendo ahora mismo manda sobre lo que haya en el disco.
    setPersonajes(guardados.map((p) => cola.pendiente(p.id) ?? p));
    setCargando(false);
  }, [cola]);

  useEffect(() => { void recargar(); }, [recargar]);

  // Al cerrar la página, o al salir de ella en el móvil, no se espera a que pase el retardo.
  useEffect(() => {
    const vaciar = () => void cola.vaciar();
    const alOcultar = () => { if (document.visibilityState === 'hidden') vaciar(); };
    window.addEventListener('pagehide', vaciar);
    document.addEventListener('visibilitychange', alOcultar);
    return () => {
      window.removeEventListener('pagehide', vaciar);
      document.removeEventListener('visibilitychange', alOcultar);
      vaciar();
    };
  }, [cola]);

  const guardar = useCallback((nuevo: Personaje) => {
    const p = { ...nuevo, actualizadoEn: new Date().toISOString() };
    setPersonajes((antes) => {
      const i = antes.findIndex((x) => x.id === p.id);
      return i >= 0 ? antes.map((x) => (x.id === p.id ? p : x)) : [...antes, p];
    });
    cola.guardar(p);
  }, [cola]);

  /**
   * Ficha nueva. Si hay campaña activa nace dentro de ella y **con el nivel que la mesa ha
   * dicho**, que es lo que hace que ese ajuste sirva para algo: si no, el máster acuerda
   * empezar a nivel 3 y cada jugador tiene que acordarse de cambiarlo a mano.
   */
  const crear = useCallback((
    campanaId: string | null = null,
    nivelInicial = 1,
    propietario: string | null = null,
  ): Personaje => {
    const p = personajeVacio(nuevoId());
    p.nombre = 'Personaje sin nombre';
    p.campanaId = campanaId;
    // Con sesión iniciada la ficha nace ya a tu nombre. Si nace huérfana, hasta la primera
    // sincronización la vería cualquiera que entrase en este mismo navegador.
    p.propietario = propietario;
    // Nivel 0 es legítimo en Anima, así que se respeta el 0; sólo se descartan los negativos.
    p.categorias = [{ categoria: '', nivel: Math.max(0, nivelInicial) }];
    void almacen.guardarPersonaje(p);
    setPersonajes((antes) => [...antes, p]);
    return p;
  }, []);

  const borrar = useCallback(async (id: string) => {
    cola.olvidar(id);
    await almacen.borrarPersonaje(id);
    setPersonajes((antes) => antes.filter((p) => p.id !== id));
  }, [cola]);

  return { personajes, cargando, guardar, crear, borrar, recargar };
}

/**
 * El registro de tiradas de una campaña.
 *
 * Se guarda de verdad, no en memoria: antes bastaba recargar la página para perder media
 * sesión de tiradas. Y como se guarda con el resto, se sincroniza con el resto — en una
 * mesa con cuentas, el máster ve lo que han sacado sus jugadores sin que se lo canten.
 */
export function useTiradas(campanaId: string | null) {
  const [tiradas, setTiradas] = useState<Tirada[]>([]);

  const recargar = useCallback(async () => {
    setTiradas(await almacen.listarTiradas(campanaId));
  }, [campanaId]);
  useEffect(() => { void recargar(); }, [recargar]);

  const anotar = useCallback(
    async (t: Omit<Tirada, 'id' | 'actualizadoEn' | 'campanaId'>) => {
      const tirada: Tirada = {
        ...t,
        id: nuevoId(),
        campanaId,
        actualizadoEn: new Date().toISOString(),
      };
      // Se pinta antes de guardar: una tirada tiene que aparecer en cuanto se pulsa, y
      // esperar a IndexedDB para enseñarla se nota en la mesa.
      setTiradas((antes) => [tirada, ...antes]);
      await almacen.guardarTirada(tirada);
      await recargar();
    },
    [campanaId, recargar],
  );

  const vaciar = useCallback(async () => {
    await almacen.vaciarTiradas(campanaId);
    await recargar();
  }, [campanaId, recargar]);

  return { tiradas, anotar, vaciar, recargar };
}

export function useCampanas() {
  const [campanas, setCampanas] = useState<Campana[]>([]);

  const recargar = useCallback(async () => setCampanas(await almacen.listarCampanas()), []);
  useEffect(() => { void recargar(); }, [recargar]);

  // Primero en pantalla y después en el disco: escribiendo el nombre de la campaña, esperar a
  // que se guardara cada letra mandaba el cursor al final de la casilla.
  const guardar = useCallback(async (c: Campana) => {
    setCampanas((antes) => antes.map((x) => (x.id === c.id ? c : x)));
    await almacen.guardarCampana(c);
  }, []);

  /**
   * Crea una campaña con lo que traiga el formulario. Recibe la campaña entera menos lo
   * que pone la propia aplicación —id, dueño y fecha— en vez de sólo el nombre: las
   * decisiones de una sesión cero se toman juntas, y con un `nombre` suelto había que
   * guardar primero y editar después.
   */
  const crear = useCallback(async (datos: Omit<Campana, 'id' | 'propietario' | 'actualizadoEn'>) => {
    const c: Campana = {
      id: nuevoId(),
      propietario: null,
      actualizadoEn: new Date().toISOString(),
      personalizados: PERSONALIZADOS_VACIOS,
      ...datos,
    };
    await almacen.guardarCampana(c);
    await recargar();
    return c;
  }, [recargar]);

  const borrar = useCallback(async (id: string) => {
    await almacen.borrarCampana(id);
    await recargar();
  }, [recargar]);

  return { campanas, guardar, crear, borrar, recargar };
}

/** Con qué catálogo y qué reglas se calcula una ficha: los de su campaña. */
export interface Contexto {
  catalogo: Catalogo;
  reglamento: Reglamento;
}
export type ContextoDeCalculo = (campanaId: string | null) => Contexto;

const PAQUETES_DE_SIEMPRE = ['core-exxet'];

/**
 * El catálogo y las reglas de cada campaña.
 *
 * Se hacen cuando se piden y se conservan mientras no cambien: escribir en la descripción de
 * una campaña no tiene por qué volver a cargar las 640 fichas de conjuros. Lo que cuenta es lo
 * que hay dentro, porque los registros se releen del almacén y llegan siempre como objetos
 * nuevos.
 */
export function useContextoDeCalculo(campanas: Campana[]): ContextoDeCalculo {
  const [hechos] = useState(() => new Map<string, Catalogo | Reglamento>());
  return useMemo(() => {
    const vigentes = new Set<string>();
    const uno = <T extends Catalogo | Reglamento>(clave: string, hacer: () => T): (() => T) => {
      vigentes.add(clave);
      return () => {
        if (!hechos.has(clave)) hechos.set(clave, hacer());
        return hechos.get(clave) as T;
      };
    };
    const deSiempre = uno('catalogo', () => new Catalogo(PAQUETES_DE_SIEMPRE));
    const por = new Map(campanas.map((c) => {
      const propio = c.personalizados ?? PERSONALIZADOS_VACIOS;
      const catalogo = uno(
        `catalogo:${c.paquetes.join(',')}|${JSON.stringify(propio)}`,
        () => new Catalogo(c.paquetes, [paquetePersonalizado(propio)]),
      );
      const reglamento = uno(`reglas:${JSON.stringify(c.ajustes)}`, () => new Reglamento(c.ajustes));
      return [c.id, { catalogo, reglamento }];
    }));
    for (const clave of hechos.keys()) if (!vigentes.has(clave)) hechos.delete(clave);
    return (id) => {
      const suyo = id === null ? undefined : por.get(id);
      return suyo
        ? { catalogo: suyo.catalogo(), reglamento: suyo.reglamento() }
        : { catalogo: deSiempre(), reglamento: REGLAMENTO_OFICIAL };
    };
  }, [campanas, hechos]);
}
