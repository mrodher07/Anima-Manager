import { useEffect, useRef, useState } from 'react';
import {
  analizarCopia,
  crearCopia,
  restaurarCopia,
  resumirCopia,
  type CopiaSeguridad,
  type ModoRestauracion,
  type ResumenCopia,
} from '../almacen/copiaSeguridad';
import { formatearBytes } from '../almacen/imagenes';
import {
  abrirCarpetaCopias,
  carpetaCopias,
  esEscritorio,
  guardarArchivo,
  hacerCopiaAutomatica,
} from '../escritorio/escritorio';
import { Dato } from './Dato';
import { useDialogos } from './Dialogos';
import { cuenta } from './Seccion';
import { aplicarTema, temaGuardado } from './temas';

function Resumen({ r }: { r: ResumenCopia }) {
  return (
    <div className="fila-datos">
      <Dato nombre="Fichas" valor={r.personajes} />
      <Dato nombre="Campañas" valor={r.campanas} />
      <Dato nombre="Enemigos" valor={r.enemigos} />
      <Dato nombre="Combates" valor={r.combates} />
      <Dato nombre="Tiradas" valor={r.tiradas} />
      <Dato nombre="Imágenes" valor={r.imagenes} />
      <Dato nombre="Pesa unos" valor={formatearBytes(r.bytes)} />
    </div>
  );
}

/** «1 ficha, 2 campañas y 3 imágenes»: sólo lo que hay. */
const enPalabras = (r: Pick<ResumenCopia, 'personajes' | 'campanas' | 'enemigos' | 'combates' | 'imagenes'>) =>
  new Intl.ListFormat('es').format([
    cuenta(r.personajes, 'ficha', 'fichas', ''),
    cuenta(r.campanas, 'campaña', 'campañas', ''),
    cuenta(r.enemigos, 'enemigo', 'enemigos', ''),
    cuenta(r.combates, 'combate', 'combates', ''),
    cuenta(r.imagenes, 'imagen', 'imágenes', ''),
  ].filter(Boolean));

