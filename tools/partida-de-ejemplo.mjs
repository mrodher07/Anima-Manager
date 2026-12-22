/**
 * Una partida de mentira con un poco de todo: cuatro personajes de categorías distintas, uno
 * suelto fuera de la campaña, bestiario, un combate a medias con su mapa, un registro de
 * tiradas, diario, reglas caseras y contenido propio.
 *
 * Sirve para enseñar las pantallas llenas (`tools/fotos.mjs`) y para comprobar que nada se
 * descoloca con datos de verdad. No lleva nada que no salga de los catálogos.
 */

const AHORA = Date.parse('2026-12-20T20:15:00Z');
const hace = (min) => new Date(AHORA - min * 60000).toISOString();

const ficha = (id, datos) => ({
  id,
  propietario: null,
  campanaId: 'abel',
  actualizadoEn: hace(5),
  nombre: '',
  raza: '',
  categorias: [{ categoria: '', nivel: 1 }],
  caracteristicas: {},
  pdInvertidos: {},
  habilidadesNaturales: [],
  bonificadorNatural: {},
  ventajas: [],
  desventajas: [],
  conjuros: [],
  poderesPsiquicos: [],
  bonosEspeciales: {},
  equipo: { armadura: [], armas: [] },
  estado: {},
  manuales: {},
  trasfondo: {},
  ...datos,
  ki: { habilidades: [], limites: [], tecnicas: [], artesMarciales: [], ...(datos.ki ?? {}) },
});

