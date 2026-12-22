import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ErrorImagen,
  actualizarImagen,
  borrarImagen,
  espacioUsado,
  formatearBytes,
  guardarImagen,
  listarImagenes,
  type ImagenInfo,
  type TipoImagen,
} from '../almacen/imagenes';
import { alCambiar } from '../almacen/cambios';
import { useDialogos } from './Dialogos';
import { Icono } from './Icono';
import { Imagen, VisorImagen } from './Imagen';
import { Menu } from './Menu';
import { Pestanas } from './Pestanas';
import { cuenta } from './Seccion';

const TIPOS: { id: TipoImagen; uno: string; varios: string }[] = [
  { id: 'mapa', uno: 'Mapa', varios: 'Mapas' },
  { id: 'pnj', uno: 'PNJ', varios: 'PNJ' },
  { id: 'enemigo', uno: 'Enemigo', varios: 'Enemigos' },
  { id: 'objeto', uno: 'Objeto', varios: 'Objetos' },
  { id: 'otro', uno: 'Otra cosa', varios: 'Otros' },
];

/** Los mapas, los retratos de PNJ y lo que haga falta tener a mano en la mesa. */
export function VistaGaleria({ campanaId }: { campanaId: string | null }) {
  const { confirmar, avisar } = useDialogos();
  const [imagenes, setImagenes] = useState<ImagenInfo[] | null>(null);
  const [filtro, setFiltro] = useState<TipoImagen | ''>('');
  const [tipoSubida, setTipoSubida] = useState<TipoImagen>('mapa');
  const [espacio, setEspacio] = useState({ imagenes: 0, bytes: 0 });
  const [viendo, setViendo] = useState<ImagenInfo | null>(null);
  const [subiendo, setSubiendo] = useState('');
  const archivo = useRef<HTMLInputElement>(null);

  const recargar = useCallback(async () => {
    const [lista, usado] = await Promise.all([listarImagenes(campanaId), espacioUsado()]);
    setImagenes(lista);
    setEspacio(usado);
  }, [campanaId]);
  useEffect(() => { void recargar(); }, [recargar]);
  // Las que llegan de otro aparato mientras se está mirando.
  useEffect(() => alCambiar((c) => { if (c.tienda === 'imagenes') void recargar(); }), [recargar]);

  const subir = async (archivos: File[]) => {
    const fallos: string[] = [];
    for (const [i, f] of archivos.entries()) {
      setSubiendo(archivos.length > 1 ? `Subiendo ${i + 1} de ${archivos.length}…` : 'Subiendo…');
      try {
        await guardarImagen(f, { tipo: tipoSubida, nombre: '', campanaId });
      } catch (e) {
        fallos.push(`${f.name}: ${e instanceof ErrorImagen ? e.message : 'no se ha podido leer'}`);
      }
    }
    setSubiendo('');
    // Lo recién subido tiene que verse, aunque se estuviera mirando otra cosa.
    if (filtro && filtro !== tipoSubida) setFiltro('');
    await recargar();
    const bien = archivos.length - fallos.length;
    if (fallos.length > 0) avisar(`${fallos.join('. ')}.`, { tono: 'error' });
    else avisar(`${cuenta(bien, 'imagen subida', 'imágenes subidas')}.`);
  };

  const borrar = async (img: ImagenInfo) => {
    const si = await confirmar({
      titulo: `¿Borrar «${img.nombre || 'la imagen'}»?`,
      texto: 'Si está puesta en un mapa o en un enemigo, ahí también desaparecerá.',
      confirmar: 'Borrar la imagen',
      peligro: true,
    });
    if (!si) return;
    await borrarImagen(img.id);
    await recargar();
  };

  const todas = (imagenes ?? []).filter((i) => i.tipo !== 'retrato');
  const visibles = filtro ? todas.filter((i) => i.tipo === filtro) : todas;
  const conAlgo = TIPOS.filter((t) => todas.some((i) => i.tipo === t.id));

  return (
    <div className="pagina">
      <header className="cabecera-pagina">
        <div>
          <h1>Galería</h1>
          <p>
            Mapas, PNJ, objetos: lo que haga falta enseñar en la mesa.
            {campanaId && ' Lo que subas aquí lo ve toda la mesa.'}
          </p>
        </div>
        <div className="acciones">
          <label className="solo-lector" htmlFor="tipo-subida">Subir como</label>
          <select id="tipo-subida" value={tipoSubida} onChange={(e) => setTipoSubida(e.target.value as TipoImagen)}>
            {TIPOS.map((t) => <option key={t.id} value={t.id}>{t.uno}</option>)}
          </select>
          <button type="button" className="accion primaria" disabled={!!subiendo} onClick={() => archivo.current?.click()}>
            {subiendo || 'Subir imágenes'}
          </button>
          <input
            ref={archivo}
            type="file"
            accept="image/*"
            aria-label="Archivos de imagen"
            multiple
            hidden
            onChange={(e) => {
              const lista = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (lista.length > 0) void subir(lista);
            }}
          />
        </div>
      </header>

      {conAlgo.length > 1 && (
        <Pestanas
          etiqueta="Qué imágenes se ven"
          pestanas={[{ id: '', texto: 'Todas' }, ...conAlgo.map((t) => ({ id: t.id, texto: t.varios }))]}
          actual={filtro}
          onElegir={(id) => setFiltro(id as typeof filtro)}
        />
      )}

      {imagenes && visibles.length === 0 ? (
        <div className="vacio">
          <h2>Todavía no hay imágenes</h2>
          <p>
            Sube el mapa de la primera mazmorra o la cara del villano. Se encogen solas para no
            llenar el aparato.
          </p>
        </div>
      ) : (
        <ul className="galeria">
          {visibles.map((img) => (
            <li key={img.id}>
              <button type="button" className="miniatura" aria-label={`Ver ${img.nombre || 'la imagen'}`} onClick={() => setViendo(img)}>
                <Imagen id={img.id} alt="" />
              </button>
              <div>
                <input
                  value={img.nombre}
                  placeholder="Sin nombre"
                  aria-label={`Nombre de ${img.nombre || 'la imagen'}`}
                  onChange={(e) => {
                    const nombre = e.target.value;
                    setImagenes((antes) => (antes ?? []).map((i) => (i.id === img.id ? { ...i, nombre } : i)));
                  }}
                  onBlur={(e) => void actualizarImagen(img.id, { nombre: e.target.value.trim() })}
                />
                <Menu
                  etiqueta={`Más de ${img.nombre || 'la imagen'}`}
                  clase="accion callada solo-icono"
                  lado="derecha"
                  boton={<Icono nombre="opciones" />}
                  opciones={[
                    { texto: 'Verla grande', icono: 'ojo', onElegir: () => setViendo(img) },
                    null,
                    ...TIPOS.filter((t) => t.id !== img.tipo).map((t) => ({
                      texto: `Es ${t.id === 'otro' ? 'otra cosa' : `un ${t.id === 'pnj' ? 'PNJ' : t.uno.toLowerCase()}`}`,
                      onElegir: () => void actualizarImagen(img.id, { tipo: t.id }).then(recargar),
                    })),
                    null,
                    { texto: 'Borrar la imagen', icono: 'borrar', peligro: true, onElegir: () => void borrar(img) },
                  ]}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      {espacio.imagenes > 0 && (
        <p className="menor debil">
          {cuenta(espacio.imagenes, 'imagen', 'imágenes')} en este aparato, con los retratos:{' '}
          {formatearBytes(espacio.bytes)}.
        </p>
      )}
      {viendo && <VisorImagen id={viendo.id} alt={viendo.nombre || 'Sin nombre'} onCerrar={() => setViendo(null)} />}
    </div>
  );
}