/** Llevarse todo en un archivo, y devolverlo a su sitio. */
export function VistaCopia({ onRecargar }: { onRecargar: () => void }) {
  const { avisar, confirmar } = useDialogos();
  const archivo = useRef<HTMLInputElement>(null);
  const [actual, setActual] = useState<ResumenCopia | null>(null);
  const [pendiente, setPendiente] = useState<{ copia: CopiaSeguridad; resumen: ResumenCopia } | null>(null);
  const [modo, setModo] = useState<ModoRestauracion>('fusionar');
  const [ocupado, setOcupado] = useState(false);

  // Cuánto hay ahora, para poder comparar con lo que trae la copia.
  useEffect(() => { void crearCopia().then((c) => setActual(resumirCopia(c))); }, []);

  // En el programa de escritorio, dónde deja las copias automáticas.
  const [carpeta, setCarpeta] = useState<string | null>(null);
  useEffect(() => { carpetaCopias().then(setCarpeta).catch(() => setCarpeta(null)); }, []);

  const mientras = async (hacer: () => Promise<void>, siFalla: string) => {
    setOcupado(true);
    try {
      await hacer();
    } catch (e) {
      avisar(`${siFalla} ${e instanceof Error ? e.message : String(e)}`, { tono: 'error' });
    } finally {
      setOcupado(false);
    }
  };

  const guardar = () => mientras(async () => {
    const copia = await crearCopia();
    const blob = new Blob([JSON.stringify(copia)], { type: 'application/json' });
    const r = await guardarArchivo(`anima-manager-copia-${copia.creadaEn.slice(0, 10)}.json`, blob);
    setActual(resumirCopia(copia));
    if (r.guardado) avisar(r.ruta ? `Copia guardada en ${r.ruta}.` : 'Copia descargada. Guárdala fuera de este equipo.');
  }, 'No se ha podido hacer la copia.');

  const leer = async (f: File) => {
    setPendiente(null);
    try {
      const r = analizarCopia(JSON.parse(await f.text()));
      if (r.ok) setPendiente({ copia: r.copia, resumen: r.resumen });
      else avisar(r.error, { tono: 'error' });
    } catch {
      avisar('Ese archivo no es una copia de Anima Manager.', { tono: 'error' });
    }
  };

  const restaurar = async () => {
    if (!pendiente) return;
    if (modo === 'reemplazar' && actual && enPalabras(actual)) {
      const si = await confirmar({
        titulo: '¿Borrar lo de ahora y poner lo de la copia?',
        texto: `En este aparato hay ${enPalabras(actual)}, y se borra todo. No se puede deshacer.`,
        confirmar: 'Borrar y restaurar',
        peligro: true,
      });
      if (!si) return;
    }
    await mientras(async () => {
      const r = await restaurarCopia(pendiente.copia, modo);
      // El tema se guarda fuera de React, así que hay que reaplicarlo a mano.
      aplicarTema(temaGuardado());
      onRecargar();
      setActual(resumirCopia(await crearCopia()));
      setPendiente(null);
      if (r.fallos.length > 0) avisar(r.fallos.join(' '), { tono: 'error' });
      avisar(`Restaurado: ${enPalabras(r) || 'la copia estaba vacía'}.`);
    }, 'La restauración se ha quedado a medias. Vuelve a intentarlo.');
  };

  return (
    <>
      <section className="panel">
        <h2>Lo que hay en este {esEscritorio() ? 'equipo' : 'aparato'}</h2>
        {actual ? <Resumen r={actual} /> : <p className="debil">Contando…</p>}
        <p className="tenue">
          {esEscritorio()
            ? 'Vive en este programa: si lo desinstalas o cambias de ordenador, se va.'
            : 'Vive en este navegador: si borras los datos de navegación o cambias de aparato, se va.'}{' '}
          La copia se lo lleva todo en un archivo, con las imágenes, las reglas caseras y los
          combates, y lo devuelve tal cual estaba. Guárdala donde no dependa de este equipo.
        </p>
        <div className="acciones">
          <button type="button" className="accion primaria" disabled={ocupado} onClick={() => void guardar()}>
            {ocupado ? 'Un momento…' : 'Guardar una copia'}
          </button>
          <button type="button" className="accion" disabled={ocupado} onClick={() => archivo.current?.click()}>
            Restaurar desde un archivo
          </button>
          <input
            ref={archivo}
            type="file"
            accept="application/json,.json"
            aria-label="Archivo de la copia de seguridad"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void leer(f);
            }}
          />
        </div>
      </section>

      {pendiente && (
        <section className="panel">
          <h2>Lo que trae el archivo</h2>
          {pendiente.copia.creadaEn && (
            <p className="tenue">
              Copia del {new Date(pendiente.copia.creadaEn).toLocaleString('es-ES', { dateStyle: 'long', timeStyle: 'short' })}.
            </p>
          )}
          <Resumen r={pendiente.resumen} />
          <label className="opcion">
            <input type="radio" name="modo-restauracion" checked={modo === 'fusionar'} onChange={() => setModo('fusionar')} />
            <span>
              Sumarlo a lo que tengo
              <small>No borra nada. Lo que esté en los dos sitios se queda como en la copia.</small>
            </span>
          </label>
          <label className="opcion">
            <input type="radio" name="modo-restauracion" checked={modo === 'reemplazar'} onChange={() => setModo('reemplazar')} />
            <span>
              Reemplazarlo todo
              <small>Borra lo de ahora y lo deja como estaba el día de la copia.</small>
            </span>
          </label>
          <div className="acciones">
            <button
              type="button"
              className={`accion ${modo === 'reemplazar' ? 'peligro' : 'primaria'}`}
              disabled={ocupado}
              onClick={() => void restaurar()}
            >
              {ocupado ? 'Restaurando…' : 'Restaurar'}
            </button>
            <button type="button" className="accion" disabled={ocupado} onClick={() => setPendiente(null)}>Cancelar</button>
          </div>
        </section>
      )}

      {esEscritorio() && (
        <section className="panel">
          <h2>Copias automáticas</h2>
          <p className="tenue">
            El programa guarda una al día y la rehace cada hora mientras está abierto. Se quedan las de
            las dos últimas semanas, y se restauran como cualquier otra.
          </p>
          {carpeta && <p className="ruta-archivo">Están en <code>{carpeta}</code></p>}
          <div className="acciones">
            <button
              type="button"
              className="accion"
              disabled={ocupado}
              onClick={() => void mientras(async () => {
                avisar(`Copia de hoy guardada en ${await hacerCopiaAutomatica()}.`);
              }, 'No se ha podido hacer la copia.')}
            >
              Hacer la de hoy ahora
            </button>
            <button type="button" className="accion" onClick={() => void abrirCarpetaCopias()}>Abrir la carpeta</button>
          </div>
        </section>
      )}
    </>
  );
}
