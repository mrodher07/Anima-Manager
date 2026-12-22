import { useMemo, useState } from 'react';
import type { Catalogo } from '../datos/paquetes';
import type { EfectoTecnica, TipoEfectoTecnica } from '../datos/tipos';
import { CARACTERISTICAS_KI } from '../motor/ki';
import {
  ASALTOS_SOSTENIDA,
  CM_POR_DESCUENTO,
  MAX_DESCUENTO_CM,
  MAX_REDUCCION_KI,
  NIVELES,
  calcularTecnica,
  disenoVacio,
  leerCaracteristicas,
  puedeCrearNivel,
  repartoPorDefecto,
  resumirCoste,
  type CatalogoTecnicas,
  type DisenoTecnica,
  type EfectoElegido,
  type NivelTecnica,
} from '../motor/tecnicas';
import { useDialogos } from './Dialogos';
import { useColeccion } from './estado';
import { Icono } from './Icono';
import { CampoNumero } from './Numero';

interface Props {
  /** Técnicas propias que ya tiene el personaje, para la regla de árbol. */
  propias: DisenoTecnica[];
  /** Niveles de todas sus Técnicas, incluidas las del compendio. Las propias, al final. */
  nivelesConocidos: number[];
  tecnicasDesvinculadas: boolean;
  catalogo: Catalogo;
  onCambiar: (t: DisenoTecnica[]) => void;
}

const NIVEL_NOMBRE: Record<NivelTecnica, string> = { 1: 'Básica', 2: 'Mayor', 3: 'Arcana' };
/** Lo que encarece el CM hacerla Mantenida, por nivel. */
const CM_MANTENIDA: Record<NivelTecnica, number> = { 1: 10, 2: 20, 3: 30 };

const mismo = (a: string | undefined, b: string | undefined) =>
  (a ?? '').toLowerCase() === (b ?? '').toLowerCase();

/** Un efecto dentro del diseño: elegir opción, marcarlo Primario y repartir su Ki. */
function FilaEfecto({
  id,
  elegido,
  catalogo,
  onCambiar,
  onBorrar,
  onPrimario,
}: {
  id: string;
  elegido: EfectoElegido;
  catalogo: CatalogoTecnicas;
  onCambiar: (e: EfectoElegido) => void;
  onBorrar: () => void;
  onPrimario: () => void;
}) {
  const { opciones, fichas } = catalogo;
  const opcion = opciones.find((o) => o.referencia === elegido.referencia);
  const fichaDe = (o: EfectoTecnica | undefined) => fichas.find((f) => mismo(f.efecto, o?.efecto));
  const ficha = fichaDe(opcion);
  const cars = leerCaracteristicas(ficha?.caracteristicas);
  const recargoDe = (c: string) => cars.alternativas.find((a) => a.caracteristica === c)?.recargo ?? 0;

  const kiBase = elegido.primario ? (opcion?.kiPrincipal ?? 0) : (opcion?.kiSecundaria ?? 0);
  const recargo = CARACTERISTICAS_KI
    .filter((c) => (elegido.reparto[c] ?? 0) > 0 && c !== cars.principal)
    .reduce((t, c) => t + recargoDe(c), 0);
  const necesario = kiBase + recargo;
  const repartido = CARACTERISTICAS_KI.reduce((t, c) => t + (elegido.reparto[c] ?? 0), 0);
  const disponibles = cars.principal ? [cars.principal, ...cars.alternativas.map((a) => a.caracteristica)] : [];

  return (
    <fieldset className="regla">
      <legend className="solo-lector">{opcion?.efecto ?? 'Efecto'}</legend>
      <div className="campo">
        <label htmlFor={`${id}-efecto`}>Efecto</label>
        <select
          id={`${id}-efecto`}
          value={elegido.referencia}
          onChange={(e) => {
            const nueva = opciones.find((o) => o.referencia === e.target.value);
            onCambiar({
              ...elegido,
              referencia: e.target.value,
              reparto: nueva ? repartoPorDefecto(nueva, fichaDe(nueva), elegido.primario) : {},
            });
          }}
        >
          {opciones.map((o) => (
            <option key={o.referencia} value={o.referencia}>
              {o.efecto}, {o.opcion} ({o.CM} CM, nivel {o.nivel ?? 1})
            </option>
          ))}
        </select>
        <small>{[ficha?.tipo, ficha?.clase].filter(Boolean).join(', ')}</small>
      </div>

      <label className="opcion">
        <input type="radio" name={`${id.replace(/-\d+$/, '')}-primario`} checked={elegido.primario} onChange={onPrimario} />
        <span>
          Es el Efecto Primario
          <small>Sale más barato en Ki, y toda Técnica tiene uno y sólo uno.</small>
        </span>
      </label>

      <div className="reparto">
        {disponibles.map((c) => (
          <CampoNumero
            key={c}
            id={`${id}-${c}`}
            etiqueta={c === cars.principal ? c : `${c}, recarga ${recargoDe(c)}`}
            min={0}
            valor={elegido.reparto[c] ?? 0}
            onCambiar={(n) => onCambiar({ ...elegido, reparto: { ...elegido.reparto, [c]: n } })}
          />
        ))}
      </div>
      <div className="acciones">
        <span className={repartido === necesario ? 'tenue' : 'alerta'}>
          Cuesta {necesario} de Ki{recargo > 0 && ` (${kiBase} y ${recargo} de recargo)`}
          {repartido === necesario ? ', y están repartidos' : ` y has repartido ${repartido}`}. Pide {opcion?.CM ?? 0} CM.
        </span>
        {repartido !== necesario && opcion && (
          <button
            type="button"
            className="accion"
            onClick={() => onCambiar({ ...elegido, reparto: repartoPorDefecto(opcion, ficha, elegido.primario) })}
          >
            Todo a {cars.principal ?? 'su característica'}
          </button>
        )}
        <button type="button" className="accion callada" onClick={onBorrar}>Quitar el Efecto</button>
      </div>
    </fieldset>
  );
}

