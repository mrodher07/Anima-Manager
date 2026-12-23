import { useEffect, useMemo, useRef, useState } from 'react';
import type { Enemigo } from '../../almacen/almacen';
import {
  SITUACIONES,
  TIPOS_DANO,
  resolverAsalto,
  type HabilidadesArma,
  type ResultadoAsalto,
  type TipoDano,
} from '../../motor/combate';
import { sumarTirada, tirarD100, type Suerte, type Tirada } from '../../motor/dados';
import type { FichaCalculada, Personaje } from '../../motor/personaje';
import type { Reglamento } from '../../motor/reglamento';
import { numero } from '../texto';

/*
 * Un ataque de principio a fin, sin pintar nada: quién a quién, con qué, desde dónde y en qué
 * acaba. Lo usan la mesa del máster y el combate de un personaje, que en cada estilo se dibuja
 * de una manera.
 */

/** Alguien que puede atacar y defenderse, venga de una ficha, del bestiario o de la cabeza. */
export interface Contendiente {
  id: string;
  nombre: string;
  /** Bajo qué título sale en la lista: «En el combate», «Bestiario». */
  grupo?: string;
  /** De qué lado está: de entrada se ataca a alguien del otro. */
  bando: 'personaje' | 'enemigo';
  retratoId?: string | null;
  /** Vacío, si lo que ataca con ellos no está en este aparato: lo lleva otro. */
  ataques: { nombre: string; habilidad: number; dano: number; tipos: string[] }[];
  /** Vacío, lo mismo. */
  defensas: { nombre: string; habilidad: number; tipo: 'Parada' | 'Esquiva' }[];
  TA: Record<TipoDano, number>;
  pv: number;
  pvMax: number;
  RF?: number;
  suerte?: Suerte;
  /** Deja sus PV en ese número. Sin ella, se dice cuánto pierde y lo apunta quien lo lleve. */
  ponerPV?: (pv: number) => void;
}

const conDefensas = (armas: HabilidadesArma[], esquiva: number): Contendiente['defensas'] => {
  const paradas = armas
    .filter((a) => a.utilizable)
    .map((a) => ({ nombre: `Parada con ${a.arma}`, habilidad: a.parada, tipo: 'Parada' as const }));
  const lista = [
    ...paradas,
    { nombre: 'Esquiva', habilidad: armas[0]?.esquiva ?? esquiva, tipo: 'Esquiva' as const },
  ];
  // Primero la mejor, que es la que pone la hoja.
  return lista.sort((a, b) => b.habilidad - a.habilidad);
};

/** Un personaje, con los números de su ficha. */
export function contendienteDeFicha(personaje: Personaje, ficha: FichaCalculada): Contendiente {
  const c = ficha.combate;
  const utiles = c.armas.filter((a) => a.utilizable);
  return {
    id: `personaje:${personaje.id}`,
    bando: 'personaje',
    nombre: personaje.nombre || 'Sin nombre',
    retratoId: personaje.retratoId,
    ataques: utiles.map((a) => ({ nombre: a.arma, habilidad: a.ataque, dano: a.dano, tipos: a.criticos })),
    defensas: utiles.length > 0
      ? conDefensas(utiles, c.HEsquiva.valor)
      : [
          { nombre: 'Parada', habilidad: c.HParada.valor, tipo: 'Parada' },
          { nombre: 'Esquiva', habilidad: c.HEsquiva.valor, tipo: 'Esquiva' },
        ],
    TA: c.proteccion.TA,
    pv: personaje.estado.pvActuales ?? ficha.puntosVida.valor,
    pvMax: ficha.puntosVida.valor,
    RF: ficha.resistencias.RF.valor,
    suerte: { pifia: ficha.efectos.pifia },
  };
}

