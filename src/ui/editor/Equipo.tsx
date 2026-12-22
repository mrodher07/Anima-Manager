import { TIPOS_DANO, type EscalaArma } from '../../motor/combate';
import { enMonedas, type ObjetoLlevado, type Personaje } from '../../motor/personaje';
import { Dato } from '../Dato';
import { useColeccion } from '../estado';
import { Icono } from '../Icono';
import { NOMBRE_DANO } from '../nombres';
import { CampoNumero, Numero } from '../Numero';
import { Seccion, cuenta } from '../Seccion';
import { Selector } from '../Selector';
import { numero } from '../texto';
import type { PropsPestana } from './comun';

/**
 * Las tres monedas del manual, con nombre corto para la etiqueta y largo para quien lo lee en
 * voz alta.
 */
const MONEDAS = [
  { clave: 'MO', corto: 'Oro', largo: 'Monedas de oro (MO)' },
  { clave: 'MP', corto: 'Plata', largo: 'Monedas de plata (MP)' },
  { clave: 'MC', corto: 'Cobre', largo: 'Monedas de cobre (MC)' },
] as const;

type PropsEquipo = PropsPestana & { setEquipo: (cambios: Partial<Personaje['equipo']>) => void };

/**
 * La bolsa, arriba del todo y siempre a la vista: es lo que más veces se cambia por partida.
 * Se compra algo, se cobra un trabajo, se paga la posada.
 */
function Bolsa({ personaje, ficha, setEquipo }: PropsEquipo) {
  const { equipo } = personaje;
  return (
    <section className="panel bolsa">
      <h2>Dinero y carga</h2>
      <div className="monedas">
        {MONEDAS.map(({ clave, corto, largo }) => (
          <div className="campo" key={clave}>
            <label htmlFor={`moneda-${clave}`}>{corto}</label>
            <Numero
              id={`moneda-${clave}`}
              aria-label={largo}
              min={0}
              valor={equipo.dinero?.[clave] ?? 0}
              onCambiar={(n) => setEquipo({ dinero: { ...equipo.dinero, [clave]: n } })}
            />
          </div>
        ))}
      </div>
      <div className="fila-datos">
        <Dato nombre="En la bolsa" valor={enMonedas(ficha.inventario.dinero) || '0 MC'} />
        <Dato nombre="Vale lo que lleva" valor={enMonedas(ficha.inventario.valor) || '0 MC'} />
        {/*
          * La carga, con las dos cifras de la Tabla de Fuerza debajo. Sueltos, los «4 kg» de la
          * mochila no dicen nada: lo que se quiere saber es si eso es mucho o poco para este
          * personaje. Sin Fuerza puesta todavía no hay fila en la tabla.
          */}
        <Dato
          nombre="Carga"
          valor={`${ficha.carga.equipo} kg`}
          nota={ficha.carga.natural > 0 ? `${ficha.carga.natural} sin esfuerzo, ${ficha.carga.maximo} como mucho` : undefined}
        />
        <Dato nombre="Índice de peso" valor={ficha.carga.indice} />
      </div>
    </section>
  );
}

