import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { almacen, enemigoVacio, type Combate, type Enemigo, type Tirada } from '../almacen/almacen';
import { alCambiar } from '../almacen/cambios';
import { cliente } from '../nube/supabase';
import { combateDeCampana, fichasDeCampana, tiradasDeCampana } from '../nube/sincronizacion';
import { calcular, cargarDatosCalculo, type FichaCalculada, type Personaje } from '../motor/personaje';
import { nuevoId, type ContextoDeCalculo } from './estado';

/*
 * Lo que las pantallas necesitan saber del combate que se está jugando: cuál es, qué han
 * tirado los jugadores y qué fichas hay en la mesa. Aquí no se pinta nada.
 */

/** Lo que se quiere saber de una ficha sin abrirla. */
export interface ResumenDeFicha {
  turno: number;
  pv: number;
  pvMax: number;
  /** Y la ficha entera, ya calculada, para quien tenga que pelear con ella. */
  ficha: FichaCalculada;
}

/**
 * La vida y el turno de partida de cada ficha.
 *
 * El turno es el del arma que lleve equipada, y si no lleva ninguna, el de las manos vacías.
 * No es un detalle: un mandoble resta 70 al turno, y empezar el combate con el número
 * equivocado descoloca el orden entero.
 *
 * Hace falta un `DatosCalculo` por ficha —cada una tiene su raza y su categoría—, así que se
 * cargan todos a la vez. Mientras llegan no hay entrada en el mapa: se enseña como
 * desconocido, en vez de como un cero que nadie sabría distinguir de un turno malísimo.
 */
export function useResumenes(
  personajes: Personaje[],
  contexto: ContextoDeCalculo,
): Map<string, ResumenDeFicha> {
  const [resumenes, setResumenes] = useState(new Map<string, ResumenDeFicha>());
  // La lista se rehace en cada repintado; lo que importa es qué fichas hay y de cuándo son.
  const clave = personajes.map((p) => `${p.id}:${p.actualizadoEn}`).join('|');

  useEffect(() => {
    let vigente = true;
    void (async () => {
      const pares = await Promise.all(
        personajes.map(async (p): Promise<[string, ResumenDeFicha] | null> => {
          try {
            const { catalogo, reglamento } = contexto(p.campanaId);
            const ficha = calcular(p, await cargarDatosCalculo(p, catalogo), reglamento);
            const pvMax = ficha.puntosVida.valor;
            return [
              p.id,
              {
                turno: ficha.combate.armas[0]?.turno ?? ficha.combate.turnoSinArma,
                pv: p.estado.pvActuales ?? pvMax,
                pvMax,
                ficha,
              },
            ];
          } catch {
            // Una ficha estropeada no deja a las demás sin sus números.
            return null;
          }
        }),
      );
      if (vigente) setResumenes(new Map(pares.filter((x) => x !== null)));
    })();
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, contexto]);

  return resumenes;
}

/** El bestiario de una campaña. */
export function useEnemigos(campanaId: string | null) {
  const [enemigos, setEnemigos] = useState<Enemigo[]>([]);

  const recargar = useCallback(async () => {
    setEnemigos(await almacen.listarEnemigos(campanaId));
  }, [campanaId]);

  useEffect(() => { void recargar(); }, [recargar]);

  const guardar = useCallback(async (e: Enemigo) => {
    setEnemigos((antes) => antes.map((x) => (x.id === e.id ? e : x)));
    await almacen.guardarEnemigo(e);
  }, []);

  const crear = useCallback(async (datos: Partial<Enemigo> = {}) => {
    const e = { ...enemigoVacio(nuevoId(), campanaId), ...datos };
    await almacen.guardarEnemigo(e);
    await recargar();
    return e;
  }, [campanaId, recargar]);

  const borrar = useCallback(async (id: string) => {
    await almacen.borrarEnemigo(id);
    await recargar();
  }, [recargar]);

  return { enemigos, guardar, crear, borrar, recargar };
}

/** Los PV que le quedan a uno de los enemigos de un combate. Sin tocarle todavía, los suyos. */
export const pvDe = (enemigo: Enemigo, participanteId: string): number =>
  enemigo.pvEnCombate?.[participanteId] ?? enemigo.puntosVida;

/** El enemigo con los PV de uno de los suyos cambiados. */
export const conPV = (enemigo: Enemigo, participanteId: string, pv: number): Enemigo => ({
  ...enemigo,
  pvEnCombate: { ...enemigo.pvEnCombate, [participanteId]: pv },
});

/** Y olvidando los de quienes ya no están en ningún combate. */
export function sinPV(enemigo: Enemigo, participantes: string[]): Enemigo {
  const quedan = Object.entries(enemigo.pvEnCombate ?? {}).filter(([id]) => !participantes.includes(id));
  return { ...enemigo, pvEnCombate: Object.fromEntries(quedan) };
}

