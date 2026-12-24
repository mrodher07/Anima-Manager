import { useCallback, useMemo, useRef, useState } from 'react';
import type { Combate, Tirada } from '../almacen/almacen';
import { asaltoDeIniciativa, recogerDelRegistro, type Participante } from '../motor/combatePorTurnos';
import {
  sumarTirada,
  dificultadAlcanzada,
  tirarCaracteristica,
  tirarD100,
  tirarIniciativa,
  type Tirada as Dados,
} from '../motor/dados';
import type { FichaCalculada, Personaje } from '../motor/personaje';
import type { Reglamento } from '../motor/reglamento';
import type { Lanzamiento } from './Dados';
import { useTiradas } from './estado';
import { numero } from './texto';

/** Lo último que ha pasado, para enseñarlo en grande en la bandeja. */
export interface Resultado {
  /** Cambia con cada tirada: es lo que hace que se vea que hay una nueva. */
  serie: number;
  que: string;
  total: string;
  /** De dónde sale: «90 + 96 (abierta)». */
  cuenta: string;
  /** Lo que significa: «Llega a Absurda (180)». */
  remate?: string;
  tono?: 'mal' | 'critico';
}

export type ClaveRecurso = 'pvActuales' | 'cansancioActual' | 'zeonActual' | 'kiActual';

export interface RecursoMesa {
  clave: ClaveRecurso;
  nombre: string;
  /** La clase que le da su color. */
  energia: 'vida' | 'cansancio' | 'zeon' | 'ki';
  actual: number;
  maximo: number;
}

/** Los recursos que gasta este personaje. Zeón y Ki sólo salen si los tiene. */
export function recursosDe(personaje: Personaje, ficha: FichaCalculada): RecursoMesa[] {
  const e = personaje.estado;
  const lista: RecursoMesa[] = [
    {
      clave: 'pvActuales', nombre: 'Vida', energia: 'vida',
      actual: e.pvActuales ?? ficha.puntosVida.valor, maximo: ficha.puntosVida.valor,
    },
    {
      clave: 'cansancioActual', nombre: 'Cansancio', energia: 'cansancio',
      actual: e.cansancioActual ?? ficha.cansancio.valor, maximo: ficha.cansancio.valor,
    },
  ];
  if (usaMagia(personaje)) {
    lista.push({
      clave: 'zeonActual', nombre: 'Zeón', energia: 'zeon',
      actual: e.zeonActual ?? ficha.zeon.valor, maximo: ficha.zeon.valor,
    });
  }
  if (usaKi(personaje, ficha)) {
    lista.push({
      clave: 'kiActual', nombre: 'Ki', energia: 'ki',
      actual: e.kiActual ?? ficha.ki.reserva, maximo: ficha.ki.reserva,
    });
  }
  return lista;
}

const conVentaja = (p: Personaje, ...nombres: string[]) => p.ventajas.some((v) => nombres.includes(v));
const conPD = (p: Personaje, ...claves: string[]) => claves.some((c) => (p.pdInvertidos[c] ?? 0) > 0);

/**
 * Si el personaje toca la magia. Todos tienen Zeón —sale del Poder—, así que el número no
 * vale para saberlo: se mira si ha gastado algo en ella o si sabe algún conjuro.
 */
export function usaMagia(p: Personaje): boolean {
  return (
    p.conjuros.length > 0 ||
    (p.metamagia ?? []).length > 0 ||
    conVentaja(p, 'Don', 'Don incompleto') ||
    conPD(p, 'Zeon', 'ACT', 'ProyeccionMagica', 'NivelMagia', 'MultiploRegeneracion') ||
    usaInvocacion(p)
  );
}

export function usaInvocacion(p: Personaje): boolean {
  return conPD(p, 'Convocar', 'Controlar', 'Atar', 'Desconvocar');
}

export function usaPsiquica(p: Personaje): boolean {
  return (
    p.poderesPsiquicos.length > 0 ||
    conVentaja(p, 'Acceso a 1 disciplina psiquica', 'Acceso libre a dis. psiquicas') ||
    conPD(p, 'CV', 'ProyeccionPsiquica')
  );
}

