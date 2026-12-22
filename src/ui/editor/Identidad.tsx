import { useRef, useState } from 'react';
import { ErrorImagen, borrarImagen, guardarImagen } from '../../almacen/imagenes';
import { MAX_CATEGORIAS } from '../../motor/multiclase';
import type { Personaje } from '../../motor/personaje';
import { Anillo } from '../Anillo';
import { useDialogos } from '../Dialogos';
import { useColeccion } from '../estado';
import { Icono } from '../Icono';
import { CampoNumero, Numero } from '../Numero';
import { OpcionesRazaEditor, tieneOpcionesRaza } from '../OpcionesRaza';
import type { PropsPestana } from './comun';

function Retrato({ personaje, set }: Pick<PropsPestana, 'personaje' | 'set'>) {
  const { confirmar } = useDialogos();
  const [fallo, setFallo] = useState<string | null>(null);
  const archivo = useRef<HTMLInputElement>(null);
  const nombre = personaje.nombre || 'Sin nombre';

  const subir = async (f: File) => {
    try {
      const anterior = personaje.retratoId;
      const img = await guardarImagen(f, {
        tipo: 'retrato',
        nombre: personaje.nombre || 'Retrato',
        campanaId: personaje.campanaId,
        personajeId: personaje.id,
      });
      set({ retratoId: img.id });
      if (anterior) await borrarImagen(anterior);
      setFallo(null);
    } catch (e) {
      setFallo(e instanceof ErrorImagen ? e.message : 'No se ha podido subir la imagen.');
    }
  };

  const quitar = async () => {
    const id = personaje.retratoId;
    const si = await confirmar({
      titulo: `¿Quitar el retrato de ${nombre}?`,
      texto: 'La imagen se borra de este aparato y de la nube.',
      confirmar: 'Quitar el retrato',
      peligro: true,
    });
    if (!si) return;
    set({ retratoId: null });
    if (id) await borrarImagen(id);
  };

  return (
    <div className="retrato">
      <Anillo nombre={nombre} imagenId={personaje.retratoId} lado={11} />
      <div className="acciones">
        <button type="button" className="accion" onClick={() => archivo.current?.click()}>
          {personaje.retratoId ? 'Cambiar' : 'Subir retrato'}
        </button>
        {personaje.retratoId && (
          <button type="button" className="accion callada" onClick={() => void quitar()}>Quitar</button>
        )}
      </div>
      <input
        ref={archivo}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void subir(f);
          e.target.value = '';
        }}
      />
      {fallo && <p className="alerta menor" role="alert">{fallo}</p>}
    </div>
  );
}

