import { useMemo, useRef, useState } from 'react';
import type { Enemigo } from '../almacen/almacen';
import { ErrorImagen, borrarImagen, guardarImagen } from '../almacen/imagenes';
import { LOS_QUE_CAMINARON, type Catalogo } from '../datos/paquetes';
import type { CriaturaManual } from '../datos/tipos';
import { desdeManual } from '../motor/bestiario';
import { TIPOS_DANO, type TipoDano } from '../motor/combate';
import { Anillo } from './Anillo';
import { Buscador } from './Buscador';
import { Dato } from './Dato';
import { Dialogo, useDialogos } from './Dialogos';
import { useColeccion } from './estado';
import { useEnemigos } from './estadoCombate';
import { NOMBRE_DANO } from './nombres';
import { CampoNumero, Numero } from './Numero';
import { ir } from './ruta';
import { contiene } from './texto';

/** Las cifras que se miran al meter a alguien en un combate. */
const CIFRAS: { clave: 'puntosVida' | 'turno' | 'ataque' | 'defensa' | 'dano'; id: string; texto: string }[] = [
  { clave: 'puntosVida', id: 'pv', texto: 'Puntos de Vida' },
  { clave: 'turno', id: 'turno', texto: 'Turno' },
  { clave: 'ataque', id: 'ataque', texto: 'Ataque' },
  { clave: 'defensa', id: 'defensa', texto: 'Defensa' },
  { clave: 'dano', id: 'dano', texto: 'Daño' },
];