const personajes = [
  ficha('meir', {
    nombre: 'Meirmeister',
    jugador: 'Miguel',
    sexo: 'Hombre',
    retratoId: 'img-meir',
    raza: 'Jayán',
    categorias: [{ categoria: 'Paladín Oscuro (RD)', nivel: 1 }],
    caracteristicas: { AGI: 10, CON: 8, DES: 10, FUE: 10, INT: 4, PER: 5, POD: 4, VOL: 6 },
    pdInvertidos: { HAtaque: 150, HParada: 110, LlevarArmadura: 40, Acrobacias: 30, Atletismo: 20, Intimidar: 50 },
    habilidadesNaturales: ['Acrobacias', 'Atletismo', 'Intimidar', 'Advertir', 'Frialdad'],
    bonosEspeciales: { Intimidar: 15, Montar: 20, Nadar: 30, Pilotar: 15, Comercio: 10, LlevarArmadura: 5 },
    ventajas: ['Reflejos rápidos (2)'],
    desventajas: ['Endeble'],
    experiencia: 59,
    ki: { arsMagnus: ['Berserker'] },
    equipo: {
      armadura: [{ armadura: 'Piezas' }, { armadura: 'Capucha de Malla' }],
      armas: [{ arma: 'Hacha a dos manos', aDosManos: true, conocimiento: 'Conocida', escala: 'Enorme' }],
      objetos: [{ objeto: 'Capa', cantidad: 1 }, { objeto: 'Cinturón', cantidad: 1 }],
      dinero: { MO: 0, MP: 12, MC: 36 },
    },
    estado: { pvActuales: 82, cansancioActual: 9 },
    trasfondo: {
      personalidad: 'Carácter fuerte y serio, por el incidente de su pueblo.',
      motivacion: 'Volver a ver a su hermano y vivir tranquilo con él.',
      historia: 'Tras el incidente de Venta Nueva huyó con su hermano y se hizo mercenario para mantenerlos a los dos.',
    },
    notas: 'Le debe un favor al capitán de la guardia de Du’Lucar.',
  }),
  ficha('nerea', {
    nombre: 'Nerea de Alberia',
    jugador: 'Laura',
    sexo: 'Mujer',
    retratoId: 'img-nerea',
    raza: 'Sylvain',
    categorias: [{ categoria: 'Hechicero', nivel: 3 }],
    caracteristicas: { AGI: 6, CON: 5, DES: 8, FUE: 4, INT: 9, PER: 7, POD: 10, VOL: 8 },
    pdInvertidos: { Zeon: 150, ACT: 200, ProyeccionMagica: 120, HEsquiva: 60, NivelMagia: 50, 'Valoración Mágica': 60, Ocultismo: 40, Advertir: 30, Historia: 20 },
    habilidadesNaturales: ['Valoración Mágica', 'Ocultismo', 'Advertir'],
    ventajas: ['Don'],
    conjuros: ['Crear luz', 'Imbuir calma', 'Flash cegador', 'Escudo de luz', 'Percibir', 'Armadura de luz', 'Descarga de luz'],
    equipo: { armadura: [{ armadura: 'Gabardina' }], armas: [{ arma: 'Vara', conocimiento: 'Conocida' }], dinero: { MO: 3, MP: 40, MC: 0 } },
    estado: { zeonActual: 310 },
    experiencia: 240,
  }),
  ficha('ryo', {
    nombre: 'Ryo Tanaka',
    jugador: 'Dani',
    sexo: 'Hombre',
    retratoId: 'img-ryo',
    raza: 'Humano',
    categorias: [{ categoria: 'Tao', nivel: 2 }],
    caracteristicas: { AGI: 9, CON: 7, DES: 9, FUE: 7, INT: 5, PER: 7, POD: 7, VOL: 8 },
    pdInvertidos: { HAtaque: 120, HEsquiva: 130, CM: 40, Acrobacias: 40, Atletismo: 30, Advertir: 40, Sigilo: 30 },
    habilidadesNaturales: ['Acrobacias', 'Advertir'],
    ki: { habilidades: ['Uso del Ki', 'Control del Ki', 'Detección del Ki'], artesMarciales: ['Kung Fu (Base)', 'Tai Chi (Base)'] },
    equipo: { armadura: [], armas: [{ arma: 'Vara', aDosManos: true, conocimiento: 'Conocida' }] },
    estado: { cansancioActual: 5 },
    experiencia: 130,
  }),
  ficha('isolde', {
    nombre: 'Isolde Vann',
    jugador: 'Marta',
    sexo: 'Mujer',
    raza: 'Humano',
    categorias: [{ categoria: 'Mentalista', nivel: 2 }],
    caracteristicas: { AGI: 6, CON: 5, DES: 7, FUE: 4, INT: 8, PER: 8, POD: 6, VOL: 10 },
    pdInvertidos: { CV: 60, ProyeccionPsiquica: 100, HEsquiva: 60, Frialdad: 60, Advertir: 40, Persuasión: 40 },
    ventajas: ['Acceso libre a dis. psiquicas'],
    poderesPsiquicos: ['Escudo psíquico', 'Comunicación mental', 'Lectura mental'],
    equipo: { armadura: [{ armadura: 'Cota de cuero' }], armas: [{ arma: 'Estoque', conocimiento: 'Conocida' }] },
    experiencia: 110,
  }),
  ficha('viejo', {
    nombre: 'Aldous, el del faro',
    campanaId: null,
    raza: 'Humano',
    categorias: [{ categoria: 'Explorador', nivel: 1 }],
    caracteristicas: { AGI: 6, CON: 7, DES: 7, FUE: 6, INT: 6, PER: 8, POD: 4, VOL: 6 },
    pdInvertidos: { HAtaque: 80, HParada: 80, Advertir: 60, Rastrear: 40 },
    actualizadoEn: hace(60 * 24 * 12),
  }),
];

const TA = (FIL, CON, PEN, CAL, ELE, FRI, ENE) => ({ FIL, CON, PEN, CAL, ELE, FRI, ENE });
const enemigo = (id, datos) => ({
  id, campanaId: 'abel', actualizadoEn: hace(90), nombre: id, puntosVida: 100, turno: 40, ataque: 90,
  defensa: 80, tipoDefensa: 'Esquiva', dano: 50, tipoDano: 'FIL', TA: TA(1, 1, 1, 0, 0, 0, 0), ...datos,
});