/** Los combates de una campaña. */
export function useCombates(campanaId: string | null) {
  const [combates, setCombates] = useState<Combate[]>([]);
  /*
   * Lo último que hay, sin esperar al repintado. Recoger las iniciativas de los jugadores,
   * mover sus fichas y poner los retratos al día pueden caer en el mismo instante; si cada uno
   * partiera del combate que se pintó, el último en escribir borraría lo de los otros dos.
   */
  const alDia = useRef<Combate[]>([]);

  const poner = useCallback((lista: Combate[]) => {
    alDia.current = lista;
    setCombates(lista);
  }, []);

  const recargar = useCallback(async () => {
    poner(await almacen.listarCombates(campanaId));
  }, [campanaId, poner]);

  useEffect(() => { void recargar(); }, [recargar]);

  const crear = useCallback(async (c: Combate) => {
    poner([c, ...alDia.current]);
    await almacen.guardarCombate(c);
  }, [poner]);

  /** Cambia un combate partiendo de como esté ahora mismo. Devolver el mismo es no tocarlo. */
  const cambiar = useCallback((id: string, cambio: (c: Combate) => Combate) => {
    const antes = alDia.current.find((c) => c.id === id);
    const despues = antes && cambio(antes);
    if (!despues || despues === antes) return;
    poner(alDia.current.map((c) => (c.id === id ? despues : c)));
    void almacen.guardarCombate(despues);
  }, [poner]);

  const borrar = useCallback(async (id: string) => {
    poner(alDia.current.filter((c) => c.id !== id));
    await almacen.borrarCombate(id);
  }, [poner]);

  return { combates, crear, cambiar, borrar };
}

/*
 * Cada cuánto se pregunta si hay combate y por dónde va.
 *
 * Cuatro segundos mientras se pelea: es lo que tarda alguien en decir «te toca» en voz alta
 * desde el otro lado de la mesa, y llegar más tarde que eso convierte la pantalla en un
 * estorbo. Veinte cuando no hay nada, que es sólo para enterarse de que ha empezado uno.
 *
 * Con la pestaña de fondo no se pregunta nada: nadie está mirando, y son peticiones a un
 * plan gratuito.
 */
const CADA_EN_COMBATE = 4000;
const CADA_EN_CALMA = 20000;

/**
 * El combate que hay montado en esta campaña, mire quien mire.
 *
 * El máster lo tiene en su propio aparato, porque es suyo. Un jugador no: el suyo vive en
 * la nube y lo lee de ahí, que para eso las políticas dejan leer a la mesa entera.
 *
 * Cuenta también el que está **montándose**, no sólo el que ya ha empezado: la iniciativa
 * se tira justo antes de empezar, así que si sólo valiera el que está en curso el jugador
 * no podría tirar la suya desde su pantalla, que es para lo que sirve todo esto. Si
 * hubiera dos, manda el que se está jugando.
 */