function FichaEnemigo({
  enemigo,
  reciente,
  onCambiar,
  onBorrar,
}: {
  enemigo: Enemigo;
  /** El que se acaba de crear se abre solo, para ponerle nombre. */
  reciente: boolean;
  onCambiar: (e: Enemigo) => void;
  onBorrar: () => void;
}) {
  const { avisar } = useDialogos();
  const archivo = useRef<HTMLInputElement>(null);
  const [inicial] = useState(reciente);
  const set = (cambios: Partial<Enemigo>) => onCambiar({ ...enemigo, ...cambios });
  const id = (campo: string) => `enemigo-${enemigo.id}-${campo}`;
  const nombre = enemigo.nombre || 'Sin nombre';

  const subirImagen = async (f: File) => {
    try {
      const anterior = enemigo.imagenId;
      const img = await guardarImagen(f, { tipo: 'enemigo', nombre, campanaId: enemigo.campanaId });
      set({ imagenId: img.id });
      if (anterior) await borrarImagen(anterior);
    } catch (e) {
      avisar(e instanceof ErrorImagen ? e.message : 'No se ha podido subir la imagen.', { tono: 'error' });
    }
  };

  return (
    <details className="enemigo" open={inicial}>
      <summary>
        <Anillo nombre={nombre} imagenId={enemigo.imagenId} lado={3} sencillo />
        <span className="quien">
          <strong>{nombre}</strong>
          {enemigo.tipo && <small>{enemigo.tipo}</small>}
        </span>
        <span className="fila-datos">
          <Dato nombre="Vida" valor={enemigo.puntosVida} />
          <Dato nombre="Turno" valor={enemigo.turno} />
          <Dato nombre="Ataque" valor={enemigo.ataque} />
          <Dato nombre={enemigo.tipoDefensa} valor={enemigo.defensa} />
          <Dato nombre={`Daño ${enemigo.tipoDano}`} valor={enemigo.dano} />
        </span>
      </summary>
      <div className="cuerpo">
        <div className="con-retrato">
          <div className="retrato">
            <Anillo nombre={nombre} imagenId={enemigo.imagenId} sencillo />
            <button type="button" className="accion" onClick={() => archivo.current?.click()}>
              {enemigo.imagenId ? 'Cambiar imagen' : 'Poner imagen'}
            </button>
            <input
              ref={archivo}
              type="file"
              accept="image/*"
              aria-label={`Archivo de imagen de ${nombre}`}
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void subirImagen(f);
                e.target.value = '';
              }}
            />
          </div>
          <div>
            <div className="rejilla">
              <div className="campo">
                <label htmlFor={id('nombre')}>Nombre</label>
                <input id={id('nombre')} autoFocus={inicial} value={enemigo.nombre} onChange={(e) => set({ nombre: e.target.value })} />
              </div>
              <div className="campo">
                <label htmlFor={id('tipo')}>Tipo</label>
                <input
                  id={id('tipo')}
                  value={enemigo.tipo ?? ''}
                  placeholder="Bestia, no muerto, humano…"
                  onChange={(e) => set({ tipo: e.target.value })}
                />
              </div>
            </div>
            <div className="rejilla corta">
              {CIFRAS.map((c) => (
                <CampoNumero
                  key={c.clave}
                  id={id(c.id)}
                  etiqueta={c.texto}
                  valor={enemigo[c.clave]}
                  onCambiar={(v) => set({ [c.clave]: v })}
                />
              ))}
              <div className="campo">
                <label htmlFor={id('tipodef')}>Se defiende con</label>
                <select
                  id={id('tipodef')}
                  value={enemigo.tipoDefensa}
                  onChange={(e) => set({ tipoDefensa: e.target.value as Enemigo['tipoDefensa'] })}
                >
                  <option>Parada</option>
                  <option>Esquiva</option>
                </select>
              </div>
              <div className="campo">
                <label htmlFor={id('tipodano')}>Tipo de daño</label>
                <select id={id('tipodano')} value={enemigo.tipoDano} onChange={(e) => set({ tipoDano: e.target.value as TipoDano })}>
                  {TIPOS_DANO.map((t) => <option key={t} value={t}>{NOMBRE_DANO[t]} ({t})</option>)}
                </select>
              </div>
            </div>
          </div>
        </div>

        <fieldset className="ta-enemigo">
          <legend>Tipo de Armadura</legend>
          {TIPOS_DANO.map((t) => (
            <label key={t}>
              <abbr title={NOMBRE_DANO[t]}>{t}</abbr>
              <Numero
                min={0}
                max={12}
                valor={enemigo.TA[t] ?? 0}
                aria-label={`TA ${t} de ${nombre}`}
                onCambiar={(v) => set({ TA: { ...enemigo.TA, [t]: v } })}
              />
            </label>
          ))}
        </fieldset>

        <div className="campo">
          <label htmlFor={id('notas')}>Notas</label>
          <textarea
            id={id('notas')}
            rows={Math.min(14, Math.max(3, (enemigo.notas ?? '').split('\n').length + 1))}
            value={enemigo.notas ?? ''}
            placeholder="Tácticas, debilidades, cómo se comporta…"
            onChange={(e) => set({ notas: e.target.value })}
          />
        </div>
        <p>
          <button type="button" className="accion peligro" onClick={onBorrar}>Borrar</button>
        </p>
      </div>
    </details>
  );
}