const enemigos = [
  enemigo('sabueso', { nombre: 'Sabueso Infernal', tipo: 'Nivel 3 · Entre Mundos, Fuego', imagenId: 'img-sabueso', puntosVida: 140, pvActuales: 95, turno: 85, ataque: 115, defensa: 110, dano: 60, tipoDano: 'CAL', TA: TA(2, 2, 2, 6, 2, 0, 0), notas: 'Aliento de fuego cada tres asaltos.' }),
  enemigo('bandido', { nombre: 'Bandido', tipo: 'Nivel 1 · Humano', puntosVida: 95, turno: 45, ataque: 80, defensa: 70, tipoDefensa: 'Parada', dano: 50, TA: TA(2, 1, 2, 1, 2, 1, 0) }),
  enemigo('jefa', { nombre: 'Verena, la jefa', tipo: 'Nivel 4 · Humana', imagenId: 'img-jefa', puntosVida: 155, turno: 70, ataque: 135, defensa: 125, tipoDefensa: 'Parada', dano: 80, TA: TA(4, 3, 3, 2, 3, 2, 0), notas: 'Quiere el sello, no la pelea: si la acorralan, negocia.' }),
];

const p = (id, tipo, refId, nombre, turnoBase, iniciativa, x, y, retratoId = null, activo = true) => ({
  id, tipo, refId, nombre, turnoBase, tirada: iniciativa === undefined ? undefined : iniciativa - turnoBase, iniciativa, activo, x, y, retratoId,
});

const combates = [
  {
    id: 'emboscada',
    campanaId: 'abel',
    actualizadoEn: hace(1),
    nombre: 'Emboscada en el puente',
    estado: 'enCurso',
    fase: 'actuando',
    asalto: 2,
    turnoDe: 'p1',
    empezadoEn: hace(12),
    participantes: [
      p('p4', 'enemigo', 'sabueso', 'Sabueso Infernal', 85, 171, 9, 4, 'img-sabueso'),
      p('p1', 'personaje', 'meir', 'Meirmeister', 55, 128, 4, 4, 'img-meir'),
      p('p2', 'personaje', 'nerea', 'Nerea de Alberia', 45, 97, 2, 6, 'img-nerea'),
      p('p5', 'enemigo', 'jefa', 'Verena, la jefa', 70, 92, 11, 6, 'img-jefa'),
      p('p3', 'personaje', 'ryo', 'Ryo Tanaka', 75, 88, 6, 2, 'img-ryo'),
      p('p6', 'enemigo', 'bandido', 'Bandido 1', 45, 61, 10, 2),
      p('p7', 'enemigo', 'bandido', 'Bandido 2', 45, 20, 12, 3, null, false),
    ],
    mapa: {
      imagenId: 'img-mapa',
      columnas: 16,
      metrosPorCasilla: 2,
      niebla: ['14,0', '15,0', '14,1', '15,1', '15,2', '14,2', '15,3'],
      marcas: { '8,4': '#c0392b', '8,5': '#c0392b' },
      elementos: [
        { id: 'e1', x: 7, y: 6, nombre: 'Barril', icono: '🛢️' },
        { id: 'e2', x: 3, y: 1, nombre: 'Carro', icono: '🛒', ancho: 2, alto: 1 },
      ],
    },
  },
  {
    id: 'posada',
    campanaId: 'abel',
    actualizadoEn: hace(60 * 24 * 7),
    nombre: 'Riña en la posada',
    estado: 'terminado',
    fase: 'actuando',
    asalto: 4,
    turnoDe: null,
    empezadoEn: hace(60 * 24 * 7 + 40),
    terminadoEn: hace(60 * 24 * 7),
    participantes: [
      p('q1', 'personaje', 'meir', 'Meirmeister', 55, 101),
      p('q2', 'enemigo', 'bandido', 'Bandido', 45, 77, undefined, undefined, null, false),
    ],
  },
];

const tirada = (min, autor, personajeId, texto, detalle, critico = false, extra = {}) => ({
  id: `t${min}`, campanaId: 'abel', personajeId, autor, actualizadoEn: hace(min), texto, detalle, critico, ...extra,
});

const tiradas = [
  tirada(1, 'Meirmeister', 'meir', 'Sabueso Infernal: Impacta: 40 % de 190 = 76 PV. ¡CRÍTICO de nivel 129!', 'Ataque 95 + 91 + 34 (abierta) = 220 · Defensa 110 + 22 = 132 · Resultado 88 − absorción 40 = margen 48', true),
  tirada(2, 'Nerea de Alberia', 'nerea', 'Valoración Mágica: 143', '88 + 55 · llega a Muy difícil (140)'),
  tirada(3, 'Ryo Tanaka', 'ryo', 'Iniciativa: 88', '75 de turno + 13', false, { combateId: 'emboscada', iniciativa: 88, asalto: 2 }),
  tirada(4, 'Meirmeister', 'meir', 'Iniciativa: 128', '55 de turno + 73', false, { combateId: 'emboscada', iniciativa: 128, asalto: 2 }),
  tirada(9, 'Isolde Vann', 'isolde', 'Frialdad: −22', '65 + 2, pifia de nivel 87', true),
  tirada(14, 'Nerea de Alberia', 'nerea', 'Advertir: 96', '41 + 55 · llega a Media (80)'),
];