function EditarTecnica({
  id,
  diseno,
  catalogo,
  guardar,
}: {
  id: string;
  diseno: DisenoTecnica;
  catalogo: CatalogoTecnicas;
  guardar: (d: DisenoTecnica) => void;
}) {
  const calc = calcularTecnica(diseno, catalogo);
  const ponerEfectos = (efectos: EfectoElegido[]) => guardar({ ...diseno, efectos });
  const anadir = () => {
    const primera = catalogo.opciones[0];
    const ficha = catalogo.fichas.find((x) => mismo(x.efecto, primera.efecto));
    const primario = diseno.efectos.length === 0;
    ponerEfectos([
      ...diseno.efectos,
      { referencia: primera.referencia, primario, reparto: repartoPorDefecto(primera, ficha, primario) },
    ]);
  };
  const rebajables = CARACTERISTICAS_KI.filter((c) => (calc.ki[c] ?? 0) > 0 || (diseno.reduccionKi[c] ?? 0) > 0);

  return (
    <div className="editar-tecnica">
      <div className="rejilla">
        <div className="campo">
          <label htmlFor={`${id}-nombre`}>Nombre</label>
          <input
            id={`${id}-nombre`}
            value={diseno.nombre}
            placeholder="Excisum Aeris"
            onChange={(e) => guardar({ ...diseno, nombre: e.target.value })}
          />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-arbol`}>Árbol</label>
          <input
            id={`${id}-arbol`}
            value={diseno.arbol ?? ''}
            placeholder="Celéritas, Ignis…"
            onChange={(e) => guardar({ ...diseno, arbol: e.target.value })}
          />
        </div>
        <div className="campo">
          <label htmlFor={`${id}-nivel`}>Nivel</label>
          <select
            id={`${id}-nivel`}
            value={diseno.nivel}
            onChange={(e) => guardar({ ...diseno, nivel: Number(e.target.value) as NivelTecnica })}
          >
            {([1, 2, 3] as NivelTecnica[]).map((n) => (
              <option key={n} value={n}>
                {n}, {NIVEL_NOMBRE[n]}: de {NIVELES[n].cmMinimo} a {NIVELES[n].cmMaximo} CM
              </option>
            ))}
          </select>
        </div>
      </div>

      {diseno.efectos.map((efecto, k) => (
        <FilaEfecto
          key={k}
          id={`${id}-${k}`}
          elegido={efecto}
          catalogo={catalogo}
          onCambiar={(e) => ponerEfectos(diseno.efectos.map((x, j) => (j === k ? e : x)))}
          // El Primario es exclusivo: marcar uno desmarca el anterior.
          onPrimario={() => ponerEfectos(diseno.efectos.map((x, j) => ({ ...x, primario: j === k })))}
          onBorrar={() => ponerEfectos(diseno.efectos.filter((_, j) => j !== k))}
        />
      ))}
      <p className="acciones">
        <button type="button" className="accion" onClick={anadir}>
          <Icono nombre="mas" /> Añadir Efecto
        </button>
      </p>

      <h3>Cuánto dura</h3>
      <label className="opcion">
        <input
          type="checkbox"
          checked={diseno.mantenida}
          onChange={(e) =>
            guardar({ ...diseno, mantenida: e.target.checked, sostenida: e.target.checked ? null : diseno.sostenida })
          }
        />
        <span>
          Mantenida
          <small>Dura mientras pagues Ki cada asalto. Cuesta {CM_MANTENIDA[diseno.nivel]} CM más.</small>
        </span>
      </label>
      <div className="rejilla">
        <div className="campo">
          <label htmlFor={`${id}-sostenida`}>Sostenimiento</label>
          <select
            id={`${id}-sostenida`}
            value={diseno.sostenida ?? ''}
            onChange={(e) =>
              guardar({
                ...diseno,
                sostenida: (e.target.value || null) as DisenoTecnica['sostenida'],
                mantenida: e.target.value ? false : diseno.mantenida,
              })
            }
          >
            <option value="">Ninguno, es instantánea</option>
            <option value="menor">Menor, {ASALTOS_SOSTENIDA.menor} asaltos</option>
            <option value="mayor">Mayor, {ASALTOS_SOSTENIDA.mayor} asaltos</option>
          </select>
        </div>
      </div>

      <h3>Alterar el coste</h3>
      <p className="menor tenue">
        Cada punto de Ki que rebajes cuesta 10 CM, hasta {MAX_REDUCCION_KI} y nunca por debajo de la mitad del coste
        base. Al revés, puedes descontar hasta {MAX_DESCUENTO_CM} CM a razón de 2 puntos de Ki por cada{' '}
        {CM_POR_DESCUENTO}.
      </p>
      <div className="reparto">
        {rebajables.map((c) => (
          <CampoNumero
            key={c}
            id={`${id}-rebaja-${c}`}
            etiqueta={`Rebajar ${c}`}
            min={0}
            valor={diseno.reduccionKi[c] ?? 0}
            onCambiar={(n) => guardar({ ...diseno, reduccionKi: { ...diseno.reduccionKi, [c]: n } })}
          />
        ))}
        <div className="campo">
          <label htmlFor={`${id}-descuento`}>Descontar CM</label>
          <select
            id={`${id}-descuento`}
            value={diseno.descuentoCM}
            onChange={(e) => guardar({ ...diseno, descuentoCM: Number(e.target.value) })}
          >
            {Array.from({ length: MAX_DESCUENTO_CM / CM_POR_DESCUENTO + 1 }, (_, n) => (
              <option key={n} value={n * CM_POR_DESCUENTO}>
                {n === 0 ? 'No' : `−${n * CM_POR_DESCUENTO} CM, +${n * 2} de Ki`}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="campo">
        <label htmlFor={`${id}-descripcion`}>Cómo se ve</label>
        <textarea
          id={`${id}-descripcion`}
          rows={2}
          placeholder="Un tajo en el aire que corta el viento y alcanza al enemigo a cincuenta metros."
          value={diseno.descripcion ?? ''}
          onChange={(e) => guardar({ ...diseno, descripcion: e.target.value })}
        />
      </div>
    </div>
  );
}

export function CreadorTecnicas({ propias, nivelesConocidos, tecnicasDesvinculadas, catalogo, onCambiar }: Props) {
  const { confirmar } = useDialogos();
  const opciones = useColeccion(catalogo, 'efectosTecnica');
  const fichas = useColeccion(catalogo, 'tiposEfectoTecnica');
  const [abierta, setAbierta] = useState<number | null>(null);
  const cat: CatalogoTecnicas = useMemo(
    () => ({ opciones: opciones as EfectoTecnica[], fichas: fichas as TipoEfectoTecnica[] }),
    [opciones, fichas],
  );

  if (cat.opciones.length === 0) return <p className="debil">Cargando la tabla de Efectos…</p>;

  // Las propias van al final de `nivelesConocidos`.
  const delCompendio = nivelesConocidos.length - propias.length;

  return (
    <>
      {propias.map((diseno, i) => {
        const calc = calcularTecnica(diseno, cat);
        const limites = NIVELES[diseno.nivel];
        // Para la regla de árbol no cuenta ella misma.
        const arbol = puedeCrearNivel(
          diseno.nivel,
          nivelesConocidos.filter((_, j) => j !== delCompendio + i),
          tecnicasDesvinculadas,
        );
        const avisos = [...(arbol.puede ? [] : [arbol.motivo]), ...calc.avisos].filter(Boolean);
        const nombre = diseno.nombre || 'Técnica sin nombre';
        return (
          <article key={i} className="tecnica-propia">
            <header>
              <div>
                <h3>{nombre}</h3>
                <p className="tenue">
                  Nivel {diseno.nivel}, {NIVEL_NOMBRE[diseno.nivel].toLowerCase()} · {calc.CM} CM · Ki:{' '}
                  {resumirCoste(calc.ki) || '—'}
                  {calc.kiMantenimiento > 0 && ` · mantenerla, ${calc.kiMantenimiento} por asalto`}
                </p>
              </div>
              <button
                type="button"
                className="accion"
                aria-expanded={abierta === i}
                onClick={() => setAbierta(abierta === i ? null : i)}
              >
                {abierta === i ? 'Cerrar' : 'Editar'}
              </button>
              <button
                type="button"
                className="accion callada solo-icono"
                aria-label={`Borrar ${nombre}`}
                onClick={async () => {
                  const si = await confirmar({
                    titulo: `¿Borrar ${nombre}?`,
                    texto: `Se pierden sus ${diseno.efectos.length} Efectos y cómo estaban repartidos.`,
                    confirmar: 'Borrar la Técnica',
                    peligro: true,
                  });
                  if (!si) return;
                  setAbierta(null);
                  onCambiar(propias.filter((_, j) => j !== i));
                }}
              >
                <Icono nombre="borrar" />
              </button>
            </header>
            {avisos.length > 0 && (
              <ul className="aviso">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>
            )}
            {abierta === i && (
              <>
                <p className="menor debil">
                  Entre {limites.cmMinimo} y {limites.cmMaximo} CM, con {limites.maxDesventajas}{' '}
                  {limites.maxDesventajas === 1 ? 'desventaja' : 'desventajas'} como mucho.
                </p>
                <EditarTecnica
                  id={`tecnica-${i}`}
                  diseno={diseno}
                  catalogo={cat}
                  guardar={(d) => onCambiar(propias.map((x, j) => (j === i ? d : x)))}
                />
              </>
            )}
          </article>
        );
      })}
      <p className="acciones">
        <button
          type="button"
          className="accion"
          onClick={() => {
            onCambiar([...propias, disenoVacio(`Técnica ${propias.length + 1}`)]);
            setAbierta(propias.length);
          }}
        >
          <Icono nombre="mas" /> Crear Técnica
        </button>
      </p>
    </>
  );
}
