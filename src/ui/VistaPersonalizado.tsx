import { useRef, useState, type ReactNode } from 'react';
import { ErrorImagen, guardarImagen } from '../almacen/imagenes';
import { ESQUEMAS, type Campo, type EsquemaColeccion } from '../datos/esquemas';
import { PERSONALIZADOS_VACIOS, type Personalizados } from '../datos/paquetes';
import type { NombreColeccion } from '../datos/tipos';
import { useDialogos } from './Dialogos';
import { Icono } from './Icono';
import { Imagen } from './Imagen';
import { Numero } from './Numero';
import { cuenta } from './Seccion';

type Entrada = Record<string, unknown>;
type Par = { nombre: string; valor: string };

interface PropsCampo {
  id: string;
  campo: Campo;
  valor: unknown;
  onCambiar: (v: unknown) => void;
  /** El nombre de la entrada, para ponérselo a la imagen que se suba. */
  nombre: string;
  campanaId: string | null;
}

/**
 * Una imagen propia, subida desde aquí mismo.
 *
 * Se guarda en la Galería como «objeto» y **con la campaña puesta**: es lo que permite que los
 * jugadores la vean en el mapa, porque las políticas de la nube dejan a la mesa ver las
 * imágenes de su campaña y nada más. Quitarla no la borra de la Galería: puede estar en un mapa.
 */
function CampoImagen({ id, valor, onCambiar, nombre, campanaId }: PropsCampo) {
  const { avisar } = useDialogos();
  const archivo = useRef<HTMLInputElement>(null);
  const actual = typeof valor === 'string' && valor ? valor : null;
  return (
    <div className="acciones">
      {actual && <Imagen id={actual} alt={nombre} className="miniatura-propia" />}
      <button id={id} type="button" className="accion" onClick={() => archivo.current?.click()}>
        {actual ? 'Cambiar imagen' : 'Subir imagen'}
      </button>
      {actual && <button type="button" className="accion callada" onClick={() => onCambiar(null)}>Quitarla</button>}
      <input
        ref={archivo}
        type="file"
        accept="image/*"
        aria-label={`Archivo de imagen para ${nombre || 'esta entrada'}`}
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const img = await guardarImagen(f, { tipo: 'objeto', nombre: nombre || f.name, campanaId });
            onCambiar(img.id);
          } catch (err) {
            avisar(err instanceof ErrorImagen ? err.message : 'No se ha podido subir la imagen.', { tono: 'error' });
          }
        }}
      />
    </div>
  );
}

/** Características con el nombre que la mesa quiera, una fila por cada una. */
function CampoLista({ id, campo, valor, onCambiar }: PropsCampo) {
  const filas: Par[] = Array.isArray(valor) ? (valor as Par[]) : [];
  const cambiar = (i: number, cambio: Partial<Par>) =>
    onCambiar(filas.map((f, j) => (j === i ? { ...f, ...cambio } : f)));
  return (
    <>
      {filas.map((f, i) => (
        <div key={i} className="par">
          <input
            aria-label={`Característica ${i + 1}`}
            placeholder={i === 0 ? campo.pista?.split('…')[0].split(',')[0] : 'Nombre'}
            value={f.nombre}
            onChange={(e) => cambiar(i, { nombre: e.target.value })}
          />
          <input
            aria-label={`Valor de la característica ${i + 1}`}
            placeholder="Valor"
            value={f.valor}
            onChange={(e) => cambiar(i, { valor: e.target.value })}
          />
          <button
            type="button"
            className="accion callada solo-icono"
            aria-label={`Quitar ${f.nombre || `la característica ${i + 1}`}`}
            onClick={() => onCambiar(filas.filter((_, j) => j !== i))}
          >
            <Icono nombre="cerrar" />
          </button>
        </div>
      ))}
      <p>
        <button id={id} type="button" className="accion" onClick={() => onCambiar([...filas, { nombre: '', valor: '' }])}>
          Añadir característica
        </button>
      </p>
    </>
  );
}

