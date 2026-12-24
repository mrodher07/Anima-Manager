import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as Puntero } from 'react';
import { listarImagenes, type ImagenInfo } from '../almacen/imagenes';
import type { CosaMapa } from '../datos/tipos';
import { actuando, type Combate, type Participante } from '../motor/combatePorTurnos';
import {
  COLORES_MARCA,
  ELEMENTOS_DE_SIEMPRE,
  MAPA_VACIO,
  alDiaConPlantillas,
  cambiarElemento,
  camino,
  casillaDesde,
  clave,
  colocacionInicial,
  columnasValidas,
  dentroDelMapa,
  describeDistancia,
  distancia,
  elementoEn,
  filasDe,
  moverElemento,
  nuevaCosa,
  quitarElemento,
  type Casilla,
  type CosaParaPoner,
  type Mapa,
} from '../motor/mapaBatalla';
import { nuevoId } from './estado';
import { Icono } from './Icono';
import { useImagen, useImagenes } from './imagenes';
import { trecho } from './combate/turno';
import { useEstampa } from './escena/estampa';
import { CaraDePeon } from './escena/Retrato';
import { FichaDeCosa } from './mapa/FichaDeCosa';
import { MandosMapa, type Modo } from './mapa/MandosMapa';
import { ObjetoMapa } from './mapa/ObjetoMapa';
import { useEstilo } from './temas';

interface Props {
  combate: Combate;
  campanaId: string | null;
  /** El máster: mueve todo, tapa, marca y pone cosas. */
  editable: boolean;
  /** De quién es la pantalla, para marcar cuál es la suya. */
  personajeId?: string;
  onCambiar?: (cambio: (c: Combate) => Combate) => void;
  /**
   * Un jugador moviendo su propia ficha. No escribe el combate —no puede— sino que apunta a
   * dónde se ha ido y el máster lo recoge.
   */
  onMoverMiFicha?: (destino: Casilla, desde: Casilla | undefined) => void;
  /** Las cosas propias de la mesa, para ponerlas y enseñar su ficha. */
  cosasPropias?: CosaMapa[];
  /**
   * El combate de un personaje: el mapa llena su hueco, se recorre arrastrando, se centra en la
   * pelea y se elige rival tocándolo.
   */
  escena?: {
    rivalId?: string;
    onElegir: (id: string) => void;
    /** Lo que acaba de pasarle a alguien, encima de su ficha: «−76». */
    golpe?: { id: string; texto: string };
  };
}

const enCasilla = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties;

/** Lo que mide como poco una casilla en el combate de un personaje. Más pequeña no se acierta. */
const CASILLA_MINIMA = 26;

const PASOS: Record<string, Casilla> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/** Lo pintado en un trazo. Se enseña mientras dura y se guarda al soltar. */
interface Borrador {
  niebla: string[];
  marcas: Record<string, string>;
}

