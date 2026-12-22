import type { Caracteristica, Resistencia } from '../motor/personaje';
import type { TipoDano } from '../motor/combate';

/** Las siglas de la hoja, dichas enteras: para los títulos, el registro y quien las oye leer. */
export const NOMBRE_CARACTERISTICA: Record<Caracteristica, string> = {
  AGI: 'Agilidad',
  CON: 'Constitución',
  DES: 'Destreza',
  FUE: 'Fuerza',
  INT: 'Inteligencia',
  PER: 'Percepción',
  POD: 'Poder',
  VOL: 'Voluntad',
};

export const NOMBRE_RESISTENCIA: Record<Resistencia, string> = {
  RF: 'Física',
  RE: 'Enfermedades',
  RV: 'Venenos',
  RM: 'Mágica',
  RP: 'Psíquica',
};

export const NOMBRE_DANO: Record<TipoDano, string> = {
  FIL: 'Filo',
  CON: 'Contundente',
  PEN: 'Penetrante',
  CAL: 'Calor',
  ELE: 'Electricidad',
  FRI: 'Frío',
  ENE: 'Energía',
};

/** «FIL», «CON»… dicho entero. Lo que no se conoce, tal cual. */
export const nombreDano = (sigla: string): string => NOMBRE_DANO[sigla as TipoDano] ?? sigla;