/** Un enemigo del bestiario. En un combate, `pv` y `nombre` son los de ese bandido y no del tipo. */
export function contendienteDeEnemigo(
  enemigo: Enemigo,
  suyo: { id?: string; nombre?: string; pv?: number } = {},
): Contendiente {
  return {
    id: suyo.id ?? `enemigo:${enemigo.id}`,
    bando: 'enemigo',
    nombre: suyo.nombre ?? (enemigo.nombre || 'Sin nombre'),
    retratoId: enemigo.imagenId,
    ataques: [{ nombre: 'Su ataque', habilidad: enemigo.ataque, dano: enemigo.dano, tipos: [enemigo.tipoDano] }],
    defensas: [{ nombre: enemigo.tipoDefensa, habilidad: enemigo.defensa, tipo: enemigo.tipoDefensa }],
    TA: enemigo.TA,
    pv: suyo.pv ?? enemigo.pvActuales ?? enemigo.puntosVida,
    pvMax: enemigo.puntosVida,
  };
}

const todasLasTA = (TA: number) =>
  Object.fromEntries(TIPOS_DANO.map((t) => [t, TA])) as Record<TipoDano, number>;

/**
 * Alguien que está en el combate pero cuyos números no están en este aparato. En el de un
 * jugador son todos menos él: el bestiario no sale de la pantalla del máster.
 */
export const contendienteSinNumeros = (
  quien: Pick<Contendiente, 'id' | 'nombre' | 'bando' | 'grupo' | 'retratoId'>,
): Contendiente => ({
  ...quien,
  ataques: [],
  defensas: [],
  TA: todasLasTA(0),
  // Sin saber sus PV no se puede decir si un golpe es crítico.
  pv: Number.POSITIVE_INFINITY,
  pvMax: Number.POSITIVE_INFINITY,
});

export const A_MANO = 'a-mano';

/** Los números de alguien, puestos a mano. Lo que falte es que no se sabe. */
export interface NumerosAMano {
  ataque?: number;
  dano?: number;
  tipo?: string;
  defensa?: number;
  TA?: number;
  pv?: number;
}

const DE_ENTRADA: Required<NumerosAMano> = { ataque: 60, dano: 40, tipo: 'FIL', defensa: 60, TA: 2, pv: 100 };

const conNumeros = (
  quien: Contendiente,
  n: NumerosAMano,
  cambiar: (cambios: NumerosAMano) => void,
): Contendiente => ({
  ...quien,
  ataques: n.ataque !== undefined
    ? [{ nombre: 'Su ataque', habilidad: n.ataque, dano: n.dano ?? 0, tipos: [n.tipo ?? 'FIL'] }]
    : quien.ataques,
  defensas: n.defensa !== undefined
    ? [{ nombre: 'Su defensa', habilidad: n.defensa, tipo: 'Parada' }]
    : quien.defensas,
  TA: n.TA !== undefined ? todasLasTA(n.TA) : quien.TA,
  ...(n.pv !== undefined
    ? { pv: n.pv, pvMax: n.pv, ponerPV: (pv: number) => cambiar({ pv }) }
    : {}),
});

/** Los dos totales, enfrentados, y en qué acaba. */
export interface AsaltoEntero {
  clase: 'entero';
  r: ResultadoAsalto;
  atacante: Contendiente;
  defensor: Contendiente;
  dano: number;
  tipo: string;
  habilidades: [number, number];
  /** Los PV de antes, para poder deshacerlo. */
  antes: number;
  puesto: boolean;
  /** Si ha contado como una de las defensas del asalto. */
  contada: boolean;
}

/**
 * Sólo lo mío: el total que he sacado. Falta el del otro, que está en la mesa del máster; en
 * cuanto lo diga se termina con `completar`.
 */
export interface MedioAsalto {
  clase: 'medio';
  lado: 'ataque' | 'defensa';
  yo: Contendiente;
  rival: Contendiente;
  /** Con qué lo he hecho: el arma, o cómo me he defendido. */
  con: string;
  habilidad: number;
  dano: number;
  tipo: string;
  tirada: Tirada;
  total: number;
  cuenta: string;
  contada: boolean;
  /** Lo que ya había dicho el otro antes de tirar, para no volver a preguntarlo. */
  suyo: { total?: number; TA?: number; dano?: number; tipo?: string };
}

export type Hecho = AsaltoEntero | MedioAsalto;

/** De dónde sale un total: «95 + 10 + 45», o que lo ha cantado quien lo tiró. */
export function cuentaDe(habilidad: number, total: number, t: Tirada): string {
  if (t.dados.length === 0) return 'total cantado';
  const resto = total - habilidad - t.total;
  return sumarTirada(`${numero(habilidad)}${resto !== 0 ? ` ${resto > 0 ? '+' : '−'} ${Math.abs(resto)}` : ''}`, t);
}

