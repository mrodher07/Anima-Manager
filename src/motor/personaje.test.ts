import { describe, it, expect } from 'vitest';
import {
  bolsaEnCobre,
  calcular,
  secundariaDeCatalogo,
  enMonedas,
  personajeVacio,
  type DatosCalculo,
  type Personaje,
} from './personaje';
import { REGLAMENTO_OFICIAL } from './reglamento';
import razas from '../../data/reglas/razas.json';
import categorias from '../../data/reglas/categorias.json';
import tablasBase from '../../data/reglas/tablasBase.json';
import armasJson from '../../data/reglas/armas.json';
import armadurasJson from '../../data/reglas/armaduras.json';
import objetosJson from '../../data/reglas/objetos.json';
import secundariasJson from '../../data/reglas/secundarias.json';
import yelmosJson from '../../data/reglas/yelmos.json';
import ventajasJson from '../../data/reglas/ventajas.json';
import habilidadesKiJson from '../../data/reglas/habilidadesKi.json';
import artesMarcialesJson from '../../data/reglas/artesMarciales.json';
import arsMagnusJson from '../../data/reglas/arsMagnus.json';
import legadosJson from '../../data/reglas/legadosSangre.json';
import metamagiaJson from '../../data/reglas/metamagia.json';
import efectosTecnicaJson from '../../data/reglas/efectosTecnica.json';
import tiposEfectoJson from '../../data/reglas/tiposEfectoTecnica.json';
import type {
  Arma,
  Armadura,
  Categoria,
  EfectoTecnica,
  EntradaTabla,
  EsferaMetamagica,
  HabilidadKiCatalogo,
  LegadoSangre,
  Objeto,
  Raza,
  Secundaria,
  Yelmo,
  TablasBase,
  TipoEfectoTecnica,
  Ventaja,
} from '../datos/tipos';

/**
 * Los PD de Ki y Acumulación se guardan por característica (`KiAGI`, `AcumKiPOD`…), así
 * que hay que comprobar que el reparto los cuenta dentro del límite de combate.
 */
const datos = (nombreRaza: string, nombreCategoria: string): DatosCalculo => ({
  raza: (razas as Raza[]).find((r) => r.raza === nombreRaza),
  categoria: (categorias as unknown as Categoria[]).find((c) => c.categoria === nombreCategoria),
  categorias: categorias as unknown as Categoria[],
  tablas: tablasBase as unknown as TablasBase,
  armas: armasJson as Arma[],
  armaduras: armadurasJson as Armadura[],
  objetos: objetosJson as Objeto[],
  secundarias: (secundariasJson as Secundaria[]).map(secundariaDeCatalogo),
  ventajas: ventajasJson as Ventaja[],
  habilidadesKi: habilidadesKiJson as HabilidadKiCatalogo[],
  artesMarciales: artesMarcialesJson as EntradaTabla[],
  arsMagnus: arsMagnusJson as EntradaTabla[],
  legadosSangre: legadosJson as LegadoSangre[],
  metamagia: metamagiaJson as EsferaMetamagica[],
  efectosTecnica: efectosTecnicaJson as EfectoTecnica[],
  tiposEfectoTecnica: tiposEfectoJson as TipoEfectoTecnica[],
});

/**
 * Reconstruye a Meirmeister tal y como está en la ficha original y comprueba que la
 * derivación completa reproduce sus valores.
 */
function meirmeister(): Personaje {
  const p = personajeVacio('meirmeister');
  p.nombre = 'Meirmeister';
  p.raza = 'Jayán';
  p.categorias = [{ categoria: 'Paladín Oscuro (RD)', nivel: 1 }];
  // Valores comprados, antes de los modificadores raciales (+1 CON, +2 FUE, −1 POD).
  p.caracteristicas = { AGI: 10, CON: 8, DES: 10, FUE: 10, INT: 4, PER: 5, POD: 4, VOL: 6 };
  p.pdInvertidos = {
    HAtaque: 150, HParada: 110, LlevarArmadura: 40,
    Acrobacias: 30, Atletismo: 20, Intimidar: 50,
  };
  p.habilidadesNaturales = ['Acrobacias', 'Atletismo', 'Intimidar', 'Advertir', 'Frialdad'];
  // La columna «Esp.» de la ficha original: bonos anotados a mano por el jugador.
  p.bonosEspeciales = {
    Intimidar: 15, Montar: 20, Nadar: 30, Pilotar: 15, Comercio: 10,
    // «Uso de armadura (1)»: +5 por nivel a Llevar Armadura.
    LlevarArmadura: 5,
  };
  p.equipo = {
    armadura: [{ armadura: 'Piezas' }],
    armas: [
      { arma: 'Hacha a dos manos', aDosManos: true, conocimiento: 'Conocida', escala: 'Enorme' },
    ],
  };
  return p;
}

