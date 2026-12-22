import { describe, expect, it } from 'vitest';
import {
  carasQueBastan,
  dificultadAlcanzada,
  describirTirada,
  sumarTirada,
  rangoPifia,
  tirarCaracteristica,
  tirarD100,
  tirarIniciativa,
  umbralApertura,
  type Aleatorio,
} from './dados';
import { REGLAMENTO_OFICIAL } from './reglamento';

/** Azar determinista: devuelve las tiradas indicadas, en orden. */
function azarFijo(...tiradas: number[]): Aleatorio {
  let i = 0;
  return () => (tiradas[Math.min(i++, tiradas.length - 1)] - 0.5) / 100;
}

/*
 * Estas pruebas citan los textos del manual que hay volcados en `data/`, para que cualquiera
 * pueda ir a comprobarlos. El detalle está en `docs/REGLAS-DE-MESA.md`.
 */
describe('tirada abierta', () => {
  it('se abre con 90, sea cual sea la habilidad', () => {
    // Suzaku (Arcana Exxet, p. 69): «aumenta 5 puntos el rango de la tirada abierta (es
    // decir, logra una tirada abierta con un resultado de 85 o más)». Luego sin él es 90.
    for (const habilidad of [0, 100, 200, 300]) {
      expect(umbralApertura(0, { habilidad })).toBe(90);
      expect(tirarD100({ habilidad }, azarFijo(89)).abierta).toBe(false);
      expect(tirarD100({ habilidad }, azarFijo(90, 10)).total).toBe(100);
    }
    expect(umbralApertura(0, { suerte: { abierta: 5 } })).toBe(85);
  });

  it('cada tirada encadenada pide un punto más', () => {
    expect([0, 1, 2, 3].map((v) => umbralApertura(v))).toEqual([90, 91, 92, 93]);
    // 90 abre; el segundo 90 ya no llega al 91.
    expect(tirarD100({}, azarFijo(90, 90, 50)).dados).toEqual([90, 90]);
    expect(tirarD100({}, azarFijo(90, 91, 92, 40)).dados).toEqual([90, 91, 92, 40]);
    expect(tirarD100({}, azarFijo(90, 91, 92, 40)).total).toBe(313);
  });

  it('un 100 se abre siempre, aunque ya se pida más de 100', () => {
    const doce = Array.from({ length: 12 }, () => 100);
    expect(tirarD100({}, azarFijo(...doce, 7)).dados).toHaveLength(13);
  });

  it('las resistencias ni se abren ni se pifian', () => {
    expect(tirarD100({ clase: 'resistencia' }, azarFijo(100, 50)).total).toBe(100);
    const baja = tirarD100({ clase: 'resistencia' }, azarFijo(1, 50));
    expect([baja.total, baja.pifia]).toEqual([1, false]);
  });
});

describe('pifia', () => {
  it('con 1, 2 y 3; con maestría sólo con 1 y 2', () => {
    // Suzaku, Calamidad (p. 70): «aumenta dos puntos el rango de pifia (pifiando de 1 a 5 si
    // no es maestro o con 4 si posee maestría)». Luego sin él es 3, o 2 con maestría.
    expect(rangoPifia({ habilidad: 199 })).toBe(3);
    expect(rangoPifia({ habilidad: 200 })).toBe(2);
    expect(rangoPifia({ habilidad: 199, suerte: { pifia: 2 } })).toBe(5);
    expect(rangoPifia({ habilidad: 200, suerte: { pifia: 2 } })).toBe(4);
    expect(tirarD100({ habilidad: 200 }, azarFijo(3)).pifia).toBe(false);
  });

  it('Buena suerte quita un punto, y nunca se baja del 1', () => {
    expect(rangoPifia({ habilidad: 50, suerte: { pifia: -1 } })).toBe(2);
    expect(rangoPifia({ habilidad: 200, suerte: { pifia: -1 } })).toBe(1);
    expect(rangoPifia({ habilidad: 200, suerte: { pifia: -2 } })).toBe(1);
  });

  it('el nivel es otro d100, con +15 si salió un 1 y −15 si salió un 3', () => {
    expect(tirarD100({}, azarFijo(1, 40)).nivelPifia).toBe(55);
    expect(tirarD100({}, azarFijo(2, 40)).nivelPifia).toBe(40);
    expect(tirarD100({}, azarFijo(3, 40)).nivelPifia).toBe(25);
    expect(tirarD100({}, azarFijo(3, 10)).nivelPifia).toBe(0);
  });

  it('con maestría, el 1 se queda como está y el 2 resta 15', () => {
    expect(tirarD100({ habilidad: 220 }, azarFijo(1, 40)).nivelPifia).toBe(40);
    expect(tirarD100({ habilidad: 220 }, azarFijo(2, 40)).nivelPifia).toBe(25);
  });

  it('con el rango ampliado, del 3 en adelante siempre es −15', () => {
    // Fe de erratas de la editorial, sobre Mala suerte.
    const mala = { suerte: { pifia: 2 } };
    for (const n of [3, 4, 5]) expect(tirarD100(mala, azarFijo(n, 40)).nivelPifia).toBe(25);
  });

  it('el nivel no se abre y se resta del resultado', () => {
    const t = tirarD100({}, azarFijo(2, 95, 50));
    expect(t.dados).toEqual([2, 95]);
    expect(t.total).toBe(-95);
  });
});

