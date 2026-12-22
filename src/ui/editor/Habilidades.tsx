import { useState } from 'react';
import {
  COSTE_NIVEL_MAGIA,
  GRUPOS_SECUNDARIAS,
  INVOCACION,
  SECUNDARIAS,
  type FichaCalculada,
} from '../../motor/personaje';
import { Buscador } from '../Buscador';
import { usaMagia, usaPsiquica } from '../mesaPersonaje';
import { NOMBRE_CARACTERISTICA } from '../nombres';
import { Numero } from '../Numero';
import { Seccion } from '../Seccion';
import { contiene, numero } from '../texto';
import type { PropsPestana } from './comun';

/** Una habilidad primaria: su clave, cómo se llama y de dónde sale su coste en PD. */
interface Primaria {
  clave: string;
  nombre: string;
  /** Columna de la categoría con el coste. */
  coste: string;
  /** Coste igual para todas las categorías, cuando la tabla no trae columna. */
  costeFijo?: number;
  /** Cuesta la mitad que la columna: el Múltiplo de regeneración, a medio ACT (`PDs!T95`). */
  mitad?: boolean;
  valor: (f: FichaCalculada) => number;
}

const COMBATE: Primaria[] = [
  { clave: 'HAtaque', nombre: 'Ataque', coste: 'costeHA', valor: (f) => f.combate.HAtaque.valor },
  { clave: 'HParada', nombre: 'Parada', coste: 'costeHP', valor: (f) => f.combate.HParada.valor },
  { clave: 'HEsquiva', nombre: 'Esquiva', coste: 'costeHE', valor: (f) => f.combate.HEsquiva.valor },
  {
    clave: 'LlevarArmadura', nombre: 'Llevar Armadura', coste: 'costeLlevarArmadura',
    valor: (f) => f.combate.llevarArmadura.valor,
  },
];

const MISTICAS: Primaria[] = [
  { clave: 'Zeon', nombre: 'Zeón', coste: 'costeZeon', valor: (f) => f.zeon.valor },
  { clave: 'ACT', nombre: 'ACT, lo que acumula', coste: 'costeACT', valor: (f) => f.act.valor },
  {
    clave: 'MultiploRegeneracion', nombre: 'Múltiplo de regeneración', coste: 'costeACT', mitad: true,
    valor: (f) => f.regeneracionZeonica.valor,
  },
  {
    clave: 'ProyeccionMagica', nombre: 'Proyección Mágica', coste: 'costeProyeccionMagica',
    valor: (f) => f.proyeccionMagica.valor,
  },
  // El Nivel de Magia cuesta 5 PD en todas las categorías: la tabla no trae columna
  // propia para él, así que se pasa fijo.
  {
    clave: 'NivelMagia', nombre: 'Nivel de Magia', coste: 'costeNivelMagia', costeFijo: COSTE_NIVEL_MAGIA,
    valor: (f) => f.nivelMagia.valor,
  },
  // Las cuatro de invocación. No son secundarias: no llevan el −30 de no desarrollada,
  // así que ya salen con el bono de POD (o de VOL en Controlar) aunque no gastes nada.
  ...INVOCACION.map((i) => ({
    clave: i.clave, nombre: i.nombre, coste: i.coste, valor: (f: FichaCalculada) => f.invocacion[i.clave].valor,
  })),
];

const PSIQUICAS: Primaria[] = [
  { clave: 'CV', nombre: 'Cargas Vitales', coste: 'costeCV', valor: (f) => f.cv.valor },
  {
    clave: 'ProyeccionPsiquica', nombre: 'Proyección Psíquica', coste: 'costeProyeccionPsiquica',
    valor: (f) => f.proyeccionPsiquica.valor,
  },
];

const DE_TOPE = (n: number, tope: number) => `${n} de ${tope}`;