function Categorias({ personaje, ficha, catalogo, set }: PropsPestana) {
  const categorias = useColeccion(catalogo, 'categorias');
  const cambiar = (i: number, cambios: Partial<Personaje['categorias'][number]>) =>
    set({ categorias: personaje.categorias.map((c, j) => (j === i ? { ...c, ...cambios } : c)) });
  const m = ficha.multiclase;
  return (
    <section className="panel">
      <h2>Categoría y nivel</h2>
      <ul className="filas-editor">
        {personaje.categorias.map((c, i) => (
          <li key={i} className="fila-categoria">
            <select
              value={c.categoria}
              aria-label={`Categoría ${i + 1}`}
              onChange={(e) => cambiar(i, { categoria: e.target.value })}
            >
              <option value="">Elige categoría</option>
              {categorias.map((x) => (
                <option key={x.categoria} value={x.categoria}>{x.categoria}</option>
              ))}
            </select>
            <Numero
              min={0}
              valor={c.nivel}
              aria-label={`Niveles en categoría ${i + 1}`}
              onCambiar={(nivel) => cambiar(i, { nivel })}
            />
            {personaje.categorias.length > 1 && (
              <button
                type="button"
                className="accion callada solo-icono"
                aria-label={`Quitar ${c.categoria || `la categoría ${i + 1}`}`}
                onClick={() => set({ categorias: personaje.categorias.filter((_, j) => j !== i) })}
              >
                <Icono nombre="cerrar" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="acciones">
        {personaje.categorias.length < MAX_CATEGORIAS && (
          <button
            type="button"
            className="accion"
            onClick={() => set({ categorias: [...personaje.categorias, { categoria: '', nivel: 1 }] })}
          >
            <Icono nombre="mas" /> Añadir categoría
          </button>
        )}
        <span className="menor debil">Con más de una es multiclase, y cada cambio cuesta PD.</span>
      </p>
      {m.cambios.length > 0 && (
        <p className="tenue">
          {m.cambios.map((c) => `De ${c.desde} a ${c.hacia}, ${c.coste} PD`).join('. ')}. Nivel{' '}
          <strong>{m.nivelTotal}</strong>: de {m.pdTotales} PD quedan <strong>{m.pdDisponibles}</strong>.
        </p>
      )}
    </section>
  );
}

/**
 * La experiencia se escribe a mano: los puntos los reparte el Director de Juego cuando le
 * parece, y no hay regla que los deduzca de nada. Lo único que hace la aplicación es decir
 * cuánto falta para el siguiente nivel — subir es una decisión de la mesa, no una cuenta.
 */
function notaExperiencia({ ficha }: PropsPestana): string {
  const x = ficha.experiencia;
  if (x.siguienteNivel <= 0) return 'Sin tabla de experiencia cargada.';
  if (x.puedeSubir) {
    return `Ya llega a los ${x.siguienteNivel} del nivel ${ficha.nivel + 1}: puede subir cuando lo decidáis.`;
  }
  const ajuste = ficha.ajusteNivel > 0 ? ` con el ajuste de nivel +${ficha.ajusteNivel}` : '';
  return `Para el nivel ${ficha.nivel + 1} hacen falta ${x.siguienteNivel}${ajuste}. Faltan ${x.faltan}.`;
}

export function Identidad(props: PropsPestana & { campanas: { id: string; nombre: string; mia: boolean }[] }) {
  const { personaje, datos, catalogo, campanas, set } = props;
  const razas = useColeccion(catalogo, 'razas');
  return (
    <>
      <section className="panel con-retrato">
        <h2>Quién es</h2>
        <Retrato personaje={personaje} set={set} />
        <div className="rejilla">
          <div className="campo ancho">
            <label htmlFor="nombre">Nombre</label>
            <input id="nombre" value={personaje.nombre} onChange={(e) => set({ nombre: e.target.value })} />
          </div>
          <div className="campo">
            <label htmlFor="raza">Raza</label>
            <select id="raza" value={personaje.raza} onChange={(e) => set({ raza: e.target.value })}>
              <option value="">Elige raza</option>
              {razas.map((r) => <option key={r.raza} value={r.raza}>{r.raza}</option>)}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="sexo">Sexo</label>
            <select
              id="sexo"
              value={personaje.sexo ?? 'Hombre'}
              onChange={(e) => set({ sexo: e.target.value as 'Hombre' | 'Mujer' })}
            >
              <option>Hombre</option>
              <option>Mujer</option>
            </select>
          </div>
          <div className="campo">
            <label htmlFor="jugador">Jugador</label>
            <input id="jugador" value={personaje.jugador ?? ''} onChange={(e) => set({ jugador: e.target.value })} />
          </div>
          {/*
            * De qué campaña es. Es lo que decide si el máster la ve: sólo ve las fichas de su
            * campaña. Antes una ficha sólo entraba en una campaña si se creaba con ella
            * activa, y una importada del Excel o hecha antes de unirse no había forma de
            * meterla.
            */}
          <div className="campo">
            <label htmlFor="campana-ficha">Campaña</label>
            <select
              id="campana-ficha"
              value={personaje.campanaId ?? ''}
              onChange={(e) => set({ campanaId: e.target.value || null })}
            >
              <option value="">Sin campaña</option>
              {campanas.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}{c.mia ? ', la llevas tú' : ''}</option>
              ))}
              {personaje.campanaId && !campanas.some((c) => c.id === personaje.campanaId) && (
                <option value={personaje.campanaId}>Una campaña que no está en este aparato</option>
              )}
            </select>
            <small>Quien la dirija podrá ver esta ficha; los demás jugadores, no.</small>
          </div>
        </div>
        {tieneOpcionesRaza(personaje.raza) && (
          <OpcionesRazaEditor
            raza={personaje.raza}
            opciones={personaje.opcionesRaza ?? {}}
            onCambiar={(opcionesRaza) => set({ opcionesRaza })}
          />
        )}
        {datos.raza?.descripciones && (
          <p className="tenue"><strong>Lo que da ser {personaje.raza}:</strong> {datos.raza.descripciones}</p>
        )}
      </section>

      <Categorias {...props} />

      <section className="panel">
        <h2>Experiencia</h2>
        <div className="rejilla">
          <CampoNumero
            id="experiencia"
            etiqueta="Puntos de Experiencia"
            nota={notaExperiencia(props)}
            min={0}
            valor={personaje.experiencia ?? 0}
            onCambiar={(experiencia) => set({ experiencia })}
          />
        </div>
      </section>

      <section className="panel">
        <h2>Notas</h2>
        <div className="campo">
          <label htmlFor="notas">Lo que quieras tener a mano. Sale al final de la ficha.</label>
          <textarea id="notas" rows={4} value={personaje.notas ?? ''} onChange={(e) => set({ notas: e.target.value })} />
        </div>
      </section>
    </>
  );
}
