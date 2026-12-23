import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { usaCombate, usaMapa, type Combate } from '../almacen/almacen';
import { PERSONALIZADOS_VACIOS, mezclarPersonalizados, trozosDelCatalogo } from '../datos/paquetes';
import { adelantar, traer } from '../datos/trozos';
import type { ContenidoPropio } from '../almacen/fichaComunidad';
import { actuando } from '../motor/combatePorTurnos';
import type { Reglamento } from '../motor/reglamento';
import { useCuenta, type Cuenta } from '../nube/cuenta';
import { ProveedorDialogos } from './Dialogos';
import { DialogoClave } from './DialogoClave';
import {
  campanaGuardada,
  fichasDe,
  guardarCampanaActiva,
  useCampanas,
  useContextoDeCalculo,
  usePersonajes,
} from './estado';
import { useCombateActivo } from './estadoCombate';
import { Icono, type NombreIcono } from './Icono';
import { LimiteError } from './LimiteError';
import { Menu } from './Menu';
import { ir, useRuta, vistaDe } from './ruta';
import { ESTILOS, EstiloActual, aplicarTema, guardarTema, temaDe, temaGuardado, temasDe } from './temas';
import { VistaPersonajes } from './VistaPersonajes';
import './estilos/index.css';

/*
 * La lista de personajes viene con el arranque, que es lo primero que se ve. Lo demás se
 * carga aparte: abrir la aplicación no tiene por qué esperar al bestiario. En cuanto el
 * navegador se queda sin nada que hacer se va trayendo el resto, así que al pulsar ya está,
 * y a mitad de la partida da igual quedarse sin conexión.
 */
const partes = {
  personaje: () => import('./VistaPersonaje').then((m) => ({ default: m.VistaPersonaje })),
  campanas: () => import('./VistaCampanas').then((m) => ({ default: m.VistaCampanas })),
  bestiario: () => import('./VistaBestiario').then((m) => ({ default: m.VistaBestiario })),
  galeria: () => import('./VistaGaleria').then((m) => ({ default: m.VistaGaleria })),
  arcana: () => import('./VistaArcana').then((m) => ({ default: m.VistaArcana })),
  ajustes: () => import('./VistaAjustes').then((m) => ({ default: m.VistaAjustes })),
};
const VistaPersonaje = lazy(() => traer(partes.personaje));
const VistaCampanas = lazy(() => traer(partes.campanas));
const VistaBestiario = lazy(() => traer(partes.bestiario));
const VistaGaleria = lazy(() => traer(partes.galeria));
const VistaArcana = lazy(() => traer(partes.arcana));
const VistaAjustes = lazy(() => traer(partes.ajustes));