describe('derivación de la ficha de Meirmeister', () => {
  const ficha = calcular(meirmeister(), datos('Jayán', 'Paladín Oscuro (RD)'));

  it('aplica los modificadores raciales del Jayán', () => {
    expect(ficha.caracteristicas.CON.total).toBe(9); // 8 + 1
    expect(ficha.caracteristicas.FUE.total).toBe(12); // 10 + 2
    expect(ficha.caracteristicas.POD.total).toBe(3); // 4 − 1
    expect(ficha.caracteristicas.AGI.total).toBe(10); // sin modificador
  });

  it('calcula los bonos de característica', () => {
    expect(ficha.caracteristicas.AGI.bono).toBe(15);
    expect(ficha.caracteristicas.CON.bono).toBe(10);
    expect(ficha.caracteristicas.FUE.bono).toBe(20);
    expect(ficha.caracteristicas.POD.bono).toBe(-10);
  });

  it('el ajuste de nivel sólo encarece la experiencia, no da bonos', () => {
    expect(ficha.nivel).toBe(1);
    expect(ficha.ajusteNivel).toBe(1); // Jayán
    expect(ficha.nivelParaExperiencia).toBe(2);
    expect(ficha.pdTotales).toBe(600);
  });

  it('reproduce los derivados de la ficha original', () => {
    expect(ficha.puntosVida.valor).toBe(135); // 120 + 15×1, igual que la ficha
    expect(ficha.cansancio.valor).toBe(12);
    expect(ficha.presencia.valor).toBe(30);
    expect(ficha.resistencias.RF.valor).toBe(60);
    expect(ficha.resistencias.RM.valor).toBe(0); // 30 − 10 (POD) − 20 (Jayán)
  });

  it('reproduce las habilidades secundarias, con armadura y bonos especiales', () => {
    // 15 (30 PD ÷ 2) + 15 (AGI) + 10 (natural) − 20 (armadura, física) = 20
    expect(ficha.secundarias['Acrobacias'].valor).toBe(20);
    // 0 + 15 (AGI) − 30 (sin desarrollar) − 20 (armadura) = −35, igual que la ficha.
    expect(ficha.secundarias['Trepar'].valor).toBe(-35);
    // 50 + 5 (VOL) + 10 (categoría) + 10 (natural) + 15 (especial) = 90, igual que la ficha.
    expect(ficha.secundarias['Intimidar'].valor).toBe(90);
  });

  it('reproduce las habilidades de combate', () => {
    // 75 (150 PD ÷ 2) + 15 (DES) + 5 (categoría) = 95, igual que la ficha.
    expect(ficha.combate.HAtaque.valor).toBe(95);
    // 55 (110 PD ÷ 2) + 15 (DES) = 70, igual que la ficha.
    expect(ficha.combate.HParada.valor).toBe(70);
    // 20 (40 PD ÷ 2) + 20 (FUE) + 5 (categoría) + 5 (ventaja) = 50, igual que la ficha.
    expect(ficha.combate.llevarArmadura.valor).toBe(50);
    expect(ficha.combate.tamano).toBe(23);
  });

  it('reproduce la armadura de la ficha', () => {
    const p = ficha.combate.proteccion;
    expect(p.TA).toEqual({ FIL: 4, CON: 3, PEN: 2, CAL: 3, ELE: 2, FRI: 2, ENE: 0 });
    expect(p.requisito).toBe(50);
    expect(p.penalizadorNatural).toBe(-20);
    expect(p.restriccionMovimiento).toBe(2);
  });

  /*
   * El desglose del Turno que muestra la ficha original:
   *
   *   base 55 · AGI+DES 30 · categoría 5 · armadura −20 · sin arma +20 · TOTAL 90
   *
   * Las cuatro últimas casillas salen solas del modelo. La base de 55 son 20 de partida,
   * −10 por ser un Jayán de Tamaño Grande y +45 de «Reflejos rápidos (2)», que es lo único
   * del manual que da exactamente +45 al Turno. Con eso la cuenta cuadra al número.
   */
  it('reproduce el desglose del Turno de la ficha', () => {
    const p = meirmeister();
    p.ventajas = ['Reflejos rápidos (2)'];
    p.equipo = { ...p.equipo, armas: [{ arma: 'Desarmado' }] };
    const f = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));

    // 55 + 30 (AGI 15 + DES 15) + 5 (Paladín Oscuro) − 20 (armadura) = 70.
    expect(f.combate.turnoNatural.valor).toBe(70);
    // Con las manos vacías, los +20 «Sin arma» (`Principal!D28`): 90, como la ficha.
    expect(f.combate.turnoSinArma).toBe(90);
    // Pero «Desarmado» puesto en un hueco de arma es un arma más: la hoja le quita esos
    // +20 y su fila no tiene turno propio (`Combate!AW40`), así que se queda en 70. Lo
    // ha confirmado la v8.7.0 (`data/pruebas/hoja-v870-armas.json`).
    expect(f.combate.armas[0].turno).toBe(70);
  });

  it('el turno sin arma vale también sin equipar nada', () => {
    const p = meirmeister();
    p.ventajas = ['Reflejos rápidos (2)'];
    p.equipo = { ...p.equipo, armas: [] };
    const f = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(f.combate.armas).toEqual([]);
    expect(f.combate.turnoSinArma).toBe(f.combate.turnoNatural.valor + 20);
    expect(f.combate.turnoSinArma).toBe(90);
  });

  it('el Índice de Peso sale de la Fuerza y da los kilos de la Tabla de Fuerza', () => {
    // La ficha: Índice 12, 350 kg naturales, 1.000 kg de máximo.
    expect(ficha.carga.indice).toBe(12); // FUE total
    expect(ficha.carga.natural).toBe(350);
    expect(ficha.carga.maximo).toBe(1000);
    // Sin mochila no hay nada que cargar.
    expect(ficha.carga.equipo).toBe(0);
  });

  it('el peso del equipo es el de la mochila, que es a lo único que el manual da kilos', () => {
    const p = meirmeister();
    p.equipo = { ...p.equipo, objetos: [{ objeto: 'Cuerda normal (10 m)', cantidad: 3 }] };
    const f = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(f.carga.equipo).toBe(f.inventario.peso);
    expect(f.carga.equipo).toBeGreaterThan(0);
  });

  it('la experiencia se compara con la tabla, contando el ajuste de nivel', () => {
    const p = meirmeister();
    p.experiencia = 59;
    const f = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    // Nivel 1 con ajuste 1 → 125 PX, igual que la ficha. Sin el ajuste serían 100.
    expect(f.experiencia.siguienteNivel).toBe(125);
    expect(f.experiencia.actual).toBe(59);
    expect(f.experiencia.faltan).toBe(66);
    expect(f.experiencia.puedeSubir).toBe(false);
  });

  it('avisa de que se puede subir sólo cuando se llega, no antes', () => {
    const p = meirmeister();
    p.experiencia = 124;
    expect(calcular(p, datos('Jayán', 'Paladín Oscuro (RD)')).experiencia.puedeSubir).toBe(false);
    p.experiencia = 125;
    const f = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(f.experiencia.puedeSubir).toBe(true);
    expect(f.experiencia.faltan).toBe(0);
  });

  it('reproduce el hacha a dos manos', () => {
    const hacha = ficha.combate.armas[0];
    expect(hacha.dano).toBe(190);
    expect(hacha.ataque).toBe(95);
    expect(hacha.parada).toBe(70);
    expect(hacha.criticos).toEqual(['FIL', 'CON']);
    expect(hacha.avisos).toEqual([]); // FUE 12 supera el requisito de 9 a dos manos
  });

  it('reparte los PD por campo y respeta los límites de la categoría', () => {
    expect(ficha.pdGastados.combate).toBe(300);
    expect(ficha.limites.combate).toBe(360);
    expect(ficha.limites.misticas).toBe(300);
    expect(ficha.avisos.filter((a) => a.gravedad === 'error')).toEqual([]);
  });

  it('un Legado de Sangre gasta PC y suma +1 al ajuste de nivel', () => {
    const p = meirmeister();
    p.legados = ['Ojos del Alma'];
    const conLegado = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), REGLAMENTO_OFICIAL);
    // El Jayán ya traía +1; ser Legado suma otro.
    expect(conLegado.ajusteNivel).toBe(2);
    expect(conLegado.nivelParaExperiencia).toBe(3);
    expect(conLegado.puntosCreacion.gastados).toBe(ficha.puntosCreacion.gastados + 1);
  });

  it('varios Legados sólo suman +1 al ajuste, no uno por cada uno', () => {
    const p = meirmeister();
    p.legados = ['Ojos del Alma', 'Sangre Latente', 'Sangre de Kami'];
    const conLegados = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), REGLAMENTO_OFICIAL);
    expect(conLegados.ajusteNivel).toBe(2);
    // Pero sí se cobran los tres en Puntos de Creación.
    expect(conLegados.puntosCreacion.gastados).toBe(ficha.puntosCreacion.gastados + 3);
  });

  it('un Legado con coste en rango cobra el mínimo', () => {
    const p = meirmeister();
    p.legados = ['Sangre de las Grandes Bestias']; // «1, 2 o 3»
    const r = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), REGLAMENTO_OFICIAL);
    expect(r.puntosCreacion.gastados).toBe(ficha.puntosCreacion.gastados + 1);
  });

  it('las esferas metamágicas gastan Nivel de Magia, no PD', () => {
    const p = meirmeister();
    p.pdInvertidos = { ...p.pdInvertidos, NivelMagia: 60 };
    // C20 «Eliminar protección» cuesta 5 y no pide nivel; F20 «Área potenciada» cuesta 10.
    p.metamagia = ['C20', 'F20'];
    const r = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), REGLAMENTO_OFICIAL);
    expect(r.metamagia.gastado).toBe(15);
    expect(r.metamagia.disponible).toBe(r.nivelMagia.valor - 15);
  });

  it('avisa si una esfera pide más nivel del que tienes', () => {
    const p = meirmeister();
    p.pdInvertidos = { ...p.pdInvertidos, NivelMagia: 200 };
    p.metamagia = ['F20']; // pide nivel 3 y Meirmeister es de nivel 1
    const r = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), REGLAMENTO_OFICIAL);
    expect(r.avisos.some((a) => a.mensaje.includes('pide nivel 3'))).toBe(true);
  });

  it('avisa si las esferas cuestan más Nivel de Magia del que hay', () => {
    const p = meirmeister();
    p.metamagia = ['C20'];
    const r = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), REGLAMENTO_OFICIAL);
    expect(r.avisos.some((a) => a.mensaje.includes('puntos de Nivel de Magia'))).toBe(true);
  });

  it('los PD de Ki y Acumulación cuentan como habilidades de combate', () => {
    // Se guardan por característica (KiAGI, AcumKiPOD…), no en una clave suelta.
    const p = meirmeister();
    p.pdInvertidos = { ...p.pdInvertidos, KiFUE: 10, AcumKiPOD: 20, CM: 15 };
    const conKi = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), REGLAMENTO_OFICIAL);
    expect(conKi.pdGastados.combate).toBe(300 + 10 + 20 + 15);
  });
});