const campanas = [
  {
    id: 'abel',
    propietario: null,
    actualizadoEn: hace(3),
    nombre: 'Las cenizas de Abel',
    descripcion: 'El Sacro Santo Imperio se parte en dos y alguien mueve los sellos antiguos.',
    paquetes: ['core-exxet', 'arcana-exxet', 'los-que-caminaron'],
    sistemaCombate: 'normal',
    herramientas: { combate: true, mapa: true },
    ajustes: { formulas: { umbralCritico: 'pvMaximos / 2' }, desactivadas: ['limiteCM'], creacion: { nivelInicial: 1, puntosCreacion: 4 } },
    notasSesion: [
      { id: 'n3', fecha: '2026-12-13', titulo: 'El puente de Du’Lucar', texto: 'La caravana no llegó. Encontramos el carro volcado y el sello partido en dos. Verena sabía nuestros nombres.' },
      { id: 'n2', fecha: '2026-12-06', titulo: 'La riña de la posada', texto: 'Meirmeister rompió la mesa y media barra. Nadie habló de los sellos, pero alguien salió por la puerta de atrás.' },
      { id: 'n1', fecha: '2026-11-29', titulo: 'Una carta sin firma', texto: 'Los cuatro reciben la misma carta, con la misma letra, en cuatro ciudades distintas.' },
    ],
    personalizados: {
      armas: [{ arma: 'Filo de ceniza', turno: -10, dano: 60, critico1: 'FIL', critico2: 'CAL', fuerza: 6, entereza: 14, rotura: 4, presencia: 40, tipoArma: 'Espadas', especial: 'Arde al contacto con sangre' }],
      cosasMapa: [{ cosa: 'Altar roto', descripcion: 'Zumba si alguien con el Don se acerca.', entereza: 30, presencia: 60 }],
    },
  },
  {
    id: 'sur',
    propietario: null,
    actualizadoEn: hace(60 * 24 * 30),
    nombre: 'Mareas del sur',
    paquetes: ['core-exxet'],
    ajustes: {},
    notasSesion: [],
  },
];

