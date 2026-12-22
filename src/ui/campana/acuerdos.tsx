import type { SistemaCombate } from '../../motor/combateAlternativo';
import type { Campana } from '../../almacen/almacen';
import { CORE_EXXET, PAQUETES } from '../../datos/paquetes';
import { pdPorNivel } from '../../motor/multiclase';
import { CREACION_POR_DEFECTO, type AjustesCreacion } from '../../motor/reglamento';
import { Dato } from '../Dato';
import { CampoNumero } from '../Numero';
import { cuenta } from '../Seccion';
import { enLinea } from '../texto';

/*
 * Lo que una mesa acuerda antes de que nadie escriba una ficha: con qué se empieza, cómo se
 * pelea y qué manuales valen. Son las mismas preguntas al crear la campaña y al cambiarla
 * después, así que se escriben una vez.
 */

export const creacionDe = (c: Campana): Required<AjustesCreacion> => ({
  ...CREACION_POR_DEFECTO,
  ...(c.ajustes.creacion ?? {}),
});

/** Una campaña en una línea: «Nivel 1 · 3 PC · 5 manuales · Combate Dramático». */
export function describirCampana(c: Campana): string {
  const { nivelInicial, puntosCreacion } = creacionDe(c);
  const reglas = Object.keys(c.ajustes.formulas ?? {}).length + (c.ajustes.desactivadas?.length ?? 0);
  return enLinea(
    `Nivel ${nivelInicial}`,
    `${puntosCreacion} PC`,
    cuenta(c.paquetes.length, 'manual', 'manuales', 'sin manuales'),
    c.sistemaCombate === 'dramatico' && 'Combate Dramático',
    reglas > 0 && cuenta(reglas, 'regla casera', 'reglas caseras'),
  );
}

export function AjustesDeCreacion({
  valores,
  onCambiar,
}: {
  valores: Required<AjustesCreacion>;
  onCambiar: (v: Required<AjustesCreacion>) => void;
}) {
  const oficial = CREACION_POR_DEFECTO;
  const tocado = (Object.keys(oficial) as (keyof AjustesCreacion)[]).some((k) => valores[k] !== oficial[k]);
  return (
    <>
      <div className="rejilla">
        <CampoNumero
          id="cr-nivel"
          etiqueta="Nivel de inicio"
          min={0}
          max={20}
          valor={valores.nivelInicial}
          onCambiar={(nivelInicial) => onCambiar({ ...valores, nivelInicial })}
          nota={`Son ${pdPorNivel(valores.nivelInicial)} Puntos de Desarrollo`}
        />
        <CampoNumero
          id="cr-pc"
          etiqueta="Puntos de Creación"
          min={0}
          max={20}
          valor={valores.puntosCreacion}
          onCambiar={(puntosCreacion) => onCambiar({ ...valores, puntosCreacion })}
          nota={`El manual da ${oficial.puntosCreacion}; con más, la campaña es más heroica`}
        />
        <CampoNumero
          id="cr-desv"
          etiqueta="Tope por desventajas"
          min={0}
          max={20}
          valor={valores.maximoPorDesventajas}
          onCambiar={(maximoPorDesventajas) => onCambiar({ ...valores, maximoPorDesventajas })}
          nota={`Cuántos se pueden ganar con ellas. El manual pone ${oficial.maximoPorDesventajas}`}
        />
      </div>
      {tocado && (
        <div className="acciones">
          <button type="button" className="accion callada" onClick={() => onCambiar({ ...oficial })}>
            Volver a los valores del manual
          </button>
        </div>
      )}
    </>
  );
}

const SISTEMAS: { id: SistemaCombate; texto: string; explica: string }[] = [
  { id: 'normal', texto: 'Normal', explica: 'Cada asalto dura tres segundos.' },
  {
    id: 'dramatico',
    texto: 'Combate Dramático',
    explica:
      'El primer asalto dura tres segundos y cada uno el doble que el anterior, hasta un minuto desde el quinto. ' +
      'No cambia ninguna otra regla, y el manual pide que todos lo sepan desde el principio.',
  },
];

export function SistemaDeCombate({
  valor,
  onCambiar,
}: {
  valor: SistemaCombate;
  onCambiar: (v: SistemaCombate) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Sistema de combate">
      {SISTEMAS.map((s) => (
        <label key={s.id} className="opcion">
          <input type="radio" name="sistema-combate" checked={valor === s.id} onChange={() => onCambiar(s.id)} />
          <span>{s.texto}<small>{s.explica}</small></span>
        </label>
      ))}
    </div>
  );
}

export function Manuales({ activos, onCambiar }: { activos: string[]; onCambiar: (v: string[]) => void }) {
  return (
    <>
      <p className="tenue">
        De los que marques salen las razas, las armas, las ventajas y los conjuros que se pueden
        elegir. Si dos traen lo mismo, vale lo del último.
      </p>
      <div className="columnas anchas">
        {PAQUETES.map((p) => {
          const activo = activos.includes(p.id);
          const esBasico = p.id === CORE_EXXET.id;
          return (
            <label key={p.id} className="opcion">
              <input
                type="checkbox"
                checked={activo}
                // El básico no se puede quitar: una campaña necesita al menos uno.
                disabled={esBasico}
                onChange={() => onCambiar(activo ? activos.filter((x) => x !== p.id) : [...activos, p.id])}
              />
              <span>
                {p.nombre}
                <small>{p.descripcion}{esBasico && ' Siempre está.'}</small>
              </span>
            </label>
          );
        })}
      </div>
    </>
  );
}

/** Lo que un jugador necesita saber de la mesa de su máster, sin poder tocarlo. */
export function ResumenDeMesa({ campana }: { campana: Campana }) {
  const c = creacionDe(campana);
  const manuales = PAQUETES.filter((p) => campana.paquetes.includes(p.id));
  return (
    <>
      <section className="panel">
        <h2>Cómo juega esta mesa</h2>
        <p className="tenue">Lo decide el máster. Tu ficha ya se calcula con esto.</p>
        <div className="fila-datos">
          <Dato nombre="Nivel de inicio" valor={c.nivelInicial} nota={`${pdPorNivel(c.nivelInicial)} PD`} />
          <Dato nombre="Puntos de Creación" valor={c.puntosCreacion} />
          <Dato nombre="Tope por desventajas" valor={c.maximoPorDesventajas} />
        </div>
        {campana.sistemaCombate === 'dramatico' && <p>Se pelea con el Combate Dramático.</p>}
      </section>
      <section className="panel">
        <h2>Manuales</h2>
        <ul className="columnas anchas">
          {manuales.map((m) => <li key={m.id}>{m.nombre}</li>)}
        </ul>
      </section>
    </>
  );
}