const sinDado = (total: number): Tirada =>
  ({ total, dados: [], abierta: false, pifia: false, nivelPifia: 0 });

export type ModoAsalto = 'atacar' | 'defender';

export function useAsalto({
  quienes,
  yo,
  reglamento,
  modificadorPropio,
  onAnotar,
  leToca,
  preferido,
  asalto,
  modoDeEntrada = 'atacar',
}: {
  quienes: Contendiente[];
  /** El personaje del que es la pantalla. Con él, uno de los dos lados es siempre ése. */
  yo?: Contendiente;
  reglamento: Reglamento;
  /**
   * Lo que suma lo que tenga puesto en la bandeja. Se llama justo al tirar, porque gastar
   * Cansancio es parte de la tirada.
   */
  modificadorPropio?: () => { suma: number; cuenta: string };
  onAnotar: (titulo: string, detalle: string, critico: boolean) => void;
  /** El que actúa ahora mismo en el combate: sale puesto como atacante. */
  leToca?: string;
  /** Con quién se está si no se dice otra cosa: el enemigo más cercano. */
  preferido?: string;
  /** El asalto del combate. Con él se van contando mis defensas, que a partir de la segunda penalizan. */
  asalto?: number;
  /** Cómo empieza cada turno: atacando en el mío, defendiéndose en el de un enemigo. */
  modoDeEntrada?: ModoAsalto;
}) {
  const [modo, setModo] = useState<ModoAsalto>(modoDeEntrada);
  const [elegidos, setElegidos] = useState<{ atacante?: string; defensor?: string }>({});
  const [arma, setArma] = useState(0);
  const [tipoElegido, setTipoElegido] = useState('');
  const [guardia, setGuardia] = useState(0);
  const [situacion, setSituacion] = useState('frente');
  const [vez, setVez] = useState(1);
  const [cantado, setCantado] = useState<{ ataque?: number; defensa?: number }>({});
  const [sueltos, setSueltos] = useState({ ataque: 0, defensa: 0 });
  const [contraataque, setContraataque] = useState(0);
  const [hecho, setHecho] = useState<Hecho | null>(null);
  /** Cuándo se tiró lo último, para no quitarlo de la vista antes de que se lea. */
  const desde = useRef(0);
  // En la pantalla de un personaje no se supone nada del otro: lo que no se sabe, se pregunta.
  const [mano, setMano] = useState<Record<string, NumerosAMano>>(yo ? {} : { [A_MANO]: DE_ENTRADA });

  // Al pasar el turno, quien ataca es quien actúa ahora, no a quien se eligió para el anterior.
  useEffect(() => {
    setElegidos((e) => ({ ...e, atacante: undefined }));
    setArma(0);
    setContraataque(0);
    if (!yo) {
      setVez(1);
      return;
    }
    setModo(modoDeEntrada);
    // En mi turno, listo para atacar. En el de los demás, lo que acaba de salir se queda a la
    // vista: el máster puede pasar el turno antes de que dé tiempo a leerlo.
    if (leToca === yo.id || Date.now() - desde.current > 10_000) setHecho(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leToca, modoDeEntrada]);

  // Las defensas se cuentan por asalto. Sin combate nadie dice cuándo empieza el siguiente.
  useEffect(() => { if (yo) setVez(1); }, [asalto]); // eslint-disable-line react-hooks/exhaustive-deps

  const cambiarMano = (id: string, cambios: NumerosAMano) =>
    setMano((m) => ({ ...m, [id]: { ...m[id], ...cambios } }));

  const lista = useMemo(() => {
    const aMano = contendienteSinNumeros({ id: A_MANO, bando: 'enemigo', nombre: 'El otro' });
    return [...quienes, aMano].map((q) =>
      mano[q.id] ? conNumeros(q, mano[q.id], (cambios) => cambiarMano(q.id, cambios)) : q);
  }, [quienes, mano]);
  const aMano = lista[lista.length - 1];

  const buscar = (id: string | undefined, enfrente?: Contendiente) => {
    if (id === A_MANO) return aMano;
    const otros = lista.filter((q) => q.id !== enfrente?.id && q.id !== A_MANO);
    return otros.find((q) => q.id === id) ??
      otros.find((q) => q.id === preferido) ??
      otros.find((q) => q.bando !== enfrente?.bando) ?? otros[0] ?? aMano;
  };

  const enemigoQueActua = quienes.find((q) => q.id === leToca)?.bando === 'enemigo' ? leToca : undefined;
  const atacante = yo && modo === 'atacar'
    ? yo
    : buscar(elegidos.atacante ?? (yo ? enemigoQueActua : leToca), modo === 'defender' ? yo : undefined);
  const defensor = yo && modo === 'defender' ? yo : buscar(elegidos.defensor, atacante);
  /** El de enfrente, cuando la pantalla es de alguien. */
  const rival = yo && atacante === yo ? defensor : atacante;
  const ataque = atacante.ataques[arma] ?? atacante.ataques[0];
  const defensa = defensor.defensas[guardia] ?? defensor.defensas[0];
  const tipo = ataque?.tipos.includes(tipoElegido) ? tipoElegido : (ataque?.tipos[0] ?? 'CON');
  const como = SITUACIONES.find((s) => s.clave === situacion) ?? SITUACIONES[0];
  const penalizacion = (n: number) => reglamento.aplicar('defensaAdicional', { numero: n });

  const elegir = (lado: 'atacante' | 'defensor', id: string) => {
    setElegidos((e) => ({ ...e, [lado]: id }));
    setHecho(null);
    if (lado === 'atacante') setArma(0);
    else setGuardia(0);
  };

  const elegirRival = (id: string) => {
    if (id === yo?.id) return;
    elegir(modo === 'atacar' ? 'defensor' : 'atacante', id);
  };

  const cambiarModo = (m: ModoAsalto) => {
    if (m === modo) return;
    setModo(m);
    setArma(0);
    setGuardia(0);
    setCantado({});
    setContraataque(0);
    setHecho(null);
    // El de enfrente sigue siendo el mismo, cambie quien cambie de lado.
    setElegidos({ atacante: rival.id, defensor: rival.id });
  };

  /** Con esto se puede tirar. Lo que falte del otro se pone después, cuando lo diga. */
  const puede = yo
    ? modo === 'atacar' ? Boolean(ataque) : Boolean(defensa)
    : Boolean(ataque && defensa);
  const suyos = mano[rival.id] ?? {};
  /**
   * Si la otra mitad no está en este aparato: ni sus números ni lo que haya dicho de viva voz,
   * que son el total que ha sacado y su armadura, o el daño que hace.
   */
  const faltaElOtro = Boolean(yo) && (modo === 'atacar'
    ? !defensa && (cantado.defensa === undefined || suyos.TA === undefined)
    : !ataque && (cantado.ataque === undefined || suyos.dano === undefined));

  const contarDefensa = () => {
    // Sin asalto no hay cuándo volver a empezar la cuenta: que la lleve quien juega.
    if (!yo || defensor !== yo || !asalto) return false;
    setVez((v) => Math.min(5, v + 1));
    return true;
  };

  const anotarEntero = (
    r: ResultadoAsalto,
    quien: { atacante: Contendiente; defensor: Contendiente; con: string; guardia: string },
    /** Desde dónde le llega y qué defensa es, si no se ha dicho ya. */
    apostilla = '',
  ) => {
    const nombres = [quien.atacante.nombre, quien.defensor.nombre];
    const titulo = nombres.some((n) => r.descripcion.startsWith(n))
      ? r.descripcion
      : `${nombres[0]} contra ${nombres[1]}: ${r.descripcion}`;
    onAnotar(
      titulo,
      `Ataque ${numero(r.totalAtaque)} (${nombres[0]}, ${quien.con}) · ` +
        `Defensa ${numero(r.totalDefensa)} (${nombres[1]}, ${quien.guardia.toLowerCase()}${apostilla}) · ` +
        `Resultado ${numero(r.resultado)} − absorción ${r.absorcion} = ${numero(r.margen)}`,
      r.critico || r.tiradaAtaque.pifia || r.tiradaDefensa.pifia,
    );
  };

  const desdeDonde = como.clave === 'frente' ? '' : `, ${como.nombre.toLowerCase()}`;

  const terminar = (e: Omit<AsaltoEntero, 'clase' | 'antes' | 'puesto'>) => {
    const { r, defensor: d } = e;
    const quita = r.danoInfligido > 0;
    if (quita) d.ponerPV?.(Math.max(0, d.pv - r.danoInfligido));
    desde.current = Date.now();
    setHecho({ ...e, clase: 'entero', antes: d.pv, puesto: quita && Boolean(d.ponerPV) });
    setCantado({});
    setContraataque(0);
  };

  /** Sólo lo mío, para que el máster lo compare con lo suyo. */
  const tirarLoMio = () => {
    if (!yo) return;
    const mio = modificadorPropio?.() ?? { suma: 0, cuenta: '' };
    const ataco = modo === 'atacar';
    const base = ataco ? ataque : defensa;
    if (!base) return;
    const extra = mio.suma + (ataco ? contraataque : como.defensa + penalizacion(vez));
    const dicho = ataco ? cantado.ataque : cantado.defensa;
    const tirada = dicho !== undefined
      ? sinDado(dicho - base.habilidad)
      : tirarD100({ habilidad: base.habilidad, suerte: yo.suerte, reglamento });
    const total = dicho ?? base.habilidad + extra + tirada.total;
    const cuenta = cuentaDe(base.habilidad, total, tirada);
    desde.current = Date.now();
    setHecho({
      clase: 'medio', lado: ataco ? 'ataque' : 'defensa', yo, rival,
      con: base.nombre, habilidad: base.habilidad,
      dano: ataco ? ataque.dano : 0, tipo: ataco ? tipo : 'FIL',
      tirada, total, cuenta,
      contada: contarDefensa(),
      suyo: { total: ataco ? cantado.defensa : cantado.ataque, TA: suyos.TA, dano: suyos.dano, tipo: suyos.tipo },
    });
    setCantado({});
    setContraataque(0);
    onAnotar(
      ataco
        ? `Ataque contra ${rival.nombre}: ${total}`
        : `${base.nombre} contra ${rival.nombre}: ${total}`,
      `${cuenta}${ataco ? `, con ${base.nombre}, ${ataque.dano} de daño` : ''}${desdeDonde}` +
        `${!ataco && vez > 1 ? `, ${vez}.ª defensa` : ''}`,
      tirada.pifia,
    );
  };

  const resolver = () => {
    if (faltaElOtro) { tirarLoMio(); return; }
    // Con el total cantado basta: sus números no hacen falta.
    const ataca = ataque ?? { nombre: 'su ataque', habilidad: cantado.ataque ?? 0, dano: suyos.dano ?? 0, tipos: ['FIL'] };
    const guarda = defensa ?? { nombre: 'Su defensa', habilidad: cantado.defensa ?? 0, tipo: 'Parada' as const };
    if (!puede) return;
    const mio = modificadorPropio?.() ?? { suma: 0, cuenta: '' };
    const deAtaque = (yo && atacante === yo ? mio.suma : sueltos.ataque) + contraataque;
    const deDefensa = (yo && defensor === yo ? mio.suma : sueltos.defensa) + como.defensa;
    const conTipo = (ataque ? tipo : (suyos.tipo ?? 'FIL')) as TipoDano;
    const r = resolverAsalto(
      {
        nombre: atacante.nombre,
        habilidadAtaque: ataca.habilidad,
        dano: ataca.dano,
        tipoDano: conTipo,
        modificador: deAtaque,
        suerte: atacante.suerte,
        totalCantado: cantado.ataque,
      },
      {
        nombre: defensor.nombre,
        habilidadDefensa: guarda.habilidad,
        tipoDefensa: guarda.tipo,
        TA: defensor.TA,
        pvActuales: defensor.pv,
        pvMaximos: defensor.pvMax,
        modificador: deDefensa,
        suerte: defensor.suerte,
        numeroDefensa: vez,
        RF: defensor.RF,
        totalCantado: cantado.defensa,
      },
      reglamento,
    );
    terminar({
      r, atacante, defensor, dano: ataca.dano, tipo: conTipo,
      habilidades: [ataca.habilidad, guarda.habilidad],
      contada: contarDefensa(),
    });
    anotarEntero(
      r,
      { atacante, defensor, con: ataca.nombre, guardia: guarda.nombre },
      `${desdeDonde}${vez > 1 ? `, ${vez}.ª defensa` : ''}`,
    );
  };

  /** Con el total del otro en la mano, lo que faltaba: cuánto daño hace. */
  const completar = (suyo: { total: number; TA?: number; dano?: number; tipo?: string }) => {
    if (hecho?.clase !== 'medio') return;
    const m = hecho;
    const ataco = m.lado === 'ataque';
    const suTipo = (suyo.tipo ?? 'FIL') as TipoDano;
    // Los míos, por si ha cambiado algo entre medias.
    const mio = yo?.id === m.yo.id ? yo : m.yo;
    const otro: Contendiente = { ...m.rival, TA: todasLasTA(suyo.TA ?? 0) };
    const [quienAtaca, quienDefiende] = ataco ? [mio, otro] : [otro, mio];
    const crudo = resolverAsalto(
      {
        nombre: quienAtaca.nombre,
        habilidadAtaque: ataco ? m.habilidad : suyo.total,
        dano: ataco ? m.dano : suyo.dano ?? 0,
        tipoDano: ataco ? (m.tipo as TipoDano) : suTipo,
        totalCantado: ataco ? m.total : suyo.total,
      },
      {
        nombre: quienDefiende.nombre,
        habilidadDefensa: ataco ? suyo.total : m.habilidad,
        tipoDefensa: 'Parada',
        TA: quienDefiende.TA,
        pvActuales: quienDefiende.pv,
        pvMaximos: quienDefiende.pvMax,
        RF: quienDefiende.RF,
        totalCantado: ataco ? suyo.total : m.total,
      },
      reglamento,
    );
    // El dado que tiré sigue siendo mío: que se vea la cuenta y no «total cantado».
    const r = ataco ? { ...crudo, tiradaAtaque: m.tirada } : { ...crudo, tiradaDefensa: m.tirada };
    terminar({
      r, atacante: quienAtaca, defensor: quienDefiende,
      dano: ataco ? m.dano : suyo.dano ?? 0, tipo: ataco ? m.tipo : suTipo,
      habilidades: ataco ? [m.habilidad, suyo.total] : [suyo.total, m.habilidad],
      contada: m.contada,
    });
    anotarEntero(r, {
      atacante: quienAtaca, defensor: quienDefiende,
      con: ataco ? m.con : 'su ataque', guardia: ataco ? 'su defensa' : m.con,
    });
  };

  const contraatacar = () => {
    if (hecho?.clase !== 'entero') return;
    // El que se defendía ataca, y el que atacaba se defiende.
    if (yo) setModo((m) => (m === 'atacar' ? 'defender' : 'atacar'));
    setElegidos({ atacante: hecho.defensor.id, defensor: hecho.atacante.id });
    setArma(0);
    setGuardia(0);
    setSituacion('frente');
    setContraataque(hecho.r.bonoContraataque);
    setHecho(null);
  };

  const deshacer = () => {
    if (hecho?.clase !== 'entero') return;
    // Sobre el de ahora, no sobre el de entonces: puede haber cambiado algo más.
    const { id } = hecho.defensor;
    const actual = yo?.id === id ? yo : lista.find((q) => q.id === id);
    actual?.ponerPV?.(hecho.antes);
    if (hecho.contada) setVez((v) => Math.max(1, v - 1));
    if (yo) setHecho(null);
    else setHecho({ ...hecho, puesto: false });
  };

  return {
    modo, cambiarModo,
    /** A quién se puede elegir, con los números que se les hayan puesto. El último es «Otro». */
    lista,
    atacante, defensor, rival, elegir, elegirRival,
    arma, setArma, ataque,
    guardia, setGuardia, defensa,
    tipo, setTipo: setTipoElegido,
    situacion, setSituacion, como,
    vez, setVez, penalizacion,
    cantado, setCantado,
    sueltos, setSueltos,
    contraataque, setContraataque,
    /** Los números puestos a mano del de enfrente. */
    suyos, mano, cambiarMano,
    puede, faltaElOtro,
    resolver, completar, contraatacar, deshacer,
    hecho, cerrar: () => setHecho(null),
  };
}

export type Asalto = ReturnType<typeof useAsalto>;