// ── Imágenes: dibujadas aquí mismo, para no llevar arte de nadie ──
const busto = (fondo, luz, tinta, forma) => `
<svg xmlns="http://www.w3.org/2000/svg" width="480" height="600" viewBox="0 0 480 600">
  <defs><radialGradient id="g" cx="50%" cy="34%" r="75%"><stop offset="0" stop-color="${luz}"/><stop offset="1" stop-color="${fondo}"/></radialGradient></defs>
  <rect width="480" height="600" fill="url(#g)"/>
  <circle cx="240" cy="210" r="150" fill="none" stroke="${tinta}" stroke-opacity=".28" stroke-width="2"/>
  <circle cx="240" cy="210" r="172" fill="none" stroke="${tinta}" stroke-opacity=".18" stroke-dasharray="3 14" stroke-width="6"/>
  ${forma(tinta)}
</svg>`;
const hombros = (t) => `<path d="M40 600c10-120 90-170 200-170s190 50 200 170z" fill="${t}"/><path d="M196 330h88v110c-20 26-68 26-88 0z" fill="${t}"/>`;
const imagenes = [
  { id: 'img-meir', tipo: 'retrato', nombre: 'Meirmeister', personajeId: 'meir', ancho: 480, alto: 600,
    svg: busto('#1d2430', '#6c7d92', '#0c1016', (t) => `${hombros(t)}<path d="M150 250c0-92 40-140 90-140s90 48 90 140-40 124-90 124-90-32-90-124z" fill="${t}"/><path d="M118 210l-26-92 60 44zM362 210l26-92-60 44z" fill="${t}"/><path d="M186 262h38M256 262h38" stroke="#c9d6e6" stroke-width="7"/>`) },
  { id: 'img-nerea', tipo: 'retrato', nombre: 'Nerea', personajeId: 'nerea', ancho: 480, alto: 600,
    svg: busto('#2b1f3a', '#a78fd0', '#150d20', (t) => `<path d="M120 600c-20-150-8-420 120-470 128 50 140 320 120 470z" fill="${t}"/><path d="M176 260c0-70 24-104 64-104s64 34 64 104-24 96-64 96-64-26-64-96z" fill="#cdbde6"/><path d="M176 260c10-60 40-80 64-96 24 16 54 36 64 96-20-34-40-48-64-52-24 4-44 18-64 52z" fill="${t}"/>`) },
  { id: 'img-ryo', tipo: 'retrato', nombre: 'Ryo', personajeId: 'ryo', ancho: 480, alto: 600,
    svg: busto('#4a1c18', '#d58a5c', '#210b09', (t) => `${hombros(t)}<path d="M160 240c0-80 34-118 80-118s80 38 80 118-34 118-80 118-80-38-80-118z" fill="${t}"/><path d="M150 214h180v26H150zM330 220l60 34-10 18-56-30z" fill="#e8c9a4"/>`) },
  { id: 'img-sabueso', tipo: 'enemigo', nombre: 'Sabueso Infernal', ancho: 480, alto: 480,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><rect width="480" height="480" fill="#2a0d08"/><circle cx="240" cy="240" r="190" fill="#7d2413"/><path d="M110 330l30-150-26-70 78 44h96l78-44-26 70 30 150-70 60h-120z" fill="#120504"/><path d="M178 232l40 16-34 14zM302 232l-40 16 34 14z" fill="#ffb347"/></svg>` },
  { id: 'img-jefa', tipo: 'retrato', nombre: 'Verena', ancho: 480, alto: 600,
    svg: busto('#16302c', '#7fb09f', '#081512', (t) => `${hombros(t)}<path d="M150 380c-20-160 20-270 90-270s110 110 90 270c-30 20-150 20-180 0z" fill="${t}"/><path d="M196 250c0-46 18-70 44-70s44 24 44 70-18 66-44 66-44-20-44-66z" fill="#cfe3da"/>`) },
  { id: 'img-mapa', tipo: 'mapa', nombre: 'El puente de Du’Lucar', descripcion: 'El río baja crecido.', ancho: 1600, alto: 900,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#5c6b45"/><path d="M700 0c60 200-40 300 20 480s-20 280 10 420h260c-40-160 40-260-10-440S1020 180 960 0z" fill="#3f6f86"/><path d="M745 0c55 210-35 310 18 480s-14 280 12 420" fill="none" stroke="#6fa3b8" stroke-width="10" stroke-opacity=".5"/><rect x="600" y="370" width="480" height="170" fill="#8a7a63"/><g stroke="#6d5f4c" stroke-width="5">${Array.from({ length: 12 }, (_, i) => `<path d="M${640 + i * 38} 370v170"/>`).join('')}</g><path d="M0 400h600v110H0zM1080 400h520v110h-520z" fill="#9b8a6c"/><g fill="#33472c">${[[90, 120], [230, 210], [420, 90], [130, 700], [330, 780], [1180, 130], [1330, 240], [1490, 120], [1230, 720], [1450, 790]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="62"/><circle cx="${x + 34}" cy="${y + 26}" r="44" fill="#40593a"/>`).join('')}</g></svg>` },
  { id: 'img-sello', tipo: 'objeto', nombre: 'El sello partido', descripcion: 'La mitad que quedó en el carro.', ancho: 800, alto: 800,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="#1b1a22"/><circle cx="400" cy="400" r="260" fill="#8d2f2a"/><circle cx="400" cy="400" r="210" fill="none" stroke="#e2c79a" stroke-width="10"/><path d="M400 190l40 170 170 40-170 40-40 170-40-170-170-40 170-40z" fill="#e2c79a"/><path d="M360 110l60 180-50 90 70 130-60 190" fill="none" stroke="#1b1a22" stroke-width="22"/></svg>` },
];

export const partida = { personajes, campanas, enemigos, combates, tiradas, imagenes, ahora: AHORA };
