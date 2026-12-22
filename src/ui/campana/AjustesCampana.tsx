import { usaCombate, usaMapa, type Campana } from '../../almacen/almacen';
import { AjustesDeCreacion, Manuales, SistemaDeCombate, creacionDe } from './acuerdos';

/** Los ajustes de una campaña mía. Se guardan según se tocan. */
export function AjustesCampana({
  campana,
  onGuardar,
  onBorrar,
}: {
  campana: Campana;
  onGuardar: (c: Campana) => void;
  onBorrar: () => void;
}) {
  const herramienta = (cual: 'combate' | 'mapa', puesta: boolean) =>
    onGuardar({ ...campana, herramientas: { ...campana.herramientas, [cual]: puesta } });

  return (
    <>
      <section className="panel">
        <h2>La campaña</h2>
        <div className="campo">
          <label htmlFor="camp-nombre">Nombre</label>
          <input
            id="camp-nombre"
            value={campana.nombre}
            onChange={(e) => onGuardar({ ...campana, nombre: e.target.value })}
          />
        </div>
        <div className="campo">
          <label htmlFor="camp-desc">De qué va</label>
          <textarea
            id="camp-desc"
            rows={3}
            value={campana.descripcion ?? ''}
            onChange={(e) => onGuardar({ ...campana, descripcion: e.target.value })}
          />
        </div>
      </section>

      <section className="panel">
        <h2>Con qué se empieza</h2>
        <AjustesDeCreacion
          valores={creacionDe(campana)}
          onCambiar={(creacion) => onGuardar({ ...campana, ajustes: { ...campana.ajustes, creacion } })}
        />
      </section>

      <section className="panel">
        <h2>Ayudas de la mesa</h2>
        <p className="tenue">
          No son reglas de Ánima, y apagarlas no borra nada: lo que tengáis vuelve si las encendéis.
        </p>
        <label className="opcion">
          <input type="checkbox" checked={usaCombate(campana)} onChange={(e) => herramienta('combate', e.target.checked)} />
          <span>Combate por turnos<small>Quién entra, el orden de iniciativa y a quién le toca.</small></span>
        </label>
        <label className="opcion">
          <input
            type="checkbox"
            checked={usaMapa(campana)}
            disabled={!usaCombate(campana)}
            onChange={(e) => herramienta('mapa', e.target.checked)}
          />
          <span>
            Campo de batalla
            <small>
              {usaCombate(campana)
                ? 'Un mapa con cuadrícula y cada uno en su casilla. El manual no lo usa: si jugáis de palabra, sobra.'
                : 'Necesita el combate por turnos.'}
            </small>
          </span>
        </label>
      </section>

      <section className="panel">
        <h2>Cómo se pelea</h2>
        <SistemaDeCombate
          valor={campana.sistemaCombate ?? 'normal'}
          onCambiar={(sistemaCombate) => onGuardar({ ...campana, sistemaCombate })}
        />
      </section>

      <section className="panel">
        <h2>Manuales</h2>
        <Manuales activos={campana.paquetes} onCambiar={(paquetes) => onGuardar({ ...campana, paquetes })} />
      </section>

      <section className="panel">
        <h2>Borrar</h2>
        <p className="tenue">Las fichas de los personajes no se borran: se quedan sin campaña.</p>
        <p>
          <button type="button" className="accion peligro" onClick={onBorrar}>Borrar la campaña</button>
        </p>
      </section>
    </>
  );
}