function Primarias({ filas, personaje, datos, ficha, set }: PropsPestana & { filas: Primaria[] }) {
  return (
    <table className="tabla-editor primarias">
      <thead>
        <tr>
          <th>Habilidad</th>
          <th className="num">Coste</th>
          <th className="num">PD</th>
          <th className="num"><abbr title="Bonos que te den poderes, objetos o ventajas y que se apuntan a mano">Esp.</abbr></th>
          <th className="num">Queda en</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((h) => {
          const coste = h.costeFijo ?? Number(datos.categoria?.[h.coste] ?? 0) / (h.mitad ? 2 : 1);
          const disponible = coste > 0;
          return (
            <tr key={h.clave} className={disponible ? undefined : 'no-se-puede'}>
              <td>{h.nombre}</td>
              <td className="num" data-que="Coste">{disponible ? numero(coste) : '—'}</td>
              <td className="num" data-que="PD">
                <Numero
                  min={0}
                  step={coste || 1}
                  disabled={!disponible}
                  valor={personaje.pdInvertidos[h.clave] ?? 0}
                  onCambiar={(pd) => set({ pdInvertidos: { ...personaje.pdInvertidos, [h.clave]: pd } })}
                  aria-label={`PD en ${h.nombre}`}
                />
              </td>
              <td className="num" data-que="Esp.">
                <Numero
                  valor={personaje.bonosEspeciales[h.clave] ?? 0}
                  onCambiar={(n) => set({ bonosEspeciales: { ...personaje.bonosEspeciales, [h.clave]: n } })}
                  aria-label={`Bono especial en ${h.nombre}`}
                />
              </td>
              <td className="num destacado">{numero(h.valor(ficha))}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Secundarias({ personaje, datos, ficha, set }: PropsPestana) {
  const [busqueda, setBusqueda] = useState('');
  // Las de la mesa, que pueden incluir las de la casa. Si el catálogo aún no ha cargado se
  // usan las del manual, para que la pestaña no salga vacía un instante.
  const secundarias = datos.secundarias.length > 0 ? datos.secundarias : SECUNDARIAS;

  /** Bonificadores Naturales: la hoja los cuenta por habilidad (`PDs!W`). */
  const bonosNaturalesDe = (nombre: string) =>
    personaje.bonosNaturales?.[nombre] ??
    (personaje.bonificadorNatural.fisica === nombre || personaje.bonificadorNatural.animica === nombre ? 1 : 0);
  const ponerBonoNatural = (nombre: string, veces: number) => {
    // Al tocar uno se pasa todo al modelo nuevo, para que el antiguo no se sume aparte.
    const actuales: Record<string, number> = {};
    for (const s of secundarias) {
      const v = bonosNaturalesDe(s.nombre);
      if (v > 0) actuales[s.nombre] = v;
    }
    const n = Math.max(0, Math.trunc(veces));
    if (n > 0) actuales[nombre] = n;
    else delete actuales[nombre];
    set({ bonosNaturales: actuales, bonificadorNatural: {} });
  };

  const n = ficha.naturales;
  const vistas = secundarias.filter((s) => contiene(s.nombre, busqueda));
  return (
    <section className="panel">
      <h2>Habilidades secundarias</h2>
      <Buscador etiqueta="Buscar una habilidad" valor={busqueda} onCambiar={setBusqueda} />
      <dl className="leyenda">
        <div>
          <dt>Nat.</dt>
          <dd>
            Habilidad Natural, +10. Llevas {DE_TOPE(n.habilidades.puestas, n.habilidades.tope)}.
          </dd>
        </div>
        <div>
          <dt>Bon.</dt>
          <dd>
            Bonificador Natural: suma otra vez el bono de su característica. Físicos,{' '}
            {DE_TOPE(n.fisicos.puestos, n.fisicos.tope)}; anímicos, {DE_TOPE(n.animicos.puestos, n.animicos.tope)}.
          </dd>
        </div>
        <div>
          <dt>Esp.</dt>
          <dd>Lo que te den objetos o poderes y haya que apuntar a mano.</dd>
        </div>
      </dl>
      <div className="secundarias-editor">
        {GRUPOS_SECUNDARIAS.map((grupo) => {
          const suyas = vistas.filter((s) => s.grupo === grupo);
          if (suyas.length === 0) return null;
          return (
            <table key={grupo} className="tabla-editor">
              <caption>{grupo}</caption>
              <thead>
                <tr>
                  <th><span className="solo-lector">Habilidad</span></th>
                  <th className="num">PD</th>
                  <th className="num"><abbr title="Habilidad Natural">Nat.</abbr></th>
                  <th className="num"><abbr title="Bonificadores Naturales">Bon.</abbr></th>
                  <th className="num"><abbr title="Bono especial">Esp.</abbr></th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {suyas.map((s) => {
                  const v = ficha.secundarias[s.nombre];
                  const sinUso = ficha.secundariasSinUso.includes(s.nombre);
                  return (
                    <tr key={s.nombre}>
                      <td>
                        {s.nombre} <abbr title={NOMBRE_CARACTERISTICA[s.caracteristica]}>{s.caracteristica}</abbr>
                      </td>
                      <td className="num" data-que="PD">
                        <Numero
                          min={0}
                          valor={personaje.pdInvertidos[s.nombre] ?? 0}
                          onCambiar={(pd) => set({ pdInvertidos: { ...personaje.pdInvertidos, [s.nombre]: pd } })}
                          aria-label={`PD en ${s.nombre}`}
                        />
                      </td>
                      <td className="num" data-que="Nat.">
                        <input
                          type="checkbox"
                          checked={personaje.habilidadesNaturales.includes(s.nombre)}
                          aria-label={`${s.nombre} como Habilidad Natural`}
                          onChange={(e) =>
                            set({
                              habilidadesNaturales: e.target.checked
                                ? [...personaje.habilidadesNaturales, s.nombre]
                                : personaje.habilidadesNaturales.filter((x) => x !== s.nombre),
                            })
                          }
                        />
                      </td>
                      <td className="num" data-que="Bon.">
                        <Numero
                          min={0}
                          valor={bonosNaturalesDe(s.nombre)}
                          onCambiar={(veces) => ponerBonoNatural(s.nombre, veces)}
                          aria-label={`Bonificadores Naturales en ${s.nombre}`}
                        />
                      </td>
                      <td className="num" data-que="Esp.">
                        <Numero
                          valor={personaje.bonosEspeciales[s.nombre] ?? 0}
                          onCambiar={(x) => set({ bonosEspeciales: { ...personaje.bonosEspeciales, [s.nombre]: x } })}
                          aria-label={`Bono especial en ${s.nombre}`}
                        />
                      </td>
                      {sinUso ? (
                        <td className="num" title="Sin formación no se puede usar">—</td>
                      ) : (
                        <td className={`num ${v.valor < 0 ? 'negativo' : 'destacado'}`}>{numero(v.valor)}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          );
        })}
        {vistas.length === 0 && <p className="debil">Ninguna secundaria se llama así.</p>}
      </div>
    </section>
  );
}

export function Habilidades(props: PropsPestana) {
  const { personaje, ficha } = props;
  const g = ficha.pdGastados;
  const l = ficha.limites;
  return (
    <>
      <Seccion titulo="Combate" resumen={`${g.combate} de ${l.combate} PD`}>
        <Primarias {...props} filas={COMBATE} />
        <p className="menor debil">
          El Conocimiento Marcial, el Ki y los Ars Magnus también gastan de aquí: están en la pestaña Ki.
        </p>
      </Seccion>
      <Seccion
        titulo="Místicas"
        resumen={`${g.misticas} de ${l.misticas} PD`}
        abierta={usaMagia(personaje) || g.misticas > 0}
      >
        <Primarias {...props} filas={MISTICAS} />
      </Seccion>
      <Seccion
        titulo="Psíquicas"
        resumen={`${g.psiquicas} de ${l.psiquicas} PD`}
        abierta={usaPsiquica(personaje) || g.psiquicas > 0}
      >
        <Primarias {...props} filas={PSIQUICAS} />
      </Seccion>
      <Secundarias {...props} />
    </>
  );
}
