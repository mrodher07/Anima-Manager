import { useEffect, useState } from 'react';
import { validar } from '../motor/expresiones';
import { REGLAS, type DefinicionRegla, type Reglamento } from '../motor/reglamento';
import { Buscador } from './Buscador';
import { useDialogos } from './Dialogos';
import { contiene } from './texto';

/** Una regla: su fórmula a la vista y, al abrirla, qué significa cada cosa y cómo cambiarla. */
function Regla({
  def,
  reglamento,
  onCambiar,
}: {
  def: DefinicionRegla;
  reglamento: Reglamento;
  /** Sin ella, sólo se lee. */
  onCambiar?: (nuevo: Reglamento) => void;
}) {
  const vigente = reglamento.formula(def.clave);
  const [borrador, setBorrador] = useState(vigente);
  const [error, setError] = useState<string | null>(null);
  // Si la fórmula cambia por otro lado —«volver todas a las del manual»—, se enseña la nueva.
  useEffect(() => { setBorrador(vigente); setError(null); }, [vigente]);

  const activa = reglamento.estaActiva(def.clave);
  const modificada = reglamento.estaPersonalizada(def.clave);
  const comprobacion = validar(borrador);
  const id = `formula-${def.clave}`;
  const variables = Object.entries(def.variables);

  const guardar = () => {
    try {
      onCambiar?.(reglamento.conFormula(def.clave, borrador));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <details className={`regla-mesa${activa ? '' : ' apagada'}`}>
      <summary>
        <strong>{def.nombre}</strong>
        {!activa ? (
          <span className="estado-regla">desactivada</span>
        ) : (
          <code>{vigente}</code>
        )}
        {activa && modificada && <span className="estado-regla casera">casera</span>}
      </summary>
      <div className="cuerpo">
        <p className="tenue">{def.referencia}</p>
        {onCambiar && (
          <div className="campo">
            <label htmlFor={id}>Fórmula</label>
            <textarea
              id={id}
              className="formula"
              rows={Math.min(5, 1 + Math.ceil(borrador.length / 70))}
              value={borrador}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              disabled={!activa}
              aria-label={`Fórmula de ${def.nombre}`}
              onChange={(e) => setBorrador(e.target.value)}
            />
            {!comprobacion.ok && <small className="alerta">No se entiende: {comprobacion.error}</small>}
            {error && <small className="alerta">{error}</small>}
          </div>
        )}
        {variables.length > 0 && (
          <dl className="variables">
            {variables.map(([nombre, explica]) => (
              <div key={nombre}><dt><code>{nombre}</code></dt><dd>{explica}</dd></div>
            ))}
          </dl>
        )}
        {onCambiar && (
          <div className="acciones">
            <button type="button" className="accion primaria" disabled={borrador === vigente || !comprobacion.ok || !activa} onClick={guardar}>
              Guardar fórmula
            </button>
            <button type="button" className="accion" disabled={!modificada && activa} onClick={() => onCambiar(reglamento.restablecer(def.clave))}>
              Volver a la del manual
            </button>
            {def.desactivable && (
              <button type="button" className="accion" onClick={() => onCambiar(reglamento.activar(def.clave, !activa))}>
                {activa ? 'Desactivar la regla' : 'Activar la regla'}
              </button>
            )}
          </div>
        )}
      </div>
    </details>
  );
}

/** Las reglas de la mesa: las del manual y las caseras, que cada campaña cambia a su gusto. */
export function VistaReglas({
  reglamento,
  onCambiar,
}: {
  reglamento: Reglamento;
  /** Sin ella, sólo se leen: las cambia el máster. */
  onCambiar?: (nuevo: Reglamento) => void;
}) {
  const { confirmar } = useDialogos();
  const [busqueda, setBusqueda] = useState('');
  const cambios = reglamento.cambios();
  const vistas = REGLAS.filter((r) => contiene(`${r.nombre} ${r.grupo} ${r.referencia}`, busqueda));
  const grupos = [...new Set(vistas.map((r) => r.grupo))];

  return (
    <>
      <section className="panel">
        <h2>
          {cambios.length === 0
            ? 'Jugáis con las reglas del manual'
            : cambios.length === 1 ? 'Una regla casera' : `${cambios.length} reglas caseras`}
        </h2>
        <p className="tenue">
          {cambios.length > 0 && `${cambios.map((c) => `${c.nombre} (${c.motivo})`).join(', ')}. `}
          {onCambiar
            ? 'Cualquier fórmula se puede reescribir, y las opcionales se pueden quitar. Se guarda sólo lo que cambies.'
            : 'Las decide el máster, y tu ficha ya se calcula con ellas.'}
        </p>
        {onCambiar && cambios.length > 0 && (
          <p>
            <button
              type="button"
              className="accion"
              onClick={async () => {
                const si = await confirmar({
                  titulo: '¿Volver a las reglas del manual?',
                  texto: `Se pierden las que habéis cambiado: ${cambios.map((c) => c.nombre).join(', ')}.`,
                  confirmar: 'Volver a las del manual',
                  peligro: true,
                });
                if (si) onCambiar(reglamento.restablecerTodo());
              }}
            >
              Volver todas a las del manual
            </button>
          </p>
        )}
        <Buscador etiqueta="Buscar una regla" valor={busqueda} onCambiar={setBusqueda} />
      </section>

      {grupos.length === 0 && <p className="debil">Ninguna regla se llama así.</p>}
      {grupos.map((g) => (
        <section key={g} className="panel">
          <h2>{g}</h2>
          {vistas.filter((r) => r.grupo === g).map((r) => (
            <Regla key={r.clave} def={r} reglamento={reglamento} onCambiar={onCambiar} />
          ))}
        </section>
      ))}
    </>
  );
}