export function useCombateActivo(campanaId: string | null): Combate | null {
  const [combate, setCombate] = useState<Combate | null>(null);

  useEffect(() => {
    if (!campanaId) { setCombate(null); return; }
    let vigente = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;

    const mirar = async () => {
      if (!vigente) return;
      let encontrado: Combate | null = null;

      // Lo propio primero: si el que mira es el máster, el combate es suyo y está aquí.
      const locales = await almacen.listarCombates(campanaId);
      encontrado =
        locales.find((c) => c.estado === 'enCurso') ??
        locales.find((c) => c.estado === 'preparando') ??
        null;

      // Y si no, el de la mesa. Un fallo de red no borra lo que ya se estaba enseñando:
      // en mitad de un combate, quedarse en blanco por un corte de wifi es peor que
      // enseñar el último orden conocido.
      let sinRed = false;
      if (!encontrado) {
        const supa = cliente();
        if (supa) {
          const { combate: remoto, error } = await combateDeCampana(supa, campanaId);
          if (remoto) encontrado = remoto;
          sinRed = Boolean(error);
        }
      }

      if (!vigente) return;
      /*
       * Sólo se conserva el último combate conocido si **no se ha podido preguntar**.
       * Antes se conservaba siempre que no llegara ninguno, y «no hay combate» se confundía
       * con «no hay red»: el máster lo daba por terminado y a los jugadores se les quedaba
       * en pantalla para siempre, con su orden de iniciativa y todo.
       */
      setCombate((antes) => (encontrado ? encontrado : sinRed && antes?.estado !== 'terminado' ? antes : null));
      reloj = setTimeout(
        () => void mirar(),
        encontrado ? CADA_EN_COMBATE : CADA_EN_CALMA,
      );
    };

    const alVolver = () => {
      if (document.visibilityState !== 'visible') { clearTimeout(reloj); return; }
      clearTimeout(reloj);
      void mirar();
    };
    document.addEventListener('visibilitychange', alVolver);
    // Lo que cambia en este aparato se ve en el momento, sin esperar a la siguiente vuelta.
    const dejar = alCambiar((c) => { if (c.tienda === 'combates') alVolver(); });
    void mirar();

    return () => {
      vigente = false;
      clearTimeout(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      dejar();
    };
  }, [campanaId]);

  return combate;
}

/**
 * El registro de la mesa entera, lo último primero: lo de este aparato y lo que hayan tirado
 * los demás desde el suyo.
 *
 * Es también por donde llega lo que hace un jugador durante el combate —su iniciativa y a dónde
 * ha movido su ficha—, porque en el registro cada uno puede escribir lo suyo y en el combate del
 * máster no.
 */
export function useRegistroDeLaMesa(campanaId: string | null): {
  tiradas: Tirada[];
  /** Cuántas son de este aparato, que son las que se pueden borrar desde aquí. */
  propias: number;
} {
  const [registro, setRegistro] = useState<{ tiradas: Tirada[]; propias: number }>({ tiradas: [], propias: 0 });

  useEffect(() => {
    let vigente = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let locales: Tirada[] = [];
    let ajenas: Tirada[] = [];
    // Lo que ha estado aquí y ya no: lo que se borra tarda un poco en borrarse también en la
    // nube, y mientras tanto no tiene que volver a salir.
    const deAqui = new Set<string>();

    const juntar = () => {
      if (!vigente) return;
      const estan = new Set(locales.map((t) => t.id));
      setRegistro({
        tiradas: [...locales, ...ajenas.filter((t) => !estan.has(t.id) && !deAqui.has(t.id))]
          .sort((a, b) => b.actualizadoEn.localeCompare(a.actualizadoEn)),
        propias: locales.length,
      });
    };

    // Lo de aquí sale en el momento, sin esperar a la red.
    const leer = async () => {
      locales = await almacen.listarTiradas(campanaId);
      for (const t of locales) deAqui.add(t.id);
      juntar();
    };

    const preguntar = async () => {
      clearTimeout(reloj);
      const supa = campanaId ? cliente() : null;
      if (!supa || !campanaId) return;
      if (document.visibilityState === 'visible') {
        const { tiradas, error } = await tiradasDeCampana(supa, campanaId);
        // Un corte de red no borra lo que ya se sabía.
        if (!error) { ajenas = tiradas; juntar(); }
      }
      clearTimeout(reloj);
      if (vigente) reloj = setTimeout(() => void preguntar(), CADA_EN_COMBATE);
    };

    const alVolver = () => { if (document.visibilityState === 'visible') void preguntar(); };
    document.addEventListener('visibilitychange', alVolver);
    const dejar = alCambiar((c) => { if (c.tienda === 'tiradas') void leer(); });
    void leer().then(preguntar);
    return () => {
      vigente = false;
      clearTimeout(reloj);
      document.removeEventListener('visibilitychange', alVolver);
      dejar();
    };
  }, [campanaId]);

  return registro;
}

/**
 * Las fichas que hay en esta mesa: las de este aparato más las de los jugadores.
 *
 * Sin esto, el máster sólo podía meter en un combate las fichas que tuviera él guardadas,
 * que en una mesa de verdad son las suyas y poco más. Las de los jugadores viven en la
 * nube y las políticas le dejan leerlas —pero no escribirlas, que la ficha de un jugador
 * es del jugador—, así que se consultan y se enseñan sin guardarlas en local.
 *
 * Si una ficha está en los dos sitios manda la local: es la que se está editando aquí.
 */
export function useFichasDeLaMesa(
  campanaId: string | null,
  locales: Personaje[],
  /** Cada cuánto se vuelven a pedir. Durante un combate, a menudo. */
  cada = CADA_EN_COMBATE,
): Personaje[] {
  const [ajenas, setAjenas] = useState<Personaje[]>([]);

  /*
   * Se relee cada poco mientras esta pantalla está abierta, no sólo al entrar.
   *
   * Sólo al entrar, el máster no veía la ficha que un jugador acababa de hacer hasta que
   * salía y volvía, y —peor— la vida que se le ve a cada uno en el combate se quedaba con
   * lo que tuviera al abrir la pantalla: el jugador se bajaba los PV y aquí no cambiaba
   * nada. Con la pestaña de fondo no se pregunta.
   */
  useEffect(() => {
    if (!campanaId) { setAjenas([]); return; }
    const supa = cliente();
    if (!supa) { setAjenas([]); return; }
    let vigente = true;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    const mirar = async () => {
      if (!vigente) return;
      if (document.visibilityState === 'visible') {
        const { personajes, error } = await fichasDeCampana(supa, campanaId);
        // Un fallo de red no vacía la lista: se sigue con lo último que se supo.
        if (vigente && !error) setAjenas(personajes);
      }
      if (vigente) reloj = setTimeout(() => void mirar(), cada);
    };
    void mirar();
    return () => { vigente = false; clearTimeout(reloj); };
  }, [campanaId, cada]);

  return useMemo(() => {
    const mios = new Set(locales.map((p) => p.id));
    return [...locales, ...ajenas.filter((p) => !mios.has(p.id))];
  }, [locales, ajenas]);
}