describe('avisos', () => {
  it('avisa al superar el límite de combate sin bloquear el cálculo', () => {
    const p = meirmeister();
    p.pdInvertidos = { HAtaque: 400 };
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(ficha.avisos.some((a) => a.mensaje.includes('límite'))).toBe(true);
    expect(ficha.puntosVida.valor).toBeGreaterThan(0); // sigue calculando
  });

  it('avisa al repartir más PD de los disponibles', () => {
    const p = meirmeister();
    p.pdInvertidos = { HAtaque: 400, Acrobacias: 400 };
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(ficha.avisos.some((a) => a.gravedad === 'error' && a.mensaje.includes('600'))).toBe(true);
  });

  it('avisa si se eligen más de cinco Habilidades Naturales', () => {
    const p = meirmeister();
    p.habilidadesNaturales = ['Acrobacias', 'Atletismo', 'Intimidar', 'Advertir', 'Frialdad', 'Sigilo'];
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(ficha.avisos.some((a) => a.mensaje.includes('Naturales'))).toBe(true);
  });

  it('avisa de una raza desconocida en vez de romperse', () => {
    const p = meirmeister();
    p.raza = 'Inventada';
    const ficha = calcular(p, datos('Inventada', 'Paladín Oscuro (RD)'));
    expect(ficha.avisos.some((a) => a.gravedad === 'error')).toBe(true);
    expect(Number.isFinite(ficha.puntosVida.valor)).toBe(true);
  });
});