function Armadura({ personaje, ficha, catalogo, setEquipo }: PropsEquipo) {
  const armaduras = useColeccion(catalogo, 'armaduras');
  const yelmos = useColeccion(catalogo, 'yelmos');
  const piezas = personaje.equipo.armadura;
  const p = ficha.combate.proteccion;
  return (
    <Seccion
      titulo="Armadura"
      resumen={cuenta(piezas.length, 'pieza', 'piezas', 'sin armadura')}
      abierta={piezas.length > 0}
    >
      <ul className="filas-editor">
        {piezas.map((pieza, i) => {
          const cambiar = (cambios: Partial<typeof pieza>) =>
            setEquipo({ armadura: piezas.map((x, j) => (j === i ? { ...x, ...cambios } : x)) });
          return (
            <li key={i} className="fila-pieza">
              <select
                value={pieza.armadura}
                aria-label={`Pieza de armadura ${i + 1}`}
                onChange={(e) => cambiar({ armadura: e.target.value })}
              >
                <option value="">Elige armadura</option>
                {armaduras.map((a) => (
                  <option key={a.armadura} value={a.armadura}>{a.armadura}, pide {a.requerimiento ?? 0}</option>
                ))}
                {/* Los yelmos son otra tabla de la hoja, pero protegen igual. */}
                <optgroup label="Yelmos">
                  {yelmos.map((y) => (
                    <option key={y.yelmo} value={y.yelmo}>{y.yelmo}, pide {y.requerimiento ?? 0}</option>
                  ))}
                </optgroup>
              </select>
              <CampoNumero
                id={`calidad-armadura-${i}`}
                etiqueta="Calidad"
                step={5}
                valor={pieza.calidad ?? 0}
                onCambiar={(calidad) => cambiar({ calidad })}
              />
              <button
                type="button"
                className="accion callada solo-icono"
                aria-label={`Quitar ${pieza.armadura || 'esta pieza'}`}
                onClick={() => setEquipo({ armadura: piezas.filter((_, j) => j !== i) })}
              >
                <Icono nombre="cerrar" />
              </button>
            </li>
          );
        })}
      </ul>
      <p className="acciones">
        <button
          type="button"
          className="accion"
          disabled={armaduras.length === 0}
          onClick={() => setEquipo({ armadura: [...piezas, { armadura: '' }] })}
        >
          <Icono nombre="mas" /> Añadir pieza
        </button>
      </p>
      <dl className="tipos-armadura" aria-label="Tipo de armadura contra cada daño">
        {TIPOS_DANO.map((t) => (
          <div key={t}>
            <dt><abbr title={NOMBRE_DANO[t]}>{t}</abbr></dt>
            <dd className="cifra">{p.TA[t]}</dd>
          </div>
        ))}
      </dl>
      <p className="menor tenue">
        Requerimiento {p.requisito}, penalizador natural {numero(p.penalizadorNatural)}, restricción de movimiento{' '}
        {numero(p.restriccionMovimiento)}
        {p.penalizadorAccionFisica < 0 && `, y ${numero(p.penalizadorAccionFisica)} a toda acción física`}.
      </p>
    </Seccion>
  );
}