/** El campo de batalla: un fondo, una cuadrícula, lo que hay en el suelo y quién está dónde. */
export function MapaBatalla({
  combate,
  campanaId,
  editable,
  personajeId,
  onCambiar,
  onMoverMiFicha,
  cosasPropias = [],
  escena,
}: Props) {
  const mapa: Mapa = combate.mapa ?? MAPA_VACIO;
  const fondo = useImagen(mapa.imagenId);
  const estilo = useEstilo();
  // En Viñetas, quien juega ve el mapa a tinta. El máster, que pinta encima, siempre el suyo.
  const aTinta = useEstampa(escena && estilo === 'vinetas' ? mapa.imagenId : null, 'tinta-mapa');
  const suelo = aTinta
    ? { url: aTinta.url, clase: aTinta.hecha ? 'fondo' : 'fondo cruda' }
    : fondo && { url: fondo.url, clase: 'fondo' };
  const [galeria, setGaleria] = useState<ImagenInfo[]>([]);
  const [modo, setModo] = useState<Modo>('mover');
  const [color, setColor] = useState<string>(COLORES_MARCA[0].id);
  const [cosa, setCosa] = useState<CosaParaPoner>(ELEMENTOS_DE_SIEMPRE[0]);
  const [tamano, setTamano] = useState({ ancho: 1, alto: 1 });
  /** La ficha o la cosa que se está arrastrando. */
  const [cogido, setCogido] = useState<{ que: 'ficha' | 'cosa'; id: string } | null>(null);
  /** Por dónde va el dedo, para enseñar cuánto lleva recorrido. */
  const [encima, setEncima] = useState<Casilla | null>(null);
  /** La cosa cuya ficha se está mirando. */
  const [mirando, setMirando] = useState<string | null>(null);
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [pintando, setPintando] = useState(false);
  /** Qué se decidió al empezar el trazo: pintar o borrar. */
  const pone = useRef(true);
  const ultimaPintada = useRef<Casilla | null>(null);
  /** El mismo borrador, sin esperar a que se repinte: el dedo se puede levantar antes. */
  const trazo = useRef<Borrador | null>(null);
  const tablero = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  /**
   * Con las casillas grandes, que en un móvil no se aciertan de otro modo. Se recorre con el dedo.
   * En el combate de un personaje es al revés: ya son grandes, y esto lo enseña entero.
   */
  const [ampliado, setAmpliado] = useState(false);

  const medidas = mapa.medidas ?? (fondo?.anchura ? fondo : undefined);
  const columnas = columnasValidas(mapa.columnas);
  const filas = filasDe(columnas, medidas?.anchura, medidas?.altura);
  /** Mientras no se sepa lo que mide el fondo, no se puede decir que nadie se salga de él. */
  const medido = !mapa.imagenId || Boolean(medidas);
  const niebla = borrador?.niebla ?? mapa.niebla ?? [];
  const marcas = borrador?.marcas ?? mapa.marcas ?? {};
  const elementos = mapa.elementos ?? [];
  const enPie = combate.participantes.filter((p) => p.activo);
  const leToca = actuando(combate);

  /*
   * Los retratos salen del combate y no de las fichas: la pantalla de un jugador no tiene las
   * de los demás. Quien no tenga retrato se queda con sus dos letras.
   */
  const dibujos = useImagenes([
    // En la pantalla de un jugador, cada estilo prepara las caras a su manera.
    ...(escena ? [] : combate.participantes.map((p) => p.retratoId)),
    ...elementos.map((e) => e.imagenId),
    // Las de la paleta, sólo para quien la ve.
    ...(editable ? cosasPropias.map((c) => c.imagenId) : []),
  ]);

  useEffect(() => {
    if (editable) void listarImagenes(campanaId).then(setGaleria);
  }, [campanaId, editable]);

  const cambiarMapa = (cambios: Partial<Mapa>) =>
    onCambiar?.((c) => ({ ...c, mapa: { ...(c.mapa ?? MAPA_VACIO), ...cambios } }));

  // ── Lo que el mapa del máster arregla solo ──────────────────────────────

  useEffect(() => {
    if (!editable || !mapa.imagenId || mapa.medidas || !fondo?.anchura) return;
    cambiarMapa({ medidas: { anchura: fondo.anchura, altura: fondo.altura } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editable, mapa.imagenId, mapa.medidas, fondo]);

  /*
   * A quien no tiene sitio se le coloca —jugadores a la izquierda, enemigos a la derecha— y a
   * quien se ha quedado fuera al quitar casillas se le mete dentro. Después se respeta donde
   * estén.
   */
  useEffect(() => {
    if (!editable || !onCambiar || !medido) return;
    const seSale = (p: Participante) => (p.x ?? 0) >= columnas || (p.y ?? 0) >= filas;
    if (!enPie.some((p) => p.x === undefined || p.y === undefined || seSale(p))) return;
    onCambiar((c) => {
      const dentro = c.participantes.map((p) =>
        p.activo && seSale(p) ? { ...p, x: Math.min(p.x ?? 0, columnas - 1), y: Math.min(p.y ?? 0, filas - 1) } : p);
      const puestas = colocacionInicial(dentro.filter((p) => p.activo), columnas, filas);
      return { ...c, participantes: dentro.map((p) => ({ ...p, ...puestas.get(p.id) })) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enPie.length, columnas, filas, editable, medido]);

  /*
   * Con las cosas, lo mismo. Y si el máster corrige una en Contenido propio —otra imagen,
   * otra Entereza—, las que ya están puestas se corrigen solas.
   */
  useEffect(() => {
    if (!editable || !medido || !mapa.elementos?.length) return;
    const metidos = dentroDelMapa(mapa.elementos, columnas, filas);
    const alDia = cosasPropias.length > 0 ? alDiaConPlantillas(metidos, cosasPropias) : metidos;
    if (alDia !== mapa.elementos) cambiarMapa({ elementos: alDia });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa.elementos, columnas, filas, cosasPropias, editable, medido]);

  // ── Mover ─────────────────────────────────────────────────────────────────

  const casillaDelPuntero = (e: { clientX: number; clientY: number }): Casilla | null => {
    const caja = tablero.current?.getBoundingClientRect();
    if (!caja || caja.width === 0) return null;
    return casillaDesde((e.clientX - caja.left) / caja.width, (e.clientY - caja.top) / caja.height, columnas, filas);
  };

  const moverFicha = (id: string, sitio: Casilla) => {
    const quien = combate.participantes.find((p) => p.id === id);
    if (!quien || (quien.x === sitio.x && quien.y === sitio.y)) return;
    if (editable) {
      onCambiar?.((c) => ({ ...c, participantes: c.participantes.map((p) => (p.id === id ? { ...p, ...sitio } : p)) }));
    } else {
      onMoverMiFicha?.(sitio, quien.x !== undefined && quien.y !== undefined ? { x: quien.x, y: quien.y } : undefined);
    }
  };

  const moverCosa = (id: string, sitio: Casilla) =>
    cambiarMapa({ elementos: dentroDelMapa(moverElemento(elementos, id, sitio), columnas, filas) });

  const coger = (e: Puntero<HTMLElement>, que: 'ficha' | 'cosa', id: string, desde: Casilla) => {
    e.stopPropagation();
    // El dedo se sale de la ficha siempre: con la captura no se pierde el arrastre.
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setCogido({ que, id });
    setEncima(desde);
  };

  const dejar = () => { setCogido(null); setEncima(null); };

  const alSoltar = (e: Puntero) => {
    if (!cogido) return;
    const sitio = casillaDelPuntero(e);
    if (sitio && cogido.que === 'ficha') moverFicha(cogido.id, sitio);
    if (sitio && cogido.que === 'cosa') {
      const antes = elementos.find((x) => x.id === cogido.id);
      // Soltarla donde estaba es señalarla para preguntar qué es.
      if (antes?.x === sitio.x && antes.y === sitio.y) setMirando(mirando === cogido.id ? null : cogido.id);
      else moverCosa(cogido.id, sitio);
    }
    dejar();
  };

  const alMover = (e: Puntero) => {
    if (!cogido) return;
    const c = casillaDelPuntero(e);
    // Sólo se repinta cuando cambia de casilla, no en cada píxel.
    if (c && (c.x !== encima?.x || c.y !== encima?.y)) setEncima(c);
  };

  /** Con el teclado, de casilla en casilla. */
  const conFlechas = (e: KeyboardEvent, desde: Casilla, mover: (c: Casilla) => void) => {
    const d = PASOS[e.key];
    if (!d) return;
    e.preventDefault();
    mover({
      x: Math.max(0, Math.min(columnas - 1, desde.x + d.x)),
      y: Math.max(0, Math.min(filas - 1, desde.y + d.y)),
    });
  };

  // ── Pintar niebla y marcas ────────────────────────────────────────────────

  /**
   * Pinta lo recorrido desde la última casilla, sobre un borrador. Guardar en cada paso atasca
   * el hilo principal, el navegador empieza a juntar avisos y el trazo sale con huecos: por
   * eso no se escribe hasta soltar, y por eso se rellena el tramo entre una casilla y otra.
   */
  const pintar = (e: { clientX: number; clientY: number }) => {
    const c = casillaDelPuntero(e);
    const desde = ultimaPintada.current;
    if (!c || (c.x === desde?.x && c.y === desde.y)) return;
    ultimaPintada.current = c;
    const tramo = (desde ? camino(desde, c) : [c]).map((x) => clave(x.x, x.y));
    const b = trazo.current ?? { niebla: mapa.niebla ?? [], marcas: mapa.marcas ?? {} };
    if (modo === 'niebla') {
      const resto = b.niebla.filter((k) => !tramo.includes(k));
      trazo.current = { ...b, niebla: pone.current ? [...resto, ...tramo] : resto };
    } else {
      const nuevas = { ...b.marcas };
      for (const k of tramo) {
        if (pone.current) nuevas[k] = color;
        else delete nuevas[k];
      }
      trazo.current = { ...b, marcas: nuevas };
    }
    setBorrador(trazo.current);
  };

  const empezarTrazo = (e: Puntero) => {
    const c = casillaDelPuntero(e);
    if (!c) return;
    // Lo que haga la primera casilla lo hace el trazo entero: si alternara, arrastrar sobre
    // casillas mezcladas invertiría cada una en vez de pintarlas todas.
    const k = clave(c.x, c.y);
    pone.current = modo === 'niebla' ? !niebla.includes(k) : marcas[k] !== color;
    ultimaPintada.current = null;
    trazo.current = null;
    setPintando(true);
    pintar(e);
  };

  /*
   * El trazo se escucha en la ventana, no en el tablero: al repintar la primera casilla se
   * pierde la captura del puntero y no llegaría ni un movimiento más.
   */
  useEffect(() => {
    if (!pintando) return;
    const terminar = () => {
      setPintando(false);
      if (trazo.current) cambiarMapa(trazo.current);
      trazo.current = null;
      setBorrador(null);
    };
    window.addEventListener('pointermove', pintar);
    window.addEventListener('pointerup', terminar);
    window.addEventListener('pointercancel', terminar);
    return () => {
      window.removeEventListener('pointermove', pintar);
      window.removeEventListener('pointerup', terminar);
      window.removeEventListener('pointercancel', terminar);
    };
  });

  /** Pone lo elegido, o quita lo que hubiera: el mismo gesto para las dos cosas. */
  const ponerCosa = (e: Puntero) => {
    const c = casillaDelPuntero(e);
    if (!c) return;
    const ya = elementoEn(elementos, c.x, c.y);
    cambiarMapa({
      elementos: ya
        ? quitarElemento(elementos, ya.id)
        : [...elementos, nuevaCosa(nuevoId(), cosa, c, tamano, columnas, filas)],
    });
  };

  // ── Lo que se ve ──────────────────────────────────────────────────────────

  const tapada = (x?: number, y?: number) => x !== undefined && y !== undefined && niebla.includes(clave(x, y));
  const esMia = (p: Participante) => p.tipo === 'personaje' && p.refId === personajeId;
  const puedoMoverla = (p: Participante) => (editable ? modo === 'mover' : Boolean(onMoverMiFicha) && esMia(p));

  const cogida = cogido?.que === 'ficha' ? combate.participantes.find((p) => p.id === cogido.id) : undefined;
  const origen = cogida?.x !== undefined && cogida.y !== undefined ? { x: cogida.x, y: cogida.y } : undefined;
  const rastro = origen && encima ? camino(origen, encima) : [];

  const clases = [
    'tablero',
    editable ? `del-master modo-${modo}` : '',
  ].filter(Boolean).join(' ');

  const mirada = elementos.find((x) => x.id === mirando);

  // ── Como escenario del combate ────────────────────────────────────────────

  const yo = escena && enPie.find(esMia);
  const enSuSitio = (p: Participante | undefined): p is Participante & Casilla =>
    p?.x !== undefined && p.y !== undefined && (esMia(p) || !tapada(p.x, p.y));
  const rival = escena && enPie.find((p) => p.id === escena.rivalId && p.id !== yo?.id);
  const pelea = enSuSitio(yo) && enSuSitio(rival) ? { yo, rival } : undefined;
  const golpeado = escena?.golpe && enPie.find((p) => p.id === escena.golpe!.id);

  /*
   * Lo que se mira es la pelea: el punto medio entre el rival y uno, con el mapa llenando la
   * pantalla o, si no caben los dos, alejado lo justo para que quepan. Se vuelve a colocar cuando
   * cambian de casilla, cambia el rival o cambia el hueco, no en cada pintado: quien haya
   * arrastrado el mapa para ver otra cosa no lo quiere de vuelta a cada tirada.
   */
  const foco = pelea
    ? { x: (pelea.yo.x + pelea.rival.x + 1) / 2, y: (pelea.yo.y + pelea.rival.y + 1) / 2 }
    : { x: (yo?.x ?? columnas / 2 - 0.5) + 0.5, y: (yo?.y ?? filas / 2 - 0.5) + 0.5 };
  const separados = pelea
    ? { x: Math.abs(pelea.yo.x - pelea.rival.x) + 2, y: Math.abs(pelea.yo.y - pelea.rival.y) + 2 }
    : { x: 1, y: 1 };
  const encuadre = [foco.x, foco.y, separados.x, separados.y, columnas, filas, ampliado].join();
  const centrado = useRef(false);
  useLayoutEffect(() => {
    const m = marco.current;
    const t = tablero.current;
    if (!escena || !m || !t || cogido) return;
    const colocar = (suave: boolean) => {
      // Lo que tapan las cosas que van encima es el relleno del marco.
      const { paddingTop, paddingBottom, fontSize } = getComputedStyle(m);
      const arriba = parseFloat(paddingTop) || 0;
      const libre = m.clientHeight - arriba - (parseFloat(paddingBottom) || 0);
      const cubre = Math.max(m.clientWidth / columnas, m.clientHeight / filas);
      const caben = Math.min(m.clientWidth / separados.x, libre / separados.y);
      const lado = ampliado
        ? Math.min((m.clientWidth - 16) / columnas, (libre - 16) / filas)
        : Math.max(CASILLA_MINIMA, Math.min(cubre, caben, parseFloat(fontSize) * 8.5));
      t.style.setProperty('--casilla', `${lado}px`);
      m.scrollTo({
        left: t.offsetLeft + foco.x * lado - m.clientWidth / 2,
        top: t.offsetTop + foco.y * lado - (arriba + libre / 2),
        behavior: suave ? 'smooth' : 'instant',
      });
    };
    colocar(centrado.current);
    centrado.current = true;
    const ojo = new ResizeObserver(() => colocar(false));
    ojo.observe(m);
    return () => ojo.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(escena), encuadre]);

  // Lo que se le ha quitado se lee entero aunque quien lo reciba esté pegado al borde.
  const letrero = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const [m, l] = [marco.current, letrero.current];
    const casilla = l?.parentElement;
    if (!m || !l || !casilla) return;
    const [hueco, sitio] = [m.getBoundingClientRect(), casilla.getBoundingClientRect()];
    // Lo que ocupa, sin contar que esté entrando a saltos: la mitad, y un poco de aire.
    const mitad = l.offsetWidth / 2 + 8;
    const centro = sitio.left + sitio.width / 2;
    const corre = Math.max(0, hueco.left + mitad - centro) - Math.max(0, centro + mitad - hueco.right);
    l.style.setProperty('--corre', `${corre}px`);
  }, [escena?.golpe?.texto, golpeado?.x, golpeado?.y]);

  /** Con el ratón, el mapa se coge y se arrastra. Con el dedo ya lo hace el navegador. */
  const arrastrarMapa = (e: Puntero<HTMLDivElement>) => {
    const m = marco.current;
    if (!escena || !m || e.pointerType !== 'mouse' || e.button !== 0) return;
    const [x, y, izquierda, arriba] = [e.clientX, e.clientY, m.scrollLeft, m.scrollTop];
    const mover = (ev: PointerEvent) => {
      m.scrollLeft = izquierda - (ev.clientX - x);
      m.scrollTop = arriba - (ev.clientY - y);
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', soltar);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', soltar);
  };

  // Al ampliar, se empieza por la ficha de uno; en la mesa del máster, por quien actúa.
  useLayoutEffect(() => {
    const m = marco.current;
    if (!ampliado || !m || escena) return;
    const quien = enPie.find(esMia) ?? leToca;
    const lado = m.scrollWidth / columnas;
    m.scrollLeft = ((quien?.x ?? columnas / 2) + 0.5) * lado - m.clientWidth / 2;
    m.scrollTop = ((quien?.y ?? filas / 2) + 0.5) * lado - m.clientHeight / 2;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ampliado]);

  return (
    <div className={`mapa-batalla${escena ? ' en-escena' : ''}${escena && ampliado ? ' entero' : ''}`}>
      {/* Lo que asoma alrededor cuando el mapa no llega a los bordes. */}
      {escena && suelo && <img src={suelo.url} alt="" className="lejos" draggable={false} />}
      {editable && (
        <MandosMapa
          mapa={mapa}
          filas={filas}
          modo={modo}
          onModo={setModo}
          color={color}
          onColor={setColor}
          cosa={cosa}
          onCosa={setCosa}
          tamano={tamano}
          onTamano={setTamano}
          imagenes={galeria}
          dibujos={dibujos}
          cosasPropias={cosasPropias}
          onCambiar={cambiarMapa}
          onQuitar={() => onCambiar?.((c) => ({ ...c, mapa: undefined }))}
        />
      )}

      <div
        ref={marco}
        className={ampliado && !escena ? 'marco-tablero ampliado' : 'marco-tablero'}
        onPointerDown={arrastrarMapa}
      >
        <div
          ref={tablero}
          className={clases}
          style={{ '--columnas': columnas, '--filas': filas } as CSSProperties}
          onPointerDown={(e) => {
            if (!editable || modo === 'mover') return;
            if (modo === 'cosas') ponerCosa(e);
            else empezarTrazo(e);
          }}
          onPointerMove={alMover}
          onPointerUp={alSoltar}
          onPointerCancel={dejar}
        >
          {/* Sin `draggable={false}`, el navegador arranca su propio gesto de arrastrar imágenes
              y corta el trazo. */}
          {suelo && <img src={suelo.url} alt="" className={suelo.clase} draggable={false} />}
          <div className="cuadricula" aria-hidden="true" />

          {/* Las marcas debajo de todo lo demás: son el suelo, no un objeto. */}
          {Object.entries(marcas).map(([k, c]) => {
            const [x, y] = k.split(',').map(Number);
            const css = COLORES_MARCA.find((m) => m.id === c)?.css;
            if (!css || x >= columnas || y >= filas) return null;
            return <i key={k} className="casilla marcada" style={{ ...enCasilla(x, y), background: css }} />;
          })}

          {niebla.map((k) => {
            const [x, y] = k.split(',').map(Number);
            if (x >= columnas || y >= filas) return null;
            return <i key={k} className="casilla niebla" style={enCasilla(x, y)} />;
          })}

          {/* Las cosas van debajo de las fichas: un barril no puede tapar a quien le toca. */}
          {elementos.map((e) => {
            if (!editable && tapada(e.x, e.y)) return null;
            const dibujo = e.imagenId ? dibujos.get(e.imagenId)?.url : undefined;
            const sitio = { x: e.x, y: e.y };
            return (
              <button
                key={e.id}
                type="button"
                className={[
                  'cosa',
                  cogido?.id === e.id ? 'cogida' : '',
                  editable && tapada(e.x, e.y) ? 'bajo-niebla' : '',
                  e.roto ? 'rota' : '',
                  mirando === e.id ? 'mirada' : '',
                ].filter(Boolean).join(' ')}
                style={{
                  ...enCasilla(e.x, e.y),
                  '--ancho': Math.max(1, e.ancho ?? 1),
                  '--alto': Math.max(1, e.alto ?? 1),
                } as CSSProperties}
                aria-label={`${e.nombre}${e.roto ? ', rota' : ''}`}
                onClick={() => { if (!editable) setMirando(mirando === e.id ? null : e.id); }}
                onPointerDown={(ev) => { if (editable && modo === 'mover') coger(ev, 'cosa', e.id, sitio); }}
                onKeyDown={(ev) => {
                  if (!editable) return;
                  if (ev.key === 'Enter') setMirando(mirando === e.id ? null : e.id);
                  if (ev.key === 'Delete') cambiarMapa({ elementos: quitarElemento(elementos, e.id) });
                  conFlechas(ev, sitio, (c) => moverCosa(e.id, c));
                }}
              >
                {dibujo
                  ? <img src={dibujo} alt="" draggable={false} />
                  : <ObjetoMapa icono={e.icono} />}
                <span className="nombre">{e.nombre}</span>
              </button>
            );
          })}

          {rastro.map((c, i) => <i key={i} className="casilla rastro" style={enCasilla(c.x, c.y)} />)}

          {pelea && !cogido && (
            <svg className="mira" viewBox={`0 0 ${columnas} ${filas}`} preserveAspectRatio="none" aria-hidden="true">
              {['filo', undefined].map((clase, i) => (
                <line
                  key={i}
                  className={clase}
                  x1={pelea.yo.x + 0.5}
                  y1={pelea.yo.y + 0.5}
                  x2={pelea.rival.x + 0.5}
                  y2={pelea.rival.y + 0.5}
                />
              ))}
            </svg>
          )}

          {enPie.map((p) => {
            if (p.x === undefined || p.y === undefined) return null;
            // Bajo la niebla no hay nadie para quien no la levanta. Tu propia ficha sí: saber
            // dónde estás tú no es algo que el máster esté escondiendo.
            if (!editable && !esMia(p) && tapada(p.x, p.y)) return null;
            const mueve = puedoMoverla(p);
            const retrato = p.retratoId ? dibujos.get(p.retratoId)?.url : undefined;
            const sitio = { x: p.x, y: p.y };
            const elegible = Boolean(escena) && !esMia(p);
            const elegida = elegible && p.id === rival?.id;
            return (
              <button
                key={p.id}
                type="button"
                className={[
                  'peon',
                  p.tipo,
                  leToca?.id === p.id ? 'actua' : '',
                  esMia(p) ? 'mio' : '',
                  mueve ? 'se-mueve' : '',
                  elegible ? 'elegible' : '',
                  elegida ? 'elegida' : '',
                  cogido?.id === p.id ? 'cogida' : '',
                  editable && tapada(p.x, p.y) ? 'bajo-niebla' : '',
                ].filter(Boolean).join(' ')}
                style={enCasilla(p.x, p.y)}
                aria-label={`${p.nombre}, casilla ${p.x + 1}, ${p.y + 1}${leToca?.id === p.id ? ', le toca' : ''}`}
                aria-pressed={elegible ? elegida : undefined}
                onClick={elegible ? () => escena?.onElegir(p.id) : undefined}
                onPointerDown={(e) => { if (mueve) coger(e, 'ficha', p.id, sitio); }}
                onKeyDown={(e) => { if (editable) conFlechas(e, sitio, (c) => moverFicha(p.id, c)); }}
              >
                {escena ? <CaraDePeon id={p.retratoId} nombre={p.nombre} /> : retrato
                  ? <img src={retrato} alt="" draggable={false} />
                  : <span className="iniciales">{p.nombre.slice(0, 2)}</span>}
                <span className="nombre">{p.nombre}</span>
              </button>
            );
          })}

          {pelea && !cogido && (
            <span
              className="casilla trecho"
              style={enCasilla((pelea.yo.x + pelea.rival.x) / 2, (pelea.yo.y + pelea.rival.y) / 2)}
            >
              <span>{trecho(distancia(pelea.yo, pelea.rival), mapa.metrosPorCasilla)}</span>
            </span>
          )}

          {golpeado?.x !== undefined && golpeado.y !== undefined && (
            <span key={escena!.golpe!.texto} className="casilla golpeado" style={enCasilla(golpeado.x, golpeado.y)}>
              <strong ref={letrero}>{escena!.golpe!.texto}</strong>
            </span>
          )}

          {origen && encima && (
            <span className="casilla recorrido" style={enCasilla(encima.x, encima.y)} role="status">
              <span>{describeDistancia(distancia(origen, encima), mapa.metrosPorCasilla)}</span>
            </span>
          )}
        </div>
      </div>
      {escena ? (
        <button
          type="button"
          className="accion solo-icono ampliar"
          aria-pressed={ampliado}
          aria-label={ampliado ? 'Volver a la pelea' : 'Ver el mapa entero'}
          title={ampliado ? 'Volver a la pelea' : 'Ver el mapa entero'}
          onClick={() => setAmpliado(!ampliado)}
        >
          <Icono nombre={ampliado ? 'blanco' : 'mapa'} />
        </button>
      ) : (
        <button type="button" className="accion callada ampliar" aria-pressed={ampliado} onClick={() => setAmpliado(!ampliado)}>
          <Icono nombre="ampliar" /> {ampliado ? 'Ver el mapa entero' : 'Ampliar el mapa'}
        </button>
      )}

      {/* Bajo la niebla tampoco se puede leer: sería decir qué hay ahí. */}
      {mirada && (editable || !tapada(mirada.x, mirada.y)) && (
        <FichaDeCosa
          elemento={mirada}
          plantilla={mirada.plantilla ? cosasPropias.find((c) => c.cosa === mirada.plantilla) : undefined}
          dibujo={mirada.imagenId ? dibujos.get(mirada.imagenId)?.url : undefined}
          editable={editable}
          onCambiar={(cambios) => cambiarMapa({ elementos: cambiarElemento(elementos, mirada.id, cambios) })}
          onQuitar={() => { cambiarMapa({ elementos: quitarElemento(elementos, mirada.id) }); setMirando(null); }}
          onCerrar={() => setMirando(null)}
        />
      )}
    </div>
  );
}