describe('sobrescritura manual', () => {
  it('el valor manual manda sobre el calculado, sin perderlo', () => {
    const p = meirmeister();
    p.manuales = { puntosVida: 999 };
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(ficha.puntosVida.valor).toBe(999);
    expect(ficha.puntosVida.manual).toBe(true);
    expect(ficha.puntosVida.calculado).toBe(135); // se conserva para poder restablecer
  });
});

describe('reglas caseras aplicadas a la ficha completa', () => {
  it('una mesa puede cambiar el penalizador de las secundarias sin desarrollar', () => {
    const sinPenalizador = REGLAMENTO_OFICIAL.conFormula(
      'habilidadSecundaria',
      'truncar(pd / coste) + bonoCaracteristica + bonoCategoria + mejoraNatural + penalizadorNatural',
    );
    const ficha = calcular(meirmeister(), datos('Jayán', 'Paladín Oscuro (RD)'), sinPenalizador);
    expect(ficha.secundarias['Trepar'].valor).toBe(-5); // 15 (AGI) − 20 (armadura)
  });

  it('desactivar los límites de PD silencia sus avisos', () => {
    const p = meirmeister();
    p.pdInvertidos = { HAtaque: 400 };
    const sinLimites = REGLAMENTO_OFICIAL.activar('limitePrimarias', false);
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), sinLimites);
    expect(ficha.avisos.some((a) => a.mensaje.includes('límite'))).toBe(false);
  });

  it('una fórmula rota se reporta como aviso en lugar de tumbar la ficha', () => {
    const rota = REGLAMENTO_OFICIAL.conFormula('cansancio', 'CON / 0');
    const ficha = calcular(meirmeister(), datos('Jayán', 'Paladín Oscuro (RD)'), rota);
    expect(ficha.avisos.some((a) => a.mensaje.includes('ha fallado'))).toBe(true);
    expect(ficha.puntosVida.valor).toBe(135); // el resto sigue calculándose
  });
});


describe('Puntos de Creación', () => {
  it('empieza con 3 y las desventajas dan más', () => {
    const p = meirmeister();
    p.desventajas = ['Arma exclusiva', 'Adicción o vicio grave'];
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(ficha.puntosCreacion.ganados).toBe(2);
    expect(ficha.puntosCreacion.disponibles).toBe(5);
  });

  it('las desventajas no dan más de 3 PC', () => {
    const p = meirmeister();
    p.desventajas = ['Arma exclusiva', 'Adicción o vicio grave', 'Miopía', 'Salud enfermiza'];
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(ficha.puntosCreacion.ganados).toBe(3);
    expect(ficha.avisos.some((a) => a.mensaje.includes('como mucho 3'))).toBe(true);
  });

  it('avisa si se gastan más PC de los disponibles', () => {
    const p = meirmeister();
    p.ventajas = ['+1 a característica: AGI', '+1 a característica: CON',
                  '+1 a característica: DES', '+1 a característica: FUE'];
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(ficha.puntosCreacion.gastados).toBe(4);
    expect(ficha.avisos.some((a) => a.gravedad === 'error' && a.mensaje.includes('Puntos de Creación'))).toBe(true);
  });

  /*
   * Las cifras de partida las pone la mesa. Se prueban porque son la diferencia entre una
   * pantalla de configuración que hace algo y una que sólo lo parece: si el Director dice
   * «en mi campaña se empieza con 5 PC» y la ficha sigue avisando a los 3, la campaña no
   * configura nada.
   */
  it('una mesa puede dar más Puntos de Creación de partida', () => {
    const generosa = REGLAMENTO_OFICIAL.conCreacion({ puntosCreacion: 5 });
    const p = meirmeister();
    p.ventajas = ['+1 a característica: AGI', '+1 a característica: CON',
                  '+1 a característica: DES', '+1 a característica: FUE'];
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), generosa);
    expect(ficha.puntosCreacion.disponibles).toBe(5);
    // Cuatro gastados de cinco: ya no hay error donde antes lo había.
    expect(ficha.avisos.some((a) => a.gravedad === 'error' && a.mensaje.includes('Puntos de Creación')))
      .toBe(false);
  });

  it('una mesa puede subir el tope que dan las desventajas', () => {
    const dura = REGLAMENTO_OFICIAL.conCreacion({ maximoPorDesventajas: 4 });
    const p = meirmeister();
    p.desventajas = ['Arma exclusiva', 'Adicción o vicio grave', 'Miopía', 'Salud enfermiza'];
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'), dura);
    expect(ficha.puntosCreacion.ganados).toBe(4);
    expect(ficha.avisos.some((a) => a.mensaje.includes('como mucho'))).toBe(false);
  });

  it('sin tocar nada salen los números del manual', () => {
    // La red de seguridad de todo esto: una mesa que no configura nada no nota que exista.
    expect(REGLAMENTO_OFICIAL.creacion()).toEqual({
      nivelInicial: 1,
      puntosCreacion: 3,
      maximoPorDesventajas: 3,
    });
    expect(REGLAMENTO_OFICIAL.creacionPersonalizada()).toBe(false);
    expect(REGLAMENTO_OFICIAL.conCreacion({ puntosCreacion: 4 }).creacionPersonalizada()).toBe(true);
  });

  it('cambiar una cifra no arrastra a las demás', () => {
    const r = REGLAMENTO_OFICIAL.conCreacion({ nivelInicial: 3 });
    expect(r.creacion()).toEqual({ nivelInicial: 3, puntosCreacion: 3, maximoPorDesventajas: 3 });
    // Y encadenar cambios los acumula en vez de pisarse.
    expect(r.conCreacion({ puntosCreacion: 6 }).creacion()).toEqual({
      nivelInicial: 3,
      puntosCreacion: 6,
      maximoPorDesventajas: 3,
    });
  });
});

