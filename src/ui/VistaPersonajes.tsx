import { useMemo, useRef, useState } from 'react';
import { guardarArchivo } from '../escritorio/escritorio';
import { nivelTotalDe, type Personaje } from '../motor/personaje';
import {
  almacen,
  analizarImportacion,
  exportarPersonaje,
  exportarTodo,
  importar,
  type Campana,
} from '../almacen/almacen';
import type { Personalizados } from '../datos/paquetes';
import { Anillo } from './Anillo';
import { Buscador } from './Buscador';
import { Dato } from './Dato';
import { useDialogos } from './Dialogos';
import { nuevoId, type ContextoDeCalculo } from './estado';
import { useResumenes, type ResumenDeFicha } from './estadoCombate';
import { Icono } from './Icono';
import { Menu } from './Menu';
import { contiene, enLinea } from './texto';

/**
 * Lo que ha pasado al importar. Los puntos van sueltos y no pegados en un párrafo: importar
 * una ficha de la comunidad genera cuatro o cinco, y todos juntos eran un muro ilegible.
 */
interface Mensaje {
  tipo: 'error' | 'bien';
  texto: string;
  puntos?: string[];
}

interface Props {
  personajes: Personaje[];
  cargando: boolean;
  /** La campaña activa, a la que van las fichas nuevas y las importadas. */
  campana: Campana | null;
  /** Todas las que conoce este aparato, mías y de otros. */
  campanas: Campana[];
  contexto: ContextoDeCalculo;
  onAbrir: (id: string) => void;
  onCrear: () => void;
  onBorrar: (id: string) => void;
  onRecargar: () => void;
  /**
   * Lo que trae la pestaña Personalización de una hoja de la comunidad, para el «Contenido
   * propio» de la campaña. Devuelve qué se ha hecho con ello, para contarlo.
   */
  onContenidoPropio: (propio: Personalizados) => Promise<string>;
}