describe('iniciativa', () => {
  it('se abre como cualquier otra tirada', () => {
    expect(tirarIniciativa({}, azarFijo(95, 30)).total).toBe(125);
  });

  it('la pifia no lleva nivel: resta 125, 100 o 75 al turno', () => {
    expect([1, 2, 3].map((n) => tirarIniciativa({}, azarFijo(n, 60)).total)).toEqual([-125, -100, -75]);
  });
});

describe('las reglas de la mesa mandan', () => {
  it('se puede quitar la tirada abierta o la pifia', () => {
    const sinAbiertas = REGLAMENTO_OFICIAL.activar('tiradaAbierta', false);
    expect(tirarD100({ reglamento: sinAbiertas }, azarFijo(100, 50)).total).toBe(100);
    const sinPifias = REGLAMENTO_OFICIAL.activar('rangoPifia', false);
    expect(tirarD100({ reglamento: sinPifias }, azarFijo(1, 50)).total).toBe(1);
  });

  it('una fórmula que se abra con cualquier cosa no cuelga la aplicación', () => {
    const loca = REGLAMENTO_OFICIAL.conFormula('tiradaAbierta', '0');
    expect(tirarD100({ reglamento: loca }, azarFijo(50)).dados).toHaveLength(100);
  });
});

describe('control de característica', () => {
  // Un dado de diez con el valor pedido.
  const d10 = (n: number): Aleatorio => () => (n - 0.5) / 10;

  it('es el dado más la característica contra 10', () => {
    expect(tirarCaracteristica({ valor: 8 }, d10(4))).toEqual({
      dado: 4, cuenta: 4, total: 12, dificultad: 10, margen: 2,
    });
    expect(tirarCaracteristica({ valor: 5 }, d10(4)).margen).toBe(-1);
  });

  it('el 10 cuenta como 13 y el 1 como −2', () => {
    expect(tirarCaracteristica({ valor: 6 }, d10(10)).total).toBe(19);
    expect(tirarCaracteristica({ valor: 6 }, d10(1)).total).toBe(4);
  });

  it('suma lo que diga la situación y se puede cambiar por mesa', () => {
    expect(tirarCaracteristica({ valor: 6, modificador: -2 }, d10(5)).total).toBe(9);
    const mesa = REGLAMENTO_OFICIAL
      .conFormula('dadoCaracteristica', 'dado')
      .conFormula('dificultadCaracteristica', '12');
    expect(tirarCaracteristica({ valor: 6, reglamento: mesa }, d10(10))).toMatchObject({ total: 16, margen: 4 });
  });

  it('contra otra dificultad, como el Control de Poder de un Nodo', () => {
    // Arcana Exxet, cap. 10: doblar el ACT y gastar la mitad de Zeón piden 17.
    expect(tirarCaracteristica({ valor: 10, dificultad: 17 }, d10(7)).margen).toBe(0);
    expect(tirarCaracteristica({ valor: 10, dificultad: 17 }, d10(6)).margen).toBe(-1);
  });

  it('dice con qué caras sale', () => {
    expect(carasQueBastan(10, 17)).toEqual([7, 8, 9, 10]);
    // Con el 10 valiendo 13 se llega donde un 10 pelado no llegaría.
    expect(carasQueBastan(10, 23)).toEqual([10]);
    expect(carasQueBastan(10, 24)).toEqual([]);
    // Y con el 1 valiendo −2, ni siquiera un 12 contra 11 está hecho del todo.
    expect(carasQueBastan(12, 11)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(carasQueBastan(13, 11)).toHaveLength(10);
  });
});

describe('dificultades', () => {
  it('dice cuál se alcanza', () => {
    expect(dificultadAlcanzada(19)).toBeNull();
    expect(dificultadAlcanzada(80)?.nombre).toBe('Media');
    expect(dificultadAlcanzada(119)?.nombre).toBe('Media');
    expect(dificultadAlcanzada(500)?.nombre).toBe('Zen');
  });
});

describe('cómo se cuenta una tirada', () => {
  it('en el registro', () => {
    expect(describirTirada(tirarD100({}, azarFijo(45)))).toBe('45');
    expect(describirTirada(tirarD100({}, azarFijo(95, 20)))).toBe('95 + 20 (abierta)');
    expect(describirTirada(tirarD100({}, azarFijo(2, 37)))).toBe('−37 (pifia con un 2)');
    expect(describirTirada(tirarIniciativa({}, azarFijo(3, 37)))).toBe('−75 (pifia con un 3)');
  });

  it('la cuenta que se enseña da el total que se enseña', () => {
    expect(sumarTirada('95', tirarD100({}, azarFijo(16)))).toBe('95 + 16');
    expect(sumarTirada('95', tirarD100({}, azarFijo(95, 20)))).toBe('95 + 95 + 20 (abierta)');
    const pifia = tirarD100({}, azarFijo(2, 86));
    expect([95 + pifia.total, sumarTirada('95', pifia)]).toEqual([9, '95 − 86 (pifia con un 2)']);
    expect(sumarTirada('55 de turno', tirarIniciativa({}, azarFijo(1, 37)))).toBe('55 de turno − 125 (pifia con un 1)');
  });
});