describe('efectos de ventajas y desventajas', () => {
  const conVentajas = (ventajas: string[], desventajas: string[] = []) => {
    const p = meirmeister();
    p.ventajas = ventajas;
    p.desventajas = desventajas;
    return calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
  };

  it('«+1 a característica» sube la característica y su bono', () => {
    const base = calcular(meirmeister(), datos('Jayán', 'Paladín Oscuro (RD)'));
    const ficha = conVentajas(['+1 a característica: AGI']);
    expect(base.caracteristicas.AGI.total).toBe(10);
    expect(ficha.caracteristicas.AGI.total).toBe(11);
    expect(ficha.caracteristicas.AGI.bono).toBe(20); // 10 → +15, 11 → +20
  });

  it('«-2 a característica» la baja', () => {
    const ficha = conVentajas([], ['-2 a característica: FUE']);
    expect(ficha.caracteristicas.FUE.total).toBe(10); // 12 − 2
  });

  it('«Res. física excepcional» sube RF, RE y RV', () => {
    const ficha = conVentajas(['Res. física excepcional (2)']);
    expect(ficha.resistencias.RF.valor).toBe(110); // 60 + 50
    expect(ficha.resistencias.RE.valor).toBe(90); // 40 + 50
    expect(ficha.resistencias.RM.valor).toBe(0); // sin tocar
  });

  it('«Vulnerable a la magia» deja la RM a la mitad', () => {
    const conDon = conVentajas(['Don']); // Don da +10 RM
    expect(conDon.resistencias.RM.valor).toBe(10);
    const vulnerable = conVentajas(['Don'], ['Vulnerable a la magia']);
    expect(vulnerable.resistencias.RM.valor).toBe(5);
  });

  it('«Reflejos rápidos (2)» da +45 al turno, como en la ficha original', () => {
    const base = calcular(meirmeister(), datos('Jayán', 'Paladín Oscuro (RD)'));
    const ficha = conVentajas(['Reflejos rápidos (2)']);
    expect(ficha.combate.turnoNatural.valor - base.combate.turnoNatural.valor).toBe(45);
  });

  it('«Reacción lenta» resta al turno', () => {
    const base = calcular(meirmeister(), datos('Jayán', 'Paladín Oscuro (RD)'));
    const ficha = conVentajas([], ['Reacción lenta (1)']);
    expect(ficha.combate.turnoNatural.valor - base.combate.turnoNatural.valor).toBe(-30);
  });

  it('«Difícil de matar» suma PV por nivel', () => {
    expect(conVentajas(['Difícil de matar (2)']).puntosVida.valor).toBe(155); // 135 + 20×1
  });

  it('«Infatigable» sube el cansancio', () => {
    expect(conVentajas(['Infatigable (1)']).cansancio.valor).toBe(15); // 12 + 3
  });

  it('«Uso de armadura» sube Llevar Armadura por nivel', () => {
    const p = meirmeister();
    delete p.bonosEspeciales.LlevarArmadura; // el bono manual que compensaba la ventaja
    p.ventajas = ['Uso de armadura (1)'];
    const ficha = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(ficha.combate.llevarArmadura.valor).toBe(50); // 45 + 5×1
  });

  it('«Armadura natural» es una capa más: la armadura llevada y la mitad de la natural', () => {
    // Ficha v8.7.0, Combate!AY9: la mejor capa, más la mitad de la segunda. 4 + 2/2 = 5.
    const ficha = conVentajas(['Armadura natural']);
    expect(ficha.combate.proteccion.TA.FIL).toBe(5);
    expect(ficha.combate.proteccion.TA.ENE).toBe(0); // no la cubre
  });

  it('«Sentido del combate» sube el bono de categoría con tope de 50', () => {
    const base = calcular(meirmeister(), datos('Jayán', 'Paladín Oscuro (RD)'));
    const ficha = conVentajas(['Sentido del combate: Ataque']);
    expect(ficha.combate.HAtaque.valor - base.combate.HAtaque.valor).toBe(5);

    // A nivel 6 el Paladín Oscuro ya lleva 30 de categoría (5 por nivel), y la ventaja
    // añade otros 30: el tope conjunto de 50 se come 10. Ficha, PDs!X25.
    const p = meirmeister();
    p.ventajas = ['Sentido del combate: Ataque'];
    p.categorias = [{ categoria: 'Paladín Oscuro (RD)', nivel: 6 }];
    const alto = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    const sinVentaja = { ...p, ventajas: [] };
    const altoBase = calcular(sinVentaja, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(alto.combate.HAtaque.valor - altoBase.combate.HAtaque.valor).toBe(20); // 30 → 50
  });

  it('«Sin bonificador natural» quita los Bonificadores Naturales, no las Habilidades Naturales', () => {
    // Ficha v8.7.0, PDs!AA185: la desventaja deja en cero cuántos Bonificadores se pueden
    // repartir; las Habilidades Naturales (+10) son otra cosa y siguen.
    const base = conVentajas([]);
    const ficha = conVentajas([], ['Sin bonificador natural']);
    expect(ficha.secundarias['Acrobacias'].valor).toBe(base.secundarias['Acrobacias'].valor);
    const p = meirmeister();
    p.desventajas = ['Sin bonificador natural'];
    p.bonosNaturales = { Acrobacias: 1 };
    const conBono = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(conBono.avisos.some((a) => a.mensaje.includes('Bonificadores Naturales'))).toBe(true);
  });

  it('cuenta lo repartido y lo que toca, para verlo sin tener que pasarse', () => {
    const p = meirmeister(); // nivel 1
    p.bonosNaturales = { Acrobacias: 1, Intimidar: 1 }; // Agilidad y Voluntad
    const { naturales } = calcular(p, datos('Jayán', 'Paladín Oscuro (RD)'));
    expect(naturales).toEqual({
      habilidades: { puestas: 5, tope: 5 },
      fisicos: { puestos: 1, tope: 1 },
      animicos: { puestos: 1, tope: 1 },
    });
    p.desventajas = ['Sin bonificador natural'];
    expect(calcular(p, datos('Jayán', 'Paladín Oscuro (RD)')).naturales.fisicos).toEqual({ puestos: 1, tope: 0 });
  });

  it('recoge notas de lo que no se automatiza', () => {
    const ficha = conVentajas([], ['Endeble']);
    expect(ficha.efectos.notas.some((n) => n.texto.includes('tercio'))).toBe(true);
  });

  it('avisa de las ventajas elegidas que todavía no se aplican solas', () => {
    const ficha = conVentajas(['Aliado poderoso (1)']);
    expect(ficha.efectos.sinEfecto).toContain('Aliado poderoso (1)');
    expect(ficha.avisos.some((a) => a.mensaje.includes('no se aplican solas'))).toBe(true);
  });
});

describe('una ficha nueva arranca en blanco, como el Excel', () => {
  it('no trae raza ni categoría elegidas, ni características puestas', () => {
    const p = personajeVacio('nueva');
    expect(p.raza).toBe('');
    expect(p.categorias).toEqual([{ categoria: '', nivel: 1 }]);
    expect(Object.values(p.caracteristicas)).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(p.equipo).toEqual({ armadura: [], armas: [] });
    expect(p.bonosEspeciales).toEqual({});
  });

  it('con todo a 0 los derivados salen a 0, sin romperse', () => {
    const p = personajeVacio('nueva');
    const ficha = calcular(p, datos('', ''));
    expect(ficha.caracteristicas.CON.total).toBe(0);
    expect(ficha.caracteristicas.CON.bono).toBe(0); // los bonos son 0 por debajo de 1
    expect(ficha.puntosVida.valor).toBe(20); // 20 + 0 + 0, como PDs!U188
    expect(ficha.cansancio.valor).toBe(0);
    expect(ficha.zeon.valor).toBe(0); // IF(POD=0, 0, ...) de la ficha
    expect(ficha.act.valor).toBe(0);
    expect(Number.isFinite(ficha.presencia.valor)).toBe(true);
  });
});

/**
 * Contraste con tres fichas reales de arquetipos distintos: Ryo (Ki), Christopher
 * (psíquico) y Mogunbun (mago, con una raza que no está en ningún manual).
 */
describe('otras fichas reales', () => {
  it('Ryo, Tecnicista nivel 1: PV 115, cansancio 8, presencia 30, resistencias', () => {
    const p = personajeVacio('ryo');
    p.raza = 'Humano';
    p.categorias = [{ categoria: 'Tecnicista', nivel: 1 }];
    p.caracteristicas = { AGI: 9, CON: 8, DES: 9, FUE: 8, INT: 7, PER: 7, POD: 10, VOL: 7 };
    const f = calcular(p, datos('Humano', 'Tecnicista'));

    expect(f.puntosVida.valor).toBe(115); // 20 + 80 + 10 + 5 de categoría
    expect(f.cansancio.valor).toBe(8); // CON 8, humano sin modificador
    expect(f.presencia.valor).toBe(30);
    expect(f.resistencias.RF.valor).toBe(40); // 30 + 10 (CON)
    expect(f.resistencias.RM.valor).toBe(45); // 30 + 15 (POD)
    expect(f.resistencias.RP.valor).toBe(35); // 30 + 5 (VOL)
    expect(f.zeon.valor).toBe(135); // base por POD 10; el Tecnicista no da Zeón
  });

  it('Christopher, Mentalista nivel 11: 1600 PD y presencia 80', () => {
    const p = personajeVacio('christopher');
    p.raza = 'Humano';
    p.categorias = [{ categoria: 'Mentalista', nivel: 11 }];
    const f = calcular(p, datos('Humano', 'Mentalista'));

    // Confirma la fórmula de PD: 500 + 100 × 11, no 600 × 11.
    expect(f.pdTotales).toBe(1600);
    expect(f.presencia.valor).toBe(80); // 1600 / 20
    expect(f.nivel).toBe(11);
  });

  it('Mogunbun, Hechicero con la raza propia Moguri', () => {
    // «Moguri» no está en ningún manual: esa mesa la añadió a mano.
    const moguri: Raza = { raza: 'Moguri', RM: 20, ajusteNivel: 1, AGI: 1, FUE: -1, tamano: -3 };
    const conMoguri: DatosCalculo = {
      ...datos('', 'Hechicero'),
      raza: moguri,
    };

    const p = personajeVacio('mogunbun');
    p.raza = 'Moguri';
    p.categorias = [{ categoria: 'Hechicero', nivel: 1 }];
    p.caracteristicas = { AGI: 8, CON: 5, DES: 8, FUE: 5, INT: 10, PER: 8, POD: 10, VOL: 6 };
    const f = calcular(p, conMoguri);

    // Características con los modificadores de la raza propia, igual que la ficha.
    expect(f.caracteristicas.AGI.total).toBe(9);
    expect(f.caracteristicas.FUE.total).toBe(4);
    expect(f.caracteristicas.POD.total).toBe(10);
    expect(f.puntosVida.valor).toBe(75);
    expect(f.cansancio.valor).toBe(5);
    expect(f.ajusteNivel).toBe(1);
    // Zeón: 135 de base por POD 10 + 100 por nivel que da el Hechicero.
    expect(f.zeon.valor).toBe(235);

    // Invocación, hoja «PDs» filas 98–101: sin gastar un solo PD ya tiene el bono de la
    // característica, porque no son secundarias y no llevan el −30 de no desarrollada.
    expect(f.invocacion.Convocar.valor).toBe(15); // bono de POD 10
    expect(f.invocacion.Controlar.valor).toBe(5); // bono de VOL 6
    expect(f.invocacion.Atar.valor).toBe(15);
    expect(f.invocacion.Desconvocar.valor).toBe(15);
  });

  it('las habilidades de invocación suman PD, bono de categoría y bono especial', () => {
    const p = personajeVacio('conjurador');
    p.raza = 'Humano';
    p.categorias = [{ categoria: 'Conjurador', nivel: 1 }];
    p.caracteristicas = { AGI: 5, CON: 5, DES: 5, FUE: 5, INT: 5, PER: 5, POD: 10, VOL: 10 };
    // El Conjurador cuesta 1 PD por punto en las cuatro y regala +10 en cada una.
    p.pdInvertidos = { Convocar: 30, Controlar: 30 };
    p.bonosEspeciales = { Atar: 25 };
    const f = calcular(p, datos('Humano', 'Conjurador'));

    expect(f.invocacion.Convocar.valor).toBe(55); // 30 PD / 1 + 15 (POD) + 10 de categoría
    expect(f.invocacion.Controlar.valor).toBe(55); // igual, pero por VOL 10
    expect(f.invocacion.Atar.valor).toBe(50); // 15 + 10 + 25 anotados en «Esp.»
    expect(f.invocacion.Desconvocar.valor).toBe(25); // 15 + 10, sin gastar nada

    // Y lo gastado cuenta dentro del límite de habilidades místicas.
    expect(f.pdGastados.misticas).toBe(60);
  });

  it('el nivel 0 es válido y no rompe nada', () => {
    const p = personajeVacio('nivel-cero');
    p.categorias = [{ categoria: 'Hechicero', nivel: 0 }];
    p.caracteristicas = { AGI: 8, CON: 5, DES: 8, FUE: 5, INT: 10, PER: 8, POD: 10, VOL: 6 };
    const f = calcular(p, datos('', 'Hechicero'));

    expect(f.nivel).toBe(0);
    expect(f.pdTotales).toBe(400); // PDs!T7: 400 cuando el nivel es 0
    expect(f.presencia.valor).toBe(20); // 400 / 20
    expect(f.puntosVida.valor).toBe(70); // 20 + 50 + 0, sin PV de categoría
    expect(f.zeon.valor).toBe(135); // sólo la base por POD
  });
});

describe('inventario y dinero', () => {
  it('escribe una cantidad de cobre como monedas del manual', () => {
    // 1 MO = 100 MP = 1000 MC (Core Exxet, cap. VIII).
    expect(enMonedas(0)).toBe('0 MC');
    expect(enMonedas(7)).toBe('7 MC');
    expect(enMonedas(10)).toBe('1 MP');
    expect(enMonedas(1000)).toBe('1 MO');
    expect(enMonedas(2053)).toBe('2 MO 5 MP 3 MC');
    expect(enMonedas(-10)).toBe('−1 MP');
  });

  it('pasa la bolsa a cobre', () => {
    expect(bolsaEnCobre(undefined)).toBe(0);
    expect(bolsaEnCobre({ MO: 1, MP: 2, MC: 3 })).toBe(1023);
  });

  it('suma peso y valor de lo que lleva encima', () => {
    const p = personajeVacio('con-mochila');
    p.categorias = [{ categoria: 'Guerrero', nivel: 1 }];
    p.equipo.objetos = [
      // Mochila: 30 MP y 1 kg. Antorcha: 2 MC y 1 kg. Cuerda normal (10 m): 5 MP y 2 kg.
      { objeto: 'Mochila' },
      { objeto: 'Antorcha', cantidad: 4 },
      { objeto: 'Cuerda normal (10 m)', cantidad: 2 },
    ];
    p.equipo.dinero = { MO: 2, MP: 5 };
    const f = calcular(p, datos('', 'Guerrero'));

    expect(f.inventario.peso).toBe(9); // 1 + 4×1 + 2×2
    expect(f.inventario.valor).toBe(408); // 300 + 4×2 + 2×50
    // 408 MC no llega a una moneda de oro, que son 1000.
    expect(enMonedas(f.inventario.valor)).toBe('40 MP 8 MC');
    expect(f.inventario.dinero).toBe(2050);
  });

  it('un objeto que ya no está en el catálogo se marca, no se pierde', () => {
    const p = personajeVacio('con-reliquia');
    p.categorias = [{ categoria: 'Guerrero', nivel: 1 }];
    p.equipo.objetos = [{ objeto: 'Anillo del Nigromante', nota: 'De la partida pasada' }];
    const f = calcular(p, datos('', 'Guerrero'));

    expect(f.inventario.lineas).toHaveLength(1);
    expect(f.inventario.lineas[0].desconocido).toBe(true);
    expect(f.inventario.lineas[0].nota).toBe('De la partida pasada');
    expect(f.inventario.peso).toBe(0);
  });

  it('los yelmos protegen la cabeza, suman su requerimiento y penalizan la percepción', () => {
    const p = personajeVacio('con-yelmo');
    p.categorias = [{ categoria: 'Guerrero', nivel: 1 }];
    p.equipo.armadura = [{ armadura: 'Yelmo Cerrado' }];
    const conYelmos: DatosCalculo = {
      ...datos('', 'Guerrero'),
      armaduras: [
        ...(armadurasJson as Armadura[]),
        ...(yelmosJson as Yelmo[]).map(({ yelmo, ...resto }) => ({ ...resto, armadura: yelmo })),
      ],
    };
    const f = calcular(p, conYelmos);

    // Tabla de yelmos del Excel: FIL 5, CON 5, ENE 2, requerimiento 10. Va en su propia
    // casilla (Combate!C15): protege la cabeza (AY10), no el cuerpo (AY9).
    expect(f.combate.proteccion.TACabeza.FIL).toBe(5);
    expect(f.combate.proteccion.TACabeza.ENE).toBe(2);
    expect(f.combate.proteccion.TA.FIL).toBe(0);
    expect(f.combate.proteccion.requisito).toBe(10);
    // Su tercera columna no es penalizador natural sino a la percepción (Principal!O36).
    expect(f.combate.proteccion.penalizadorNatural).toBe(0);
    expect(f.combate.proteccion.penalizadorPercepcion).toBeLessThan(0);
  });
});

describe('habilidades secundarias de la casa', () => {
  /** «Perspicacia» no está en ningún manual, pero la hoja de esa mesa la tiene. */
  const perspicacia: Secundaria = {
    secundaria: 'Perspicacia',
    grupo: 'Subterfugio',
    caracteristica: 'PER',
  };

  const conPerspicacia = (): DatosCalculo => {
    const base = datos('Humano', 'Guerrero');
    return {
      ...base,
      secundarias: [...base.secundarias, secundariaDeCatalogo(perspicacia)],
    };
  };

  it('una secundaria añadida se calcula como cualquier otra', () => {
    const p = personajeVacio('con-perspicacia');
    p.raza = 'Humano';
    p.categorias = [{ categoria: 'Guerrero', nivel: 1 }];
    p.caracteristicas = { AGI: 5, CON: 5, DES: 5, FUE: 5, INT: 5, PER: 10, POD: 5, VOL: 5 };
    p.pdInvertidos = { Perspicacia: 60 };
    const f = calcular(p, conPerspicacia());

    // 60 PD ÷ 3 (coste de Subterfugio del Guerrero) + 15 del bono de PER 10.
    const coste = Number(conPerspicacia().categoria?.costeSubterfugio ?? 0);
    expect(f.secundarias['Perspicacia'].valor).toBe(Math.trunc(60 / coste) + 15);
    // Y sus PD cuentan en el reparto, que si no el total no cuadraría.
    expect(f.pdGastados.secundarias).toBe(60);
  });

  it('sin desarrollar lleva el −30 igual que las del manual', () => {
    const p = personajeVacio('sin-desarrollar');
    p.raza = 'Humano';
    p.categorias = [{ categoria: 'Guerrero', nivel: 1 }];
    p.caracteristicas = { AGI: 5, CON: 5, DES: 5, FUE: 5, INT: 5, PER: 10, POD: 5, VOL: 5 };
    const f = calcular(p, conPerspicacia());
    expect(f.secundarias['Perspicacia'].valor).toBe(15 - 30);
  });

  it('marcarla como física la hace sufrir el penalizador de la armadura', () => {
    const p = personajeVacio('con-armadura');
    p.raza = 'Humano';
    p.categorias = [{ categoria: 'Guerrero', nivel: 1 }];
    p.caracteristicas = { AGI: 5, CON: 5, DES: 5, FUE: 5, INT: 5, PER: 10, POD: 5, VOL: 5 };
    p.equipo.armadura = [{ armadura: 'Completa' }];

    const base = datos('Humano', 'Guerrero');
    const fisica: DatosCalculo = {
      ...base,
      secundarias: [
        ...base.secundarias,
        secundariaDeCatalogo({ ...perspicacia, fisica: true }),
      ],
    };
    const sinMarcar = calcular(p, conPerspicacia());
    const marcada = calcular(p, fisica);
    const penalizador = marcada.combate.proteccion.penalizadorNatural;

    expect(penalizador).toBeLessThan(0);
    expect(marcada.secundarias['Perspicacia'].valor).toBe(
      sinMarcar.secundarias['Perspicacia'].valor + penalizador,
    );
  });

  it('si el catálogo viene vacío se usan las 51 de la hoja', () => {
    const p = personajeVacio('sin-catalogo');
    p.raza = 'Humano';
    p.categorias = [{ categoria: 'Guerrero', nivel: 1 }];
    const f = calcular(p, { ...datos('Humano', 'Guerrero'), secundarias: [] });
    expect(Object.keys(f.secundarias)).toHaveLength(51);
    expect(f.secundarias['Acrobacias']).toBeDefined();
  });
});