function CampoPropio(props: PropsCampo) {
  const { id, campo, valor, onCambiar } = props;
  const texto = String(valor ?? '');
  let control: ReactNode;
  switch (campo.tipo) {
    case 'imagen':
      control = <CampoImagen {...props} />;
      break;
    case 'lista':
      control = <CampoLista {...props} />;
      break;
    case 'numero':
      control = <Numero id={id} valor={typeof valor === 'number' ? valor : 0} onCambiar={onCambiar} />;
      break;
    case 'opcion':
      control = (
        <select id={id} value={texto} onChange={(e) => onCambiar(e.target.value)}>
          <option value="">Sin elegir</option>
          {campo.opciones?.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      );
      break;
    case 'parrafo':
      control = <textarea id={id} rows={3} value={texto} placeholder={campo.pista} onChange={(e) => onCambiar(e.target.value)} />;
      break;
    default:
      control = <input id={id} value={texto} placeholder={campo.pista} onChange={(e) => onCambiar(e.target.value)} />;
  }
  return (
    <div className={`campo${esAncho(campo) ? ' ancho' : ''}`}>
      <label htmlFor={id}>{campo.etiqueta}</label>
      {control}
    </div>
  );
}

/** Los que ocupan una fila entera. */
const esAncho = (c: Campo) => c.tipo === 'parrafo' || c.tipo === 'lista' || c.tipo === 'imagen';

function Propia({
  esquema,
  entrada,
  indice,
  abierta,
  onCambiar,
  onBorrar,
  campanaId,
}: {
  esquema: EsquemaColeccion;
  entrada: Entrada;
  indice: number;
  /** La que se acaba de añadir se abre sola. */
  abierta: boolean;
  onCambiar: (e: Entrada) => void;
  onBorrar: () => void;
  campanaId: string | null;
}) {
  const [inicial] = useState(abierta);
  const nombre = String(entrada[esquema.clave] ?? '');
  const sueltos = esquema.campos.filter((c) => !c.grupo);
  const grupos = [...new Set(esquema.campos.flatMap((c) => (c.grupo ? [c.grupo] : [])))];
  const campo = (c: Campo) => (
    <CampoPropio
      key={c.clave}
      id={`${esquema.coleccion}-${indice}-${c.clave}`}
      campo={c}
      valor={entrada[c.clave]}
      onCambiar={(v) => onCambiar({ ...entrada, [c.clave]: v })}
      nombre={nombre}
      campanaId={campanaId}
    />
  );
  return (
    <details className="entrada-propia" open={inicial}>
      <summary><strong>{nombre || 'Sin nombre'}</strong></summary>
      <div className="cuerpo">
        <div className="rejilla">{sueltos.filter((c) => !esAncho(c)).map(campo)}</div>
        {grupos.map((g) => (
          <fieldset key={g}>
            <legend>{g}</legend>
            <div className="rejilla corta">{esquema.campos.filter((c) => c.grupo === g).map(campo)}</div>
          </fieldset>
        ))}
        {sueltos.filter(esAncho).map(campo)}
        <p>
          <button type="button" className="accion peligro" onClick={onBorrar}>Borrar</button>
        </p>
      </div>
    </details>
  );
}

/** Lo que la mesa se inventa: razas, armas, ventajas, conjuros… Vive dentro de la campaña. */
export function VistaPersonalizado({
  personalizados,
  onCambiar,
  campanaId = null,
}: {
  personalizados: Personalizados;
  onCambiar: (p: Personalizados) => void;
  /** La campaña dueña: las imágenes que se suban aquí son suyas, y así la mesa las ve. */
  campanaId?: string | null;
}) {
  const { confirmar, avisar } = useDialogos();
  const propio: Personalizados = { ...PERSONALIZADOS_VACIOS, ...personalizados };
  const cuantas = (c: NombreColeccion) => (propio[c] ?? []).length;
  // Si ya hay algo, se abre por ahí.
  const [coleccion, setColeccion] = useState<NombreColeccion>(
    () => ESQUEMAS.find((e) => cuantas(e.coleccion) > 0)?.coleccion ?? 'razas',
  );
  const [reciente, setReciente] = useState<number | null>(null);
  const esquema = ESQUEMAS.find((e) => e.coleccion === coleccion) ?? ESQUEMAS[0];
  const entradas = (propio[coleccion] ?? []) as unknown as Entrada[];
  const conAlgo = ESQUEMAS.filter((e) => cuantas(e.coleccion) > 0);

  const guardar = (nuevas: Entrada[]) => onCambiar({ ...propio, [coleccion]: nuevas as never });
  const elegir = (c: NombreColeccion) => {
    setColeccion(c);
    setReciente(null);
  };

  const borrar = async (i: number) => {
    const nombre = String(entradas[i][esquema.clave] ?? '') || 'esta entrada';
    const si = await confirmar({
      titulo: `¿Borrar «${nombre}»?`,
      texto: 'Las fichas que la usen se quedan con el nombre apuntado, pero sin sus números.',
      confirmar: 'Borrar',
      peligro: true,
    });
    if (!si) return;
    guardar(entradas.filter((_, j) => j !== i));
    avisar(`«${nombre}» se ha borrado.`);
  };

  return (
    <>
      <section className="panel">
        <h2>Lo que os inventáis vosotros</h2>
        <p className="tenue">
          Sale junto a lo de los manuales al hacer las fichas. Si le pones el nombre de algo oficial,
          lo tuyo lo sustituye en esta campaña.
        </p>
        <div className="campo elegir-coleccion">
          <label htmlFor="coleccion">Qué quieres crear</label>
          <select id="coleccion" value={coleccion} onChange={(e) => elegir(e.target.value as NombreColeccion)}>
            {ESQUEMAS.map((e) => (
              <option key={e.coleccion} value={e.coleccion}>
                {e.plural}{cuantas(e.coleccion) > 0 ? ` (${cuantas(e.coleccion)})` : ''}
              </option>
            ))}
          </select>
        </div>
        {conAlgo.length > 0 && (
          <p className="ya-teneis">
            <span className="debil">Ya tenéis </span>
            {conAlgo.map((e, i) => (
              <span key={e.coleccion}>
                {i > 0 && ', '}
                <button type="button" className="enlace" onClick={() => elegir(e.coleccion)}>
                  {cuenta(cuantas(e.coleccion), e.singular, e.plural.toLowerCase())}
                </button>
              </span>
            ))}
          </p>
        )}
      </section>

      <section className="panel">
        <h2>{esquema.plural}</h2>
        <p className="tenue">{esquema.ayuda}</p>
        {entradas.map((entrada, i) => (
          <Propia
            key={`${coleccion}-${i}-${entradas.length}`}
            esquema={esquema}
            entrada={entrada}
            indice={i}
            abierta={i === reciente}
            onCambiar={(e) => guardar(entradas.map((x, j) => (j === i ? e : x)))}
            onBorrar={() => void borrar(i)}
            campanaId={campanaId}
          />
        ))}
        <p>
          <button
            type="button"
            className="accion primaria"
            onClick={() => {
              setReciente(entradas.length);
              guardar([...entradas, { [esquema.clave]: '' }]);
            }}
          >
            <Icono nombre="mas" /> Añadir {esquema.singular}
          </button>
        </p>
      </section>
    </>
  );
}