/** Buscar una criatura entre las que describen los manuales y traerla con sus números. */
function CriaturasDelManual({
  criaturas,
  onTraer,
  onCerrar,
}: {
  criaturas: CriaturaManual[];
  onTraer: (c: CriaturaManual) => void;
  onCerrar: () => void;
}) {
  const [busqueda, setBusqueda] = useState('');
  const visibles = criaturas.filter((c) => contiene(`${c.criatura} ${c.clase ?? ''} nivel ${c.nivel}`, busqueda));
  return (
    <Dialogo titulo="Traer una criatura del manual" onCerrar={onCerrar} ancho>
      <p className="tenue">
        Se copian su vida, turno, ataque, defensa, daño y armadura. Todo lo demás —poderes,
        resistencias, disciplinas— va entero a las notas.
      </p>
      <Buscador etiqueta="Buscar por nombre, clase o nivel" valor={busqueda} onCambiar={setBusqueda} />
      <ul className="filas">
        {visibles.map((c) => {
          const e = desdeManual(c);
          return (
            <li key={c.criatura}>
              <button type="button" className="fila" onClick={() => onTraer(c)}>
                <strong>{c.criatura}</strong>
                <span className="menor debil">
                  {e.tipo} · Vida {e.puntosVida} · Turno {e.turno} · Ataque {e.ataque}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {visibles.length === 0 && <p className="debil">Ninguna coincide con «{busqueda}».</p>}
    </Dialogo>
  );
}

/** Los enemigos y PNJ de la mesa: lo justo para resolver un combate. */
export function VistaBestiario({ campanaId, catalogo }: { campanaId: string | null; catalogo: Catalogo }) {
  const { enemigos, guardar, crear, borrar } = useEnemigos(campanaId);
  const { confirmar, avisar } = useDialogos();
  const manual = useColeccion(catalogo, 'bestiario');
  const [busqueda, setBusqueda] = useState('');
  const [reciente, setReciente] = useState<string | null>(null);
  const [trayendo, setTrayendo] = useState(false);
  const conCriaturas = catalogo.paquetesActivos.some((p) => p.id === LOS_QUE_CAMINARON.id);
  const visibles = useMemo(
    () => enemigos.filter((e) => contiene(`${e.nombre} ${e.tipo ?? ''}`, busqueda)),
    [enemigos, busqueda],
  );

  const quitar = async (e: Enemigo) => {
    const si = await confirmar({
      titulo: `¿Borrar a «${e.nombre || 'Sin nombre'}»?`,
      texto: 'Se quita del bestiario. En los combates en los que ya esté, se queda con lo que tenía.',
      confirmar: 'Borrar',
      peligro: true,
    });
    if (!si) return;
    await borrar(e.id);
    avisar(`«${e.nombre || 'Sin nombre'}» se ha borrado.`);
  };

  const nuevo = async () => {
    setBusqueda('');
    setReciente((await crear()).id);
  };

  return (
    <div className="pagina">
      <header className="cabecera-pagina">
        <div>
          <h1>Bestiario</h1>
          <p>
            Enemigos y PNJ, con lo justo para resolver un combate.
            {campanaId ? ' Son los de esta campaña, y sólo los ves tú.' : ' Sin campaña activa, aquí salen los que no son de ninguna.'}
          </p>
        </div>
        <div className="acciones">
          {manual.length > 0 && (
            <button type="button" className="accion primaria" onClick={() => setTrayendo(true)}>Traer del manual</button>
          )}
          <button type="button" className={manual.length > 0 ? 'accion' : 'accion primaria'} onClick={() => void nuevo()}>
            Nuevo enemigo
          </button>
        </div>
      </header>

      {enemigos.length === 0 ? (
        <div className="vacio">
          <h2>Aquí no hay nadie todavía</h2>
          {conCriaturas ? (
            <p>Trae una de las criaturas de tus manuales, o crea la tuya desde cero.</p>
          ) : (
            <>
              <p>
                Crea el primero y podrás meterlo en un combate. Las criaturas ya hechas vienen en «
                {LOS_QUE_CAMINARON.nombre}», que no está activo aquí.
              </p>
              {campanaId && (
                <p>
                  <button type="button" className="enlace" onClick={() => ir(['campanas', 'ajustes'])}>
                    Elegir los manuales de la campaña
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      ) : (
        <section className="panel">
          {enemigos.length > 6 && <Buscador etiqueta="Buscar en el bestiario" valor={busqueda} onCambiar={setBusqueda} />}
          {visibles.map((e) => (
            <FichaEnemigo
              key={e.id}
              enemigo={e}
              reciente={e.id === reciente}
              onCambiar={(x) => void guardar(x)}
              onBorrar={() => void quitar(e)}
            />
          ))}
          {visibles.length === 0 && <p className="debil">Ninguno coincide con «{busqueda}».</p>}
        </section>
      )}

      {trayendo && (
        <CriaturasDelManual
          criaturas={manual}
          onCerrar={() => setTrayendo(false)}
          onTraer={(c) => {
            setTrayendo(false);
            setBusqueda('');
            void crear(desdeManual(c)).then((e) => {
              setReciente(e.id);
              avisar(`«${c.criatura}» ya está en tu bestiario.`);
            });
          }}
        />
      )}
    </div>
  );
}