const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Nombre de archivo sin caracteres que molesten a ningún sistema. */
function nombreArchivo(p: Personaje, extension: string): string {
  const base = (p.nombre || 'ficha').replace(/[\\/:*?"<>|]/g, '-').trim();
  return `${base || 'ficha'}.${extension}`;
}

/** «Jayán · Paladín Oscuro». Una ficha recién creada trae la categoría en blanco. */
export function describirPersonaje(p: Personaje): string {
  const categorias = p.categorias
    .filter((c) => c.nivel > 0 && c.categoria)
    .map((c) => c.categoria)
    .join(' / ');
  return enLinea(p.raza, categorias || 'sin categoría');
}

function Tarjeta({
  personaje: p,
  resumen,
  onAbrir,
  onDescargar,
  onBorrar,
}: {
  personaje: Personaje;
  resumen?: ResumenDeFicha;
  onAbrir: () => void;
  onDescargar: (nombre: string, contenido: Blob) => void;
  onBorrar: () => void;
}) {
  const nombre = p.nombre || 'Sin nombre';
  return (
    <li className="tarjeta-personaje">
      <Anillo nombre={nombre} imagenId={p.retratoId} parte={resumen && resumen.pvMax > 0 ? resumen.pv / resumen.pvMax : undefined} />
      <div className="quien">
        <h3>
          <button className="abrir" onClick={onAbrir}>{nombre}</button>
        </h3>
        <p className="tenue">{describirPersonaje(p)}</p>
        {p.jugador && <p className="debil menor">{p.jugador}</p>}
      </div>
      <div className="fila-datos">
        <Dato nombre="Nivel" valor={nivelTotalDe(p)} />
        <Dato
          nombre="Vida"
          valor={resumen ? <>{resumen.pv}<span className="de-tope"> / {resumen.pvMax}</span></> : '·'}
        />
        <Dato nombre="Turno" valor={resumen?.turno ?? '·'} />
      </div>
      <Menu
        etiqueta={`Más cosas que hacer con ${nombre}`}
        clase="accion callada solo-icono"
        lado="derecha"
        boton={<Icono nombre="opciones" />}
        opciones={[
          {
            texto: 'Guardar en JSON',
            descripcion: 'El formato propio, con el retrato dentro',
            icono: 'exportar',
            onElegir: () =>
              void exportarPersonaje(p).then((x) =>
                onDescargar(nombreArchivo(p, 'json'), new Blob([JSON.stringify(x, null, 2)], { type: 'application/json' }))),
          },
          {
            texto: 'Guardar en Excel',
            descripcion: 'Se lee en cualquier hoja de cálculo y se puede volver a traer',
            icono: 'exportar',
            onElegir: () =>
              void import('../almacen/fichaExcel').then(({ exportarAExcel }) =>
                onDescargar(nombreArchivo(p, 'xlsx'), new Blob([exportarAExcel(p) as BlobPart], { type: TIPO_XLSX }))),
          },
          null,
          { texto: 'Borrar la ficha', icono: 'borrar', peligro: true, onElegir: onBorrar },
        ]}
      />
    </li>
  );
}

export function VistaPersonajes({
  personajes,
  cargando,
  campana,
  campanas,
  contexto,
  onAbrir,
  onCrear,
  onBorrar,
  onRecargar,
  onContenidoPropio,
}: Props) {
  const { confirmar, avisar } = useDialogos();
  const resumenes = useResumenes(personajes, contexto);
  const [busqueda, setBusqueda] = useState('');
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const json = useRef<HTMLInputElement>(null);
  const excel = useRef<HTMLInputElement>(null);
  const enCampana = campana ? ` en «${campana.nombre}»` : '';

  const descargar = async (nombre: string, contenido: Blob) => {
    try {
      const r = await guardarArchivo(nombre, contenido);
      if (r.guardado) avisar(r.ruta ? `Guardado en ${r.ruta}` : `Descargado: ${nombre}`);
    } catch (e) {
      avisar(`No se ha podido guardar: ${e instanceof Error ? e.message : String(e)}`, { tono: 'error' });
    }
  };

  const importarJson = async (f: File) => {
    try {
      const analisis = await analizarImportacion(JSON.parse(await f.text()));
      if (!analisis.ok) {
        setMensaje({ tipo: 'error', texto: analisis.error });
        return;
      }
      const { exportacion, conflictos } = analisis;
      const sobrescribir = conflictos.length > 0 && await confirmar({
        titulo: conflictos.length === 1 ? 'Ya tienes esta ficha' : `Ya tienes ${conflictos.length} de estas fichas`,
        texto: `${conflictos.join(', ')}. Puedes cambiarlas por las del archivo o dejar las tuyas y traer sólo lo que no tengas.`,
        confirmar: 'Cambiarlas por las del archivo',
        cancelar: 'Dejar las mías',
        peligro: true,
      });
      const n = await importar(exportacion, sobrescribir, {
        campanaPorDefecto: campana?.id ?? null,
        campanasConocidas: campanas.map((c) => c.id),
      });
      onRecargar();
      const traidas = n === 1 ? 'Una ficha traída' : `${n} fichas traídas`;
      setMensaje({
        tipo: 'bien',
        texto: `${traidas}${enCampana}${conflictos.length > 0 && !sobrescribir ? `. De ${conflictos.join(', ')} se ha dejado la que ya tenías` : ''}.`,
      });
    } catch {
      setMensaje({ tipo: 'error', texto: 'El archivo no es un JSON válido.' });
    }
  };

  const importarExcel = async (f: File) => {
    // Aparte: leer hojas de cálculo pesa, y se hace una vez por personaje.
    const lector = await import('../almacen/fichaExcel').catch(() => null);
    if (!lector) {
      setMensaje({ tipo: 'error', texto: 'No se ha podido cargar el lector de Excel. ¿Hay conexión?' });
      return;
    }
    const { importarDeExcel, ErrorExcel } = lector;
    try {
      const r = await importarDeExcel(await f.arrayBuffer(), nuevoId(), contexto(campana?.id ?? null).catalogo);
      // A la campaña activa: es en la que se va a jugar, y es la que mira el máster.
      r.personaje.campanaId = campana?.id ?? null;
      // Lo propio de la mesa va antes que la ficha, para que al abrirla ya esté en el catálogo.
      const propio = r.personalizados ? await onContenidoPropio(r.personalizados) : null;
      await almacen.guardarPersonaje(r.personaje);
      onRecargar();
      setMensaje({
        tipo: 'bien',
        texto: `«${r.personaje.nombre}» ya está${enCampana}${r.origen === 'datos' ? ', completa y tal cual se exportó' : ''}.`,
        puntos: propio ? [...r.avisos, propio] : r.avisos,
      });
    } catch (e) {
      setMensaje({
        tipo: 'error',
        texto: e instanceof ErrorExcel ? e.message : 'No se ha podido leer el archivo. ¿Seguro que es un .xlsx o un .xlsm?',
      });
    }
  };

  const borrar = async (p: Personaje) => {
    const si = await confirmar({
      titulo: `¿Borrar a ${p.nombre || 'este personaje'}?`,
      texto: 'Se borra la ficha entera, aquí y en tus otros aparatos. Si la quieres guardar, expórtala antes a JSON.',
      confirmar: 'Borrar la ficha',
      peligro: true,
    });
    if (!si) return;
    onBorrar(p.id);
    avisar(`${p.nombre || 'La ficha'} se ha borrado.`);
  };

  /** Primero la mesa en la que se está jugando, luego las otras y al final las sueltas. */
  const grupos = useMemo(() => {
    const vistos = personajes.filter((p) =>
      contiene(`${p.nombre} ${p.jugador ?? ''} ${describirPersonaje(p)}`, busqueda));
    const de = (id: string | null) => vistos.filter((p) => (p.campanaId ?? null) === id);
    const conocidas = new Set(campanas.map((c) => c.id));
    const orden = [...campanas].sort((a, b) =>
      Number(b.id === campana?.id) - Number(a.id === campana?.id) || a.nombre.localeCompare(b.nombre));
    return [
      ...orden.map((c) => ({ id: c.id, titulo: c.nombre, suyos: de(c.id) })),
      {
        id: 'sueltos',
        titulo: 'Sin campaña',
        // Las de una campaña que este aparato no conoce también tienen que salir en algún sitio.
        suyos: vistos.filter((p) => !p.campanaId || !conocidas.has(p.campanaId)),
      },
    ].filter((g) => g.suyos.length > 0);
  }, [personajes, campanas, campana?.id, busqueda]);

  const traerExcel = () => excel.current?.click();
  const traerJson = () => json.current?.click();

  return (
    <div className="pagina">
      {/* Los dos selectores de archivo no se desmontan nunca: el menú se cierra al elegir, y
          con él dentro el navegador no tendría a quién devolverle el archivo. */}
      <input
        ref={json}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importarJson(f);
          e.target.value = '';
        }}
      />
      <input
        ref={excel}
        type="file"
        accept=".xlsx,.xlsm"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void importarExcel(f);
          e.target.value = '';
        }}
      />

      <header className="cabecera-pagina">
        <div>
          <h1>Personajes</h1>
        </div>
        {personajes.length > 0 && (
          <div className="acciones">
            <button className="accion primaria" onClick={onCrear}>
              <Icono nombre="mas" /> Nuevo personaje
            </button>
            <Menu
              clase="accion"
              lado="derecha"
              boton={<>Traer y guardar <Icono nombre="abajo" /></>}
              opciones={[
                {
                  texto: 'Importar Excel',
                  descripcion: 'La hoja de la comunidad, o una exportada desde aquí',
                  icono: 'importar',
                  onElegir: traerExcel,
                },
                {
                  texto: 'Importar JSON',
                  descripcion: 'Fichas guardadas desde Anima Manager',
                  icono: 'importar',
                  onElegir: traerJson,
                },
                null,
                {
                  texto: 'Exportar todo',
                  descripcion: 'Fichas, campañas, bestiario, combates e imágenes en un archivo',
                  icono: 'exportar',
                  onElegir: () =>
                    void exportarTodo().then((x) =>
                      descargar('anima-manager.json', new Blob([JSON.stringify(x, null, 2)], { type: 'application/json' }))),
                },
              ]}
            />
          </div>
        )}
      </header>

      {mensaje && (
        <div className={`aviso ${mensaje.tipo}`} role={mensaje.tipo === 'error' ? 'alert' : 'status'}>
          <p>{mensaje.texto}</p>
          {mensaje.puntos && mensaje.puntos.length > 0 && (
            <ul>{mensaje.puntos.map((punto, i) => <li key={i}>{punto}</li>)}</ul>
          )}
          <button className="accion callada solo-icono" aria-label="Cerrar el aviso" onClick={() => setMensaje(null)}>
            <Icono nombre="cerrar" />
          </button>
        </div>
      )}

      {cargando ? (
        <p className="debil">Abriendo las fichas…</p>
      ) : personajes.length === 0 ? (
        <div className="vacio">
          <Anillo nombre="" lado={9} />
          <h2>Aquí irá tu primer personaje</h2>
          <p>
            Créalo desde cero, o tráete la hoja de cálculo de la comunidad: se leen la v8.7.0 y las
            anteriores. Todo se guarda en este dispositivo.
          </p>
          <div className="acciones">
            <button className="accion primaria" onClick={onCrear}>Nuevo personaje</button>
            <button className="accion" onClick={traerExcel}>Importar Excel</button>
            <button className="accion" onClick={traerJson}>Importar JSON</button>
          </div>
        </div>
      ) : (
        <>
          {personajes.length > 4 && (
            <Buscador etiqueta="Buscar por nombre, jugador, raza o categoría" valor={busqueda} onCambiar={setBusqueda} />
          )}
          {grupos.length === 0 && <p className="debil">Nadie se llama así.</p>}
          {grupos.map((g) => (
            <section key={g.id} className="panel">
              <h2>
                {g.titulo}
                {g.id === campana?.id && <span className="marca-actual">la de ahora</span>}
              </h2>
              <ul className="tarjetas-personajes">
                {g.suyos.map((p) => (
                  <Tarjeta
                    key={p.id}
                    personaje={p}
                    resumen={resumenes.get(p.id)}
                    onAbrir={() => onAbrir(p.id)}
                    onDescargar={(nombre, contenido) => void descargar(nombre, contenido)}
                    onBorrar={() => void borrar(p)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