/** Quien tiene puesto el ahorro de datos no se baja lo que quizá no abra. */
const ahorraDatos = () =>
  (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Las seis secciones de la aplicación. **No cambian nunca**, ni según haya ficha abierta ni
 * según haya campaña activa: una barra que aparece y desaparece obliga a mirarla cada vez en
 * lugar de aprendérsela.
 */
const SECCIONES: { id: string; texto: string; icono: NombreIcono }[] = [
  { id: 'personajes', texto: 'Personajes', icono: 'personajes' },
  { id: 'campanas', texto: 'Campañas', icono: 'campanas' },
  { id: 'bestiario', texto: 'Bestiario', icono: 'bestiario' },
  { id: 'galeria', texto: 'Galería', icono: 'galeria' },
  { id: 'arcana', texto: 'Arcana', icono: 'arcana' },
  { id: 'ajustes', texto: 'Ajustes', icono: 'ajustes' },
];

export function App() {
  return (
    <ProveedorDialogos>
      <Aplicacion />
    </ProveedorDialogos>
  );
}

/** Que hay combate, por dónde va y, si es el caso, que te toca. Lleva derecho a él. */
function AvisoCombate({
  combate,
  mios,
  soyElMaster,
  yaEn,
}: {
  combate: Combate;
  mios: string[];
  soyElMaster: boolean;
  /** El personaje cuyo combate está abierto: ahí ya se dice de quién es el turno. */
  yaEn?: string;
}) {
  const leToca = actuando(combate);
  const mio = combate.participantes.find((p) => p.tipo === 'personaje' && mios.includes(p.refId));
  const meToca = !soyElMaster && leToca?.tipo === 'personaje' && mios.includes(leToca.refId);
  // Quien lleva a dos sí tiene que enterarse de que le toca al otro.
  if (yaEn && !(meToca && leToca.refId !== yaEn)) return null;
  const texto = meToca
    ? 'Es tu turno'
    : leToca
      ? `Asalto ${combate.asalto}, le toca a ${leToca.nombre}`
      : combate.asalto > 1 ? `Iniciativas del asalto ${combate.asalto}` : 'Se tira iniciativa';
  const [asalto, aQuien] = !meToca && leToca ? texto.split(/(?=, le toca)/) : [texto];
  return (
    <button
      className={`aviso-combate${meToca ? ' me-toca' : ''}`}
      aria-label={texto}
      onClick={() =>
        soyElMaster || !mio ? ir(['campanas', 'combate']) : ir(['personajes', (meToca ? leToca : mio).refId, 'combate'])}
    >
      <Icono nombre="espada" />
      <span>{asalto}{aQuien && <span className="a-quien">{aQuien}</span>}</span>
    </button>
  );
}

/** Si lo que hay aquí está también en la nube. Sin cuenta no se enseña: no hay nada que decir. */
function EstadoNube({ cuenta }: { cuenta: Cuenta }) {
  if (cuenta.estado !== 'dentro') return null;
  const falla = cuenta.ultima !== null && !cuenta.ultima.ok;
  const texto = cuenta.sincronizando ? 'Sincronizando' : falla ? 'Sin sincronizar' : 'Guardado en la nube';
  return (
    <button
      className={`accion callada solo-icono estado-nube${cuenta.sincronizando ? ' girando' : ''}${falla ? ' alerta' : ''}`}
      onClick={() => ir(['ajustes'])}
      title={`${texto} · ${cuenta.usuario?.correo ?? ''}`}
      aria-label={texto}
    >
      <Icono nombre={cuenta.sincronizando ? 'girar' : falla ? 'nube-no' : 'nube'} />
    </button>
  );
}

function Aplicacion() {
  const ruta = useRuta();
  const seccion = SECCIONES.find((s) => s.id === ruta[0])?.id ?? 'personajes';
  const abiertoId = seccion === 'personajes' ? ruta[1] ?? null : null;

  const [tema, setTema] = useState<string>(temaGuardado);
  // Se lee del almacén antes del primer pintado: entrar y ver un parpadeo de «sin campaña»
  // antes de que aparezca la tuya es peor que esperar un instante más.
  const [campanaId, setCampanaIdCrudo] = useState<string | null>(campanaGuardada);

  const { personajes: todasLasFichas, cargando, guardar, crear, borrar, recargar } = usePersonajes();
  const {
    campanas,
    guardar: guardarCampana,
    crear: crearCampana,
    borrar: borrarCampana,
    recargar: recargarCampanas,
  } = useCampanas();

  // Cuando la nube trae cambios de otro dispositivo, las listas tienen que releerse: si no,
  // la ficha que acabas de editar en el móvil no aparecería aquí hasta recargar la página.
  const cuenta = useCuenta(
    () => {
      void recargar();
      void recargarCampanas();
    },
    (preferencias) => {
      // El tema elegido en el ordenador aparece también en el móvil.
      if (typeof preferencias.tema === 'string') setTema(preferencias.tema);
      // Y la campaña en la que estabas. Sólo si no hay ninguna puesta ya en este aparato:
      // si acabas de entrar en otra aquí, que la nube te saque de ella sería peor.
      if (typeof preferencias.campana === 'string' && !campanaGuardada()) {
        setCampanaIdCrudo(preferencias.campana);
        guardarCampanaActiva(preferencias.campana);
      }
    },
  );

  /** Cambia de campaña y lo deja apuntado: aquí para el próximo arranque, y en la nube
   *  para que el móvil sepa dónde estabas en el ordenador. */
  const setCampanaId = (id: string | null) => {
    setCampanaIdCrudo(id);
    guardarCampanaActiva(id);
    void cuenta.guardarPreferencia('campana', id);
  };

  // El almacén local es del navegador, no de la cuenta: si en este ordenador ha entrado
  // más de una persona, sus fichas están todas ahí. Cada uno ve las suyas.
  const personajes = useMemo(
    () => fichasDe(todasLasFichas, cuenta.estado === 'dentro' ? cuenta.usuario?.id ?? null : null),
    [todasLasFichas, cuenta.estado, cuenta.usuario?.id],
  );

  // Las campañas propias y aquellas en las que juego sin ser el máster. Las segundas son de
  // sólo lectura, pero hacen falta igual: llevan las reglas caseras y los manuales activos
  // con los que hay que calcular la ficha.
  const todasLasCampanas = useMemo(
    () => [...campanas, ...cuenta.campanasAjenas],
    [campanas, cuenta.campanasAjenas],
  );
  const campana = todasLasCampanas.find((c) => c.id === campanaId) ?? null;
  const soyElMaster = campanas.some((c) => c.id === campanaId);
  const contexto = useContextoDeCalculo(todasLasCampanas);
  const { catalogo, reglamento } = contexto(campana?.id ?? null);
  const caseras = reglamento.cambios().length;

  // Sólo se guardan los cambios de reglas si la campaña es mía. La de un máster se lee
  // para calcular con sus reglas, pero un jugador no la edita: intentarlo escribiría en
  // local una campaña que el servidor luego rechazaría.
  const cambiarReglamento = (r: Reglamento) => {
    if (campana && soyElMaster) void guardarCampana({ ...campana, ajustes: r.serializar() });
  };

  const combate = useCombateActivo(campana && usaCombate(campana) ? campana.id : null);

  useEffect(() => {
    aplicarTema(tema);
    guardarTema(tema);
  }, [tema]);

  useEffect(
    () =>
      adelantar([
        ...Object.values(partes),
        ...(ahorraDatos() ? [] : [() => import('../almacen/fichaExcel'), ...trozosDelCatalogo()]),
      ]),
    [],
  );

  const personaje = personajes.find((p) => p.id === abiertoId) ?? null;
  // La ficha y el combate llenan la pantalla a la manera de cada estilo, y el armazón se aparta.
  const vista = personaje ? vistaDe(ruta[2]) : undefined;

  // Una dirección que apunta a una ficha que ya no está vuelve a la lista.
  useEffect(() => {
    if (abiertoId && !personaje && !cargando) ir(['personajes'], { reemplazar: true });
  }, [abiertoId, personaje, cargando]);

  /*
   * Una ficha se calcula con las reglas de **su** mesa, y en su Combate sale el de **su**
   * máster. Si se abre una de otra campaña que la activa, se activa la suya: si no, un
   * jugador con dos campañas veía su ficha con las reglas caseras de la otra.
   */
  const campanaDeLaAbierta = personaje?.campanaId ?? null;
  useEffect(() => {
    if (!campanaDeLaAbierta || campanaDeLaAbierta === campanaId) return;
    if (!todasLasCampanas.some((c) => c.id === campanaDeLaAbierta)) return;
    setCampanaId(campanaDeLaAbierta);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abiertoId, campanaDeLaAbierta, todasLasCampanas]);

  /** Desde la franja: si hay abierta una ficha de otra mesa, no pinta nada en ésta. */
  const pasarACampana = (id: string | null) => {
    setCampanaId(id);
    if (campanaDeLaAbierta && campanaDeLaAbierta !== id) ir(['personajes']);
  };

  // Cada pantalla empieza por arriba; volver atrás lo coloca el navegador.
  const lugar = `${seccion}/${abiertoId ?? ''}`;
  useEffect(() => { window.scrollTo(0, 0); }, [lugar]);

  useEffect(() => {
    const donde = personaje ? personaje.nombre || 'Sin nombre' : SECCIONES.find((s) => s.id === seccion)?.texto;
    document.title = `${donde} · Anima Manager`;
  }, [seccion, personaje]);

  /** Lo propio que trae una hoja de la comunidad, al «Contenido propio» de la campaña. */
  const traerContenidoPropio = async (nuevo: Parameters<typeof mezclarPersonalizados>[1]) => {
    const { resumenPropio } = await traer(() => import('../almacen/fichaComunidad'));
    const cuantos = resumenPropio(nuevo as ContenidoPropio).join(', ');
    if (!campana) {
      return `El contenido propio de tu hoja (${cuantos}) no se ha guardado porque no hay ` +
        'campaña activa: en la aplicación vive en el «Contenido propio» de una campaña. ' +
        'Activa una tuya y vuelve a importar la hoja.';
    }
    if (!soyElMaster) {
      return `El contenido propio de tu hoja (${cuantos}) no se ha añadido a «${campana.nombre}» ` +
        'porque esa campaña es de tu máster: sólo él puede tocar su «Contenido propio». ' +
        'Pásale tu hoja para que la importe él, o pídele que lo cree a mano.';
    }
    const { personalizados, anadidos } = mezclarPersonalizados(campana.personalizados ?? PERSONALIZADOS_VACIOS, nuevo);
    if (anadidos === 0) return `El contenido propio de tu hoja ya estaba en «${campana.nombre}».`;
    await guardarCampana({ ...campana, personalizados });
    return `Añadido al «Contenido propio» de «${campana.nombre}»: ${cuantos}. ` +
      'Lo que ya existía con el mismo nombre se ha dejado como estaba.';
  };

  const opcionCampana = (c: { id: string; nombre: string }, icono: NombreIcono) => ({
    texto: c.nombre,
    icono,
    actual: c.id === campanaId,
    onElegir: () => pasarACampana(c.id),
  });

  const pantalla = () => {
    switch (seccion) {
      case 'campanas':
        return (
          <VistaCampanas
            ruta={ruta.slice(1)}
            campanas={campanas}
            ajenas={cuenta.campanasAjenas}
            campanaId={campanaId}
            cuenta={cuenta}
            onActivar={setCampanaId}
            onGuardar={(c) => void guardarCampana(c)}
            onCrear={crearCampana}
            onBorrar={(id) => void borrarCampana(id)}
            reglamento={reglamento}
            onCambiarReglamento={cambiarReglamento}
            fichasDelDispositivo={todasLasFichas}
            fichas={personajes}
            onGuardarFicha={guardar}
            catalogo={catalogo}
            combate={combate}
          />
        );
      case 'bestiario':
        return <VistaBestiario campanaId={campanaId} catalogo={catalogo} />;
      case 'galeria':
        return <VistaGaleria campanaId={campanaId} />;
      case 'arcana':
        return <VistaArcana catalogo={catalogo} reglamento={reglamento} pestana={ruta[1]} />;
      case 'ajustes':
        return (
          <VistaAjustes
            pestana={ruta[1]}
            cuenta={cuenta}
            tema={tema}
            onTema={cambiarTema}
            onUnirse={setCampanaId}
            fichas={personajes}
            onGuardarFicha={guardar}
            onRecargar={() => {
              void recargar();
              void recargarCampanas();
              // La campaña se relee de donde la acaba de dejar la restauración de la copia.
              // Si la que venía ya no existe, se queda en nada y sale la lista.
              setCampanaIdCrudo(campanaGuardada());
            }}
          />
        );
      default:
        if (personaje) {
          return (
            <VistaPersonaje
              key={personaje.id}
              personaje={personaje}
              vista={ruta[2]}
              pestana={ruta[3]}
              catalogo={catalogo}
              reglamento={reglamento}
              campanaId={campanaId}
              combate={combate}
              sistemaCombate={campana?.sistemaCombate ?? 'normal'}
              conMapa={usaMapa(campana)}
              onCambiar={guardar}
              campanas={todasLasCampanas.map((c) => ({
                id: c.id,
                nombre: c.nombre,
                mia: campanas.some((x) => x.id === c.id),
              }))}
            />
          );
        }
        return (
          <VistaPersonajes
            personajes={personajes}
            cargando={cargando || Boolean(abiertoId)}
            campana={campana}
            campanas={todasLasCampanas}
            contexto={contexto}
            onAbrir={(id) => ir(['personajes', id])}
            // La ficha nace dentro de la campaña activa y con el nivel que la mesa ha
            // acordado, para no tener que decírselo a cada jugador de viva voz.
            onCrear={() => {
              const p = crear(campana?.id ?? null, reglamento.creacion().nivelInicial, cuenta.usuario?.id ?? null);
              ir(['personajes', p.id, 'editar']);
            }}
            onBorrar={(id) => void borrar(id)}
            onRecargar={() => void recargar()}
            onContenidoPropio={traerContenidoPropio}
          />
        );
    }
  };

  const cambiarTema = (id: string) => {
    setTema(id);
    // Se sube aquí y no en el efecto del tema: así el tema que **llega** de la nube no
    // rebota inmediatamente de vuelta al servidor.
    void cuenta.guardarPreferencia('tema', id);
  };

  return (
    <div className={vista === 'ficha' || vista === 'combate' ? 'app en-juego' : 'app'} data-vista={vista}>
      <header className="armazon">
        <nav className="carril" aria-label="Secciones">
          <button className="marca" onClick={() => ir(['personajes'])} aria-label="Anima Manager, ir al principio">
            <img src="/icono-192.png" alt="" width={192} height={192} />
          </button>
          {SECCIONES.map((s) => (
            <button
              key={s.id}
              className="seccion"
              onClick={() => ir([s.id])}
              aria-current={seccion === s.id ? 'page' : undefined}
            >
              <Icono nombre={s.icono} />
              <span>{s.texto}</span>
            </button>
          ))}
        </nav>

        <div className="franja">
          <Menu
            clase="accion callada campana-activa"
            boton={(
              <>
                <Icono nombre="campanas" />
                <strong>{campana?.nombre ?? 'Sin campaña'}</strong>
                <Icono nombre="abajo" />
              </>
            )}
            opciones={[
              ...campanas.map((c) => opcionCampana(c, 'campanas')),
              ...cuenta.campanasAjenas.map((c) => opcionCampana(c, 'gente')),
              ...(todasLasCampanas.length > 0 ? [null] : []),
              { texto: 'Sin campaña', actual: !campana, onElegir: () => pasarACampana(null) },
              { texto: 'Nueva campaña', icono: 'mas' as const, onElegir: () => ir(['campanas', 'nueva']) },
            ]}
          />
          {caseras > 0 && (
            <button className="accion callada caseras" onClick={() => ir(['campanas', 'reglas'])}>
              {caseras === 1 ? '1 regla casera' : `${caseras} reglas caseras`}
            </button>
          )}
          <span className="hueco" />
          {combate && (
            <AvisoCombate
              combate={combate}
              mios={personajes.map((p) => p.id)}
              soyElMaster={soyElMaster}
              yaEn={vista === 'combate' ? personaje?.id : undefined}
            />
          )}
          <EstadoNube cuenta={cuenta} />
          <Menu
            etiqueta={`Tema: ${temaDe(tema).nombre}. Cambiar de tema`}
            clase="accion callada solo-icono"
            lado="derecha"
            boton={<Icono nombre={temaDe(tema).icono} />}
            opciones={ESTILOS.flatMap((e, i) => {
              const suyos = temasDe(e.id);
              return [
                ...(suyos.length > 1 ? [{ rotulo: e.nombre }] : i > 0 && temasDe(ESTILOS[i - 1].id).length > 1 ? [null] : []),
                ...suyos.map((t) => ({
                  texto: t.nombre,
                  descripcion: t.descripcion,
                  icono: t.icono,
                  actual: t.id === tema,
                  onElegir: () => cambiarTema(t.id),
                })),
              ];
            })}
          />
        </div>
      </header>

      <main className="contenido">
        <LimiteError clave={ruta.join('/')}>
          <Suspense fallback={<div className="pagina"><p className="debil abriendo">Abriendo…</p></div>}>
            <EstiloActual.Provider value={temaDe(tema).estilo}>{pantalla()}</EstiloActual.Provider>
          </Suspense>
        </LimiteError>
        {!personaje && (
          <footer className="pie">Anima Manager · Herramienta no oficial para Anima Beyond Fantasy</footer>
        )}
      </main>

      {cuenta.recuperando && <DialogoClave cuenta={cuenta} onCerrar={cuenta.dejarRecuperacion} />}
    </div>
  );
}