function Armas({ personaje, ficha, catalogo, setEquipo }: PropsEquipo) {
  const armas = useColeccion(catalogo, 'armas');
  const suyas = personaje.equipo.armas;
  // La munición va dentro de su arma, no en la mano.
  const esMunicion = (tipo: unknown) => String(tipo ?? '').startsWith('Munición');
  return (
    <Seccion titulo="Armas" resumen={cuenta(suyas.length, 'equipada', 'equipadas', 'ninguna')} abierta={suyas.length > 0}>
      {suyas.map((a, i) => {
        const cambiar = (cambios: Partial<typeof a>) =>
          setEquipo({ armas: suyas.map((x, j) => (j === i ? { ...x, ...cambios } : x)) });
        const calc = ficha.combate.armas[i];
        // Fuera de la lista las municiones, salvo que ya estuviera puesta (fichas de antes).
        const empunables = armas.filter((w) => !esMunicion(w.tipoArma) || w.arma === a.arma);
        const municiones = armas.find((w) => w.arma === a.arma)?.municiones ?? [];
        const id = (campo: string) => `arma-${i}-${campo}`;
        return (
          <fieldset key={i} className="regla">
            <legend className="solo-lector">{a.arma}</legend>
            <div className="rejilla campos-arma">
              <div className="campo ancho">
                <label htmlFor={id('arma')}>Arma</label>
                <select
                  id={id('arma')}
                  value={a.arma}
                  onChange={(e) => cambiar({ arma: e.target.value, municion: undefined, calidadMunicion: undefined })}
                >
                  {empunables.map((w) => <option key={w.arma} value={w.arma}>{w.arma}</option>)}
                </select>
              </div>
              <div className="campo">
                <label htmlFor={id('escala')}>Tamaño</label>
                <select
                  id={id('escala')}
                  value={a.escala ?? 'Normal'}
                  onChange={(e) => cambiar({ escala: e.target.value as EscalaArma })}
                >
                  <option>Normal</option>
                  <option>Enorme</option>
                  <option>Gigante</option>
                </select>
              </div>
              <div className="campo">
                <label htmlFor={id('conocimiento')}>Cómo la conoce</label>
                <select
                  id={id('conocimiento')}
                  value={a.conocimiento ?? 'Conocida'}
                  onChange={(e) => cambiar({ conocimiento: e.target.value as typeof a.conocimiento })}
                >
                  <option>Conocida</option>
                  <option>Similar</option>
                  <option>Mixta</option>
                  <option>Distinta</option>
                </select>
              </div>
              <CampoNumero
                id={id('calidad')}
                etiqueta="Calidad"
                min={-5}
                max={15}
                step={5}
                valor={a.calidad ?? 0}
                onCambiar={(calidad) => cambiar({ calidad })}
              />
              {municiones.length > 0 && (
                <>
                  <div className="campo">
                    <label htmlFor={id('municion')}>Munición</label>
                    <select
                      id={id('municion')}
                      value={a.municion ?? ''}
                      onChange={(e) => cambiar({ municion: e.target.value || undefined })}
                    >
                      <option value="">Sin munición</option>
                      {municiones.map((m) => <option key={m}>{m}</option>)}
                    </select>
                  </div>
                  <CampoNumero
                    id={id('calidad-municion')}
                    etiqueta="Calidad munición"
                    min={-5}
                    max={15}
                    step={5}
                    valor={a.calidadMunicion ?? 0}
                    disabled={!a.municion}
                    onCambiar={(calidadMunicion) => cambiar({ calidadMunicion })}
                  />
                </>
              )}
            </div>
            {calc && (
              <p className="cuentas-arma">
                Turno {numero(calc.turno)} · Ataque {numero(calc.ataque)} · {calc.tipoDefensa} {numero(calc.defensa)} ·
                Daño {numero(calc.dano)}
                {calc.criticos.length > 0 && ` · Críticos ${calc.criticos.join(' / ')}`}
                <small>
                  Entereza {calc.entereza} · Rotura {calc.rotura} · Presencia {calc.presencia}
                  {calc.conocimiento !== (a.conocimiento ?? 'Conocida') && ` · ${calc.conocimiento}`}
                </small>
              </p>
            )}
            {calc?.avisos.map((t) => <p key={t} className="menor alerta">{t}</p>)}
            <div className="acciones">
              <label className="opcion">
                <input
                  type="checkbox"
                  checked={a.aDosManos ?? false}
                  onChange={(e) => cambiar({ aDosManos: e.target.checked })}
                />
                <span>Empuñada a dos manos</span>
              </label>
              <button
                type="button"
                className="accion callada"
                onClick={() => setEquipo({ armas: suyas.filter((_, j) => j !== i) })}
              >
                Quitar arma
              </button>
            </div>
          </fieldset>
        );
      })}
      <p className="acciones">
        <button
          type="button"
          className="accion"
          disabled={armas.length === 0}
          onClick={() =>
            setEquipo({ armas: [...suyas, { arma: armas.find((w) => !esMunicion(w.tipoArma))?.arma ?? '' }] })
          }
        >
          <Icono nombre="mas" /> Añadir arma
        </button>
      </p>
    </Seccion>
  );
}