/** El Ki sirve de algo cuando se tiene algún Dominio, no por tener Puntos de Ki en la hoja. */
export function usaKi(p: Personaje, f: FichaCalculada): boolean {
  const k = p.ki;
  return (
    f.ki.reserva > 0 &&
    (k.habilidades.length > 0 ||
      k.tecnicas.length > 0 ||
      (k.propias ?? []).length > 0 ||
      (k.sellos ?? []).length > 0 ||
      k.limites.length > 0)
  );
}

/** El turno con el que se tira la iniciativa si nadie dice otra cosa: el del arma que lleva. */
export const turnoDe = (ficha: FichaCalculada): number =>
  ficha.combate.armas[0]?.turno ?? ficha.combate.turnoSinArma;

/** Todo lo que se hace jugando con un personaje: tirar, gastar y apuntar. */
export function useMesaPersonaje({
  personaje,
  ficha,
  reglamento,
  campanaId,
  combate: guardado,
  onCambiar,
}: {
  personaje: Personaje;
  ficha: FichaCalculada | null;
  reglamento: Reglamento;
  campanaId: string | null;
  combate: Combate | null;
  onCambiar: (p: Personaje) => void;
}) {
  const { tiradas, anotar: guardarTirada, vaciar } = useTiradas(campanaId);
  const [ultimo, setUltimo] = useState<Resultado | null>(null);
  const [modificador, setModificador] = useState(0);
  const [cansancio, setCansancio] = useState(0);
  const serie = useRef(0);

  const suerte = useMemo(() => ({ pifia: ficha?.efectos.pifia ?? 0 }), [ficha?.efectos.pifia]);
  const recursos = useMemo(() => (ficha ? recursosDe(personaje, ficha) : []), [personaje, ficha]);

  /*
   * El combate con lo que ya está en el registro: la iniciativa que se acaba de tirar y a dónde
   * se ha movido la ficha. Es lo mismo que hará la pantalla del máster cuando lo recoja, pero
   * sin esperarla: si no, se pulsa «Tirar mi iniciativa» y parece que no ha pasado nada.
   */
  const combate = useMemo(() => guardado && recogerDelRegistro(guardado, tiradas), [guardado, tiradas]);

  /** El sitio de este personaje en el combate que se esté jugando, si es que está. */
  const miSitio: Participante | undefined = combate?.participantes.find(
    (p) => p.tipo === 'personaje' && p.refId === personaje.id,
  );

  const mostrar = useCallback((r: Omit<Resultado, 'serie'>) => {
    serie.current += 1;
    setUltimo({ ...r, serie: serie.current });
  }, []);

  const anotar = useCallback(
    (texto: string, detalle: string, extra: Partial<Tirada> = {}) => {
      void guardarTirada({
        personajeId: personaje.id,
        autor: personaje.nombre || 'Sin nombre',
        texto,
        detalle,
        ...extra,
      });
    },
    [guardarTirada, personaje.id, personaje.nombre],
  );

  /*
   * El de ahora mismo, no el del último pintado: defenderse gasta el Cansancio declarado y
   * apunta los PV perdidos en el mismo gesto, y lo segundo no puede deshacer lo primero.
   */
  const alDia = useRef(personaje);
  alDia.current = personaje;

  const cambiarEstado = (cambios: Partial<Record<ClaveRecurso, number>>) => {
    const p = alDia.current;
    alDia.current = { ...p, estado: { ...p.estado, ...cambios } };
    onCambiar(alDia.current);
  };

  /** Suma o resta a un recurso, sin pasar de su máximo ni bajar de cero. */
  const ajustar = (clave: ClaveRecurso, cuanto: number) => {
    const r = ficha && recursosDe(alDia.current, ficha).find((x) => x.clave === clave);
    if (!r) return;
    cambiarEstado({ [clave]: Math.max(0, Math.min(r.maximo, r.actual + cuanto)) });
  };

  /** Devuelve todo a su máximo. */
  const descansar = () =>
    cambiarEstado(Object.fromEntries(recursos.map((r) => [r.clave, r.maximo])));

  /**
   * Lo que suma la situación a una tirada, y gasta el Cansancio que se haya declarado: el
   * manual pide decirlo antes de tirar, y vale para una sola acción.
   */
  const situacion = (conCansancio: boolean): { suma: number; cuenta: string } => {
    const partes: string[] = [];
    let suma = 0;
    if (modificador !== 0) {
      suma += modificador;
      partes.push(`${modificador > 0 ? '+' : '−'} ${Math.abs(modificador)}`);
    }
    if (conCansancio && cansancio > 0) {
      const bono = reglamento.aplicar('bonoCansancio', { puntos: cansancio });
      suma += bono;
      partes.push(`+ ${bono} (${cansancio} de Cansancio)`);
      ajustar('cansancioActual', -cansancio);
      setCansancio(0);
    }
    return { suma, cuenta: partes.length ? ` ${partes.join(' ')}` : '' };
  };

  const tirarMiIniciativa = (l: Lanzamiento) => {
    // Con el combate en marcha manda el turno con el que te apuntaron: el máster pudo
    // ajustarlo, y tirar sobre otro número dejaría dos verdades distintas.
    const base = miSitio?.turnoBase ?? l.valor;
    const t = tirarIniciativa({ suerte, reglamento });
    const s = situacion(false);
    const total = base + s.suma + t.total;
    const cuenta = sumarTirada(`${numero(base)} de turno${s.cuenta}`, t);
    mostrar({
      que: 'Iniciativa',
      total: numero(total),
      cuenta,
      tono: t.pifia ? 'mal' : undefined,
      remate: combate && miSitio ? 'Se la lleva el máster a su lista.' : undefined,
    });
    // Marcada con el combate al que pertenece, el máster la recoge del registro y se le
    // rellena sola la casilla.
    anotar(
      `Iniciativa: ${total}`,
      cuenta,
      combate && miSitio
        ? { combateId: combate.id, iniciativa: total, asalto: asaltoDeIniciativa(combate) }
        : {},
    );
  };

  const lanzar = (l: Lanzamiento) => {
    if (l.clase === 'iniciativa') return tirarMiIniciativa(l);

    if (l.clase === 'caracteristica') {
      const c = tirarCaracteristica({ valor: l.valor, reglamento });
      const dado = c.cuenta === c.dado ? `${c.dado}` : `${numero(c.cuenta)} (ha salido un ${c.dado})`;
      const cuenta = `${l.valor} + ${dado} contra ${c.dificultad}`;
      const remate = c.margen >= 0 ? `Lo supera por ${c.margen}` : `Falla por ${-c.margen}`;
      mostrar({ que: `Control de ${l.que}`, total: numero(c.total), cuenta, remate, tono: c.margen < 0 ? 'mal' : undefined });
      anotar(`Control de ${l.que}: ${c.total}`, `${cuenta} · ${remate}`);
      return;
    }

    const resistencia = l.clase === 'resistencia';
    const t: Dados = tirarD100({
      habilidad: l.valor,
      suerte,
      reglamento,
      clase: resistencia ? 'resistencia' : 'normal',
    });
    const s = situacion(!resistencia);
    const total = l.valor + s.suma + t.total;
    const cuenta = sumarTirada(`${numero(l.valor)}${s.cuenta}`, t);
    const llega = dificultadAlcanzada(total);
    const lectura = t.pifia ? undefined : l.lectura?.(total);
    const remate = t.pifia
      ? `Pifia de nivel ${t.nivelPifia}`
      : resistencia
        ? undefined
        : llega
          ? `Llega a ${llega.nombre} (${llega.valor})${lectura ? `: ${lectura}` : ''}`
          : 'No llega ni a Rutinaria (20)';
    mostrar({ que: l.que, total: numero(total), cuenta, remate, tono: t.pifia ? 'mal' : undefined });
    anotar(`${l.que}: ${total}`, remate && !t.pifia ? `${cuenta} · ${remate}` : cuenta, { critico: t.pifia });
  };

  return {
    tiradas, vaciar, anotar, mostrar, lanzar,
    ultimo,
    modificador, setModificador,
    cansancio, setCansancio,
    recursos, ajustar, cambiarEstado, descansar, situacion,
    suerte, combate, miSitio,
  };
}

export type MesaPersonaje = ReturnType<typeof useMesaPersonaje>;