function Mochila({ personaje, ficha, catalogo, setEquipo }: PropsEquipo) {
  const objetos = useColeccion(catalogo, 'objetos');
  const inventario = personaje.equipo.objetos ?? [];
  const cambiar = (i: number, cambios: Partial<ObjetoLlevado>) =>
    setEquipo({ objetos: inventario.map((o, j) => (j === i ? { ...o, ...cambios } : o)) });
  return (
    <Seccion
      titulo="Mochila"
      resumen={cuenta(inventario.length, 'objeto', 'objetos', 'vacía')}
      ayuda={
        <>
          <p>
            Es la lista de precios del manual (Core Exxet, cap. VIII). Se suma el peso y lo que vale todo, pero{' '}
            <strong>no impone nada</strong>: cuánto es demasiado lo decidís en la mesa.
          </p>
          <p>
            Una <strong>B</strong> quiere decir que el objeto es raro y sólo se encuentra en grandes capitales; una{' '}
            <strong>A</strong>, que es casi imposible de conseguir. 1 MO son 100 MP, y 1 MP son 10 MC.
          </p>
        </>
      }
    >
      {inventario.length > 0 && (
        <table className="tabla-editor mochila">
          <thead>
            <tr>
              <th>Objeto</th>
              <th className="num">Cuántos</th>
              <th className="num">Peso</th>
              <th className="num">Valor</th>
              <th>Nota</th>
              <th><span className="solo-lector">Quitar</span></th>
            </tr>
          </thead>
          <tbody>
            {ficha.inventario.lineas.map((linea, i) => (
              <tr key={linea.objeto}>
                <td>
                  {linea.objeto}
                  {linea.disponibilidad && <span className="debil"> ({linea.disponibilidad})</span>}
                  {linea.desconocido && <small className="bloque">fuera del catálogo</small>}
                </td>
                <td className="num" data-que="Cuántos">
                  <Numero
                    min={1}
                    valor={linea.cantidad}
                    aria-label={`Cantidad de ${linea.objeto}`}
                    onCambiar={(cantidad) => cambiar(i, { cantidad })}
                  />
                </td>
                <td className="num" data-que="Peso">{linea.peso ? `${linea.peso} kg` : '—'}</td>
                <td className="num" data-que="Valor">{linea.cobre ? enMonedas(linea.cobre) : '—'}</td>
                <td data-que="Nota">
                  <input
                    type="text"
                    value={linea.nota ?? ''}
                    aria-label={`Nota de ${linea.objeto}`}
                    placeholder="Dónde lo lleva, para qué…"
                    onChange={(e) => cambiar(i, { nota: e.target.value })}
                  />
                </td>
                <td className="num">
                  <button
                    type="button"
                    className="accion callada solo-icono"
                    aria-label={`Quitar ${linea.objeto}`}
                    onClick={() => setEquipo({ objetos: inventario.filter((_, j) => j !== i) })}
                  >
                    <Icono nombre="cerrar" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>Total</td>
              <td className="num destacado">{ficha.inventario.peso} kg</td>
              <td className="num destacado">{enMonedas(ficha.inventario.valor)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      )}

      {/* Abierto sólo con la mochila vacía: es entonces cuando lo que toca es añadir. */}
      <Seccion titulo="Añadir del catálogo" abierta={inventario.length === 0}>
        <Selector
          opciones={objetos}
          claveDe={(o) => o.objeto}
          grupoDe={(o) => o.seccion ?? ''}
          detalleDe={(o) => [o.coste, o.peso ? `${o.peso} kg` : '', o.disponibilidad].filter(Boolean).join(', ')}
          seleccionadas={inventario.map((o) => o.objeto)}
          onCambiar={(nombres) =>
            setEquipo({
              // Se conservan cantidades y notas de lo que ya estaba en la mochila.
              objetos: nombres.map((n) => inventario.find((o) => o.objeto === n) ?? { objeto: n, cantidad: 1 }),
            })
          }
          etiquetaBusqueda="Buscar equipamiento"
          vacio="No hay ningún objeto en el catálogo."
        />
      </Seccion>
    </Seccion>
  );
}

export function Equipo(props: PropsPestana) {
  const { personaje, set } = props;
  const suyo: PropsEquipo = {
    ...props,
    setEquipo: (cambios) => set({ equipo: { ...personaje.equipo, ...cambios } }),
  };
  return (
    <>
      <Bolsa {...suyo} />
      <Armas {...suyo} />
      <Armadura {...suyo} />
      <Mochila {...suyo} />
    </>
  );
}
