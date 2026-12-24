import { useState, type ReactNode } from 'react';
import { guardarArchivo } from '../escritorio/escritorio';
import type { Catalogo } from '../datos/paquetes';
import { traer } from '../datos/trozos';
import {
  CARACTERISTICAS,
  GRUPOS_SECUNDARIAS,
  INVOCACION,
  RESISTENCIAS,
  SECUNDARIAS,
  enMonedas,
  type DatosCalculo,
  type FichaCalculada,
  type Personaje,
} from '../motor/personaje';
import { CARACTERISTICAS_KI } from '../motor/ki';
import { TIPOS_DANO } from '../motor/combate';
import { Buscador } from './Buscador';
import { Tirable } from './Dados';
import { Dato } from './Dato';
import { useDialogos } from './Dialogos';
import { Icono } from './Icono';
import {
  usaInvocacion,
  usaKi,
  usaMagia,
  usaPsiquica,
  type MesaPersonaje,
} from './mesaPersonaje';
import { NOMBRE_CARACTERISTICA, NOMBRE_DANO, NOMBRE_RESISTENCIA } from './nombres';
import { Conjuros, Poderes, Tecnicas } from './Saberes';
import { Seccion } from './Seccion';
import { conSigno, contiene, enLinea, numero } from './texto';

interface Props {
  personaje: Personaje;
  datos: DatosCalculo;
  ficha: FichaCalculada;
  catalogo: Catalogo;
  /** Con ella se tira y se gasta desde la ficha. Sin ella —la vista del máster— se lee. */
  mesa?: MesaPersonaje;
  /** Si las características ya se enseñan en otro sitio de la pantalla. */
  sinCaracteristicas?: boolean;
}

/** «Piezas, Capucha de Malla +5». */
const piezasDe = (personaje: Personaje): string =>
  personaje.equipo.armadura.map((a) => (a.calidad ? `${a.armadura} ${conSigno(a.calidad)}` : a.armadura)).join(', ');

function Caracteristicas({ ficha }: { ficha: FichaCalculada }) {
  return (
    <div className="caracteristicas">
      {CARACTERISTICAS.map((c) => {
        const v = ficha.caracteristicas[c];
        return (
          <div key={c} className={v.total >= 9 ? 'fuerte' : undefined}>
            <abbr title={NOMBRE_CARACTERISTICA[c]}>{c}</abbr>
            <Tirable que={NOMBRE_CARACTERISTICA[c]} valor={v.total} clase="caracteristica" />
            <span className="bono">{conSigno(v.bono)}</span>
            {v.raza !== 0 && <small>{conSigno(v.raza)} raza</small>}
          </div>
        );
      })}
    </div>
  );
}

/** «CON +1, FUE +2». Junto a cada característica ya se dice; esto es para cuando no están en la hoja. */
const porSuRaza = (ficha: FichaCalculada): string =>
  CARACTERISTICAS.filter((c) => ficha.caracteristicas[c].raza !== 0)
    .map((c) => `${c}\u00a0${conSigno(ficha.caracteristicas[c].raza)}`)
    .join(', ');

function Combate({ personaje, ficha, conRaza }: { personaje: Personaje; ficha: FichaCalculada; conRaza: boolean }) {
  const c = ficha.combate;
  const raza = conRaza ? porSuRaza(ficha) : '';
  return (
    <>
      {c.armas.map((a, i) => {
        const suya = personaje.equipo.armas[i];
        const nombre = suya?.municion ? `${a.arma} con ${suya.municion}` : a.arma;
        const apuntes = [
          suya?.aDosManos ? 'a dos manos' : '',
          suya?.escala && suya.escala !== 'Normal' ? suya.escala.toLowerCase() : '',
          suya?.calidad ? `calidad ${conSigno(suya.calidad)}` : '',
          a.criticos.map((t) => (NOMBRE_DANO[t as keyof typeof NOMBRE_DANO] ?? t).toLowerCase()).join(' o '),
        ];
        return (
          <div className="linea-arma" key={i}>
            <div>
              <h3>{nombre}</h3>
              <p className="menor tenue">{enLinea(...apuntes)}</p>
            </div>
            <Dato nombre="Ataque"><Tirable que={`Ataque con ${nombre}`} valor={a.ataque} /></Dato>
            <Dato nombre="Parada"><Tirable que={`Parada con ${nombre}`} valor={a.parada} /></Dato>
            <Dato nombre="Esquiva"><Tirable que="Esquiva" valor={a.esquiva} /></Dato>
            <Dato nombre="Daño" valor={numero(a.dano)} />
            <Dato nombre="Turno"><Tirable que="Iniciativa" valor={a.turno} clase="iniciativa" /></Dato>
            <p className="pie-arma">
              Entereza {a.entereza} · Rotura {a.rotura} · Presencia {a.presencia}
              {!a.utilizable && <span className="alerta"> · Así no se puede empuñar</span>}
              {a.avisos.map((x) => <span key={x} className="alerta"> · {x}</span>)}
            </p>
          </div>
        );
      })}

      <div className="fila-datos">
        {c.armas.length === 0 && (
          <>
            <Dato nombre="Ataque"><Tirable que="Ataque" valor={c.HAtaque.valor} /></Dato>
            <Dato nombre="Parada"><Tirable que="Parada" valor={c.HParada.valor} /></Dato>
            <Dato nombre="Esquiva"><Tirable que="Esquiva" valor={c.HEsquiva.valor} /></Dato>
          </>
        )}
        <Dato nombre="Turno sin arma" nota={`natural ${numero(c.turnoNatural.valor)}`}>
          <Tirable que="Iniciativa" valor={c.turnoSinArma} clase="iniciativa" />
        </Dato>
        <Dato nombre="Movimiento" nota={ficha.movimientoTexto} valor={ficha.movimiento.valor} />
        <Dato nombre="Regeneración" nota={ficha.regeneracionTexto} valor={ficha.regeneracion.valor} />
        <Dato nombre="Tamaño" valor={c.tamano} />
        <Dato nombre="Presencia" valor={ficha.presencia.valor} />
      </div>

      {c.armas.length > 0 && (
        <p className="menor tenue">
          Sin contar el arma: ataque {numero(c.HAtaque.valor)}, parada {numero(c.HParada.valor)} y esquiva{' '}
          {numero(c.HEsquiva.valor)}.
        </p>
      )}
      {raza && <p className="menor tenue">Con lo que da su raza: {raza}.</p>}
    </>
  );
}

function Armadura({ personaje, ficha }: { personaje: Personaje; ficha: FichaCalculada }) {
  const { proteccion, llevarArmadura } = ficha.combate;
  const hayYelmo = TIPOS_DANO.some((t) => proteccion.TACabeza[t] > 0);
  const piezas = piezasDe(personaje);
  return (
    <>
      <div className="desplazable">
        <table className="tabla-ta">
          <thead>
            <tr>
              <th />
              {TIPOS_DANO.map((t) => (
                <th key={t} className="num"><abbr title={NOMBRE_DANO[t]}>{t}</abbr></th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Cuerpo</th>
              {TIPOS_DANO.map((t) => <td key={t} className="num destacado">{proteccion.TA[t]}</td>)}
            </tr>
            {hayYelmo && (
              <tr>
                <th scope="row">Cabeza</th>
                {TIPOS_DANO.map((t) => <td key={t} className="num destacado">{proteccion.TACabeza[t]}</td>)}
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="menor tenue">
        {piezas ? `${piezas}. ` : ''}Llevar armadura {numero(llevarArmadura.valor)}. Absorbe 20, más 10 por cada
        punto.
      </p>
    </>
  );
}

function Secundarias({ ficha, datos }: { ficha: FichaCalculada; datos: DatosCalculo }) {
  const [busqueda, setBusqueda] = useState('');
  const todas = datos.secundarias.length > 0 ? datos.secundarias : SECUNDARIAS;
  const vistas = todas.filter((s) => contiene(s.nombre, busqueda));
  return (
    <>
      <Buscador etiqueta="Buscar una habilidad" valor={busqueda} onCambiar={setBusqueda} />
      <div className="secundarias">
        {GRUPOS_SECUNDARIAS.map((grupo) => {
          const suyas = vistas.filter((s) => s.grupo === grupo);
          if (suyas.length === 0) return null;
          return (
            <section key={grupo}>
              <h3>{grupo}</h3>
              <ul className="lineas">
                {suyas.map((s) => {
                  const v = ficha.secundarias[s.nombre];
                  const sinUso = ficha.secundariasSinUso.includes(s.nombre) && !v.manual;
                  return (
                    <li key={s.nombre} className={v.valor <= 0 || sinUso ? 'baja' : undefined}>
                      <span>
                        {s.nombre} <abbr title={NOMBRE_CARACTERISTICA[s.caracteristica]}>{s.caracteristica}</abbr>
                        {v.manual && (
                          <span title="Valor puesto a mano" className="a-mano">
                            <Icono nombre="pluma" titulo="Valor puesto a mano" />
                          </span>
                        )}
                      </span>
                      {sinUso ? (
                        <span className="cifra" title="Sin formación no se puede usar">—</span>
                      ) : (
                        <Tirable que={s.nombre} valor={v.valor} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {vistas.length === 0 && <p className="debil">Ninguna secundaria se llama así.</p>}
      </div>
    </>
  );
}

/** Los números sobrenaturales que se tiran, los use o no el personaje. */
function Invocar({ ficha }: { ficha: FichaCalculada }) {
  return (
    <div className="fila-datos">
      {INVOCACION.map((i) => (
        <Dato key={i.clave} nombre={i.nombre}>
          <Tirable que={i.nombre} valor={ficha.invocacion[i.clave].valor} />
        </Dato>
      ))}
    </div>
  );
}

function Magia({ personaje, datos, ficha, catalogo, mesa }: Props) {
  const esferas = personaje.metamagia ?? [];
  return (
    <>
      <div className="fila-datos zeon">
        <Dato nombre="Zeón" valor={ficha.zeon.valor} />
        <Dato nombre="ACT" nota="por asalto" valor={ficha.act.valor} />
        <Dato nombre="Regeneración" nota="de Zeón al día" valor={ficha.regeneracionZeonica.valor} />
        <Dato nombre="Proyección Mágica">
          <Tirable que="Proyección Mágica" valor={ficha.proyeccionMagica.valor} />
        </Dato>
        <Dato nombre="Nivel de Magia" valor={ficha.nivelMagia.valor} />
      </div>
      {usaInvocacion(personaje) && (
        <>
          <h3>Invocación</h3>
          <Invocar ficha={ficha} />
        </>
      )}
      <h3>Conjuros</h3>
      <Conjuros personaje={personaje} ficha={ficha} catalogo={catalogo} mesa={mesa} />
      {esferas.length > 0 && (
        <>
          <h3>Metamagia</h3>
          <ul className="lista-seguida">
            {esferas.map((pos) => {
              const e = datos.metamagia.find((x) => x.posicion === pos);
              return <li key={pos}>{e ? `${e.habilidad} (${e.coste})` : pos}</li>;
            })}
          </ul>
          <p className="menor debil">
            Usa {ficha.metamagia.gastado} de Nivel de Magia; quedan {ficha.metamagia.disponible}.
          </p>
        </>
      )}
    </>
  );
}

function Psiquica({ personaje, ficha, catalogo, mesa }: Props) {
  return (
    <>
      <div className="fila-datos psique">
        <Dato nombre="Cargas Vitales" valor={ficha.cv.valor} />
        <Dato nombre="Potencial">
          <Tirable que="Potencial Psíquico" valor={ficha.potencialPsiquico.valor} />
        </Dato>
        <Dato nombre="Proyección Psíquica">
          <Tirable que="Proyección Psíquica" valor={ficha.proyeccionPsiquica.valor} />
        </Dato>
      </div>
      <h3>Poderes</h3>
      <Poderes personaje={personaje} ficha={ficha} catalogo={catalogo} mesa={mesa} />
    </>
  );
}

function Ki(props: Props) {
  const { personaje, ficha } = props;
  const ki = ficha.ki;
  const cm = ki.conocimientoMarcial;
  const listas: [string, string[]][] = [
    ['Habilidades', personaje.ki.habilidades],
    ['Límite', personaje.ki.limites],
    ['Artes marciales', personaje.ki.artesMarciales],
    ['Ars Magnus', personaje.ki.arsMagnus ?? []],
    ['Sellos de Invocación', personaje.ki.sellos ?? []],
  ];
  return (
    <>
      <div className="fila-datos ki">
        <Dato nombre="Reserva" nota={ki.unificado ? 'unificada' : undefined} valor={ki.reserva} />
        <Dato nombre="Acumulación" nota={`${ki.acumulacionReducida} si hace algo más`} valor={ki.acumulacionTotal} />
        <Dato
          nombre="Conocimiento Marcial"
          nota={cm.disponible >= 0 ? `${cm.disponible} sin usar` : `faltan ${-cm.disponible}`} valor={cm.total} />
        {ki.deteccion !== null && (
          <Dato nombre="Detección"><Tirable que="Detección del Ki" valor={ki.deteccion} /></Dato>
        )}
        {ki.ocultacion !== null && (
          <Dato nombre="Ocultación"><Tirable que="Ocultación del Ki" valor={ki.ocultacion} /></Dato>
        )}
      </div>
      <div className="desplazable">
        <table className="tabla-ki">
          <thead>
            <tr>
              <th />
              {CARACTERISTICAS_KI.map((c) => (
                <th key={c} className="num"><abbr title={NOMBRE_CARACTERISTICA[c]}>{c}</abbr></th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Puntos</th>
              {CARACTERISTICAS_KI.map((c) => <td key={c} className="num destacado">{ki.puntos[c].total}</td>)}
            </tr>
            <tr>
              <th scope="row">Acumulación</th>
              {CARACTERISTICAS_KI.map((c) => (
                <td key={c} className="num">
                  {ki.acumulacion[c].total} <span className="debil">({ki.acumulacion[c].mitad})</span>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <dl className="glosario">
        {listas.map(([nombre, cosas]) =>
          cosas.length === 0 ? null : (
            <div key={nombre}>
              <dt>{nombre}</dt>
              <dd>{cosas.join(', ')}</dd>
            </div>
          ),
        )}
      </dl>
      {(personaje.ki.tecnicas.length > 0 || (personaje.ki.propias ?? []).length > 0) && (
        <>
          <h3>Técnicas</h3>
          <Tecnicas {...props} />
        </>
      )}
    </>
  );
}

function Equipo({ personaje, ficha }: { personaje: Personaje; ficha: FichaCalculada }) {
  const { lineas, peso, valor, dinero } = ficha.inventario;
  const piezas = piezasDe(personaje);
  return (
    <>
      <div className="fila-datos">
        <Dato nombre="En la bolsa" valor={enMonedas(dinero)} />
        <Dato nombre="Lleva encima" nota="sin armas ni armadura" valor={`${ficha.carga.equipo} kg`} />
        {ficha.carga.indice > 0 && (
          <>
            <Dato nombre="Carga sin esfuerzo" valor={`${ficha.carga.natural} kg`} />
            <Dato nombre="Levanta como mucho" valor={`${ficha.carga.maximo} kg`} />
          </>
        )}
      </div>
      {piezas && <p><span className="tenue">Armadura:</span> {piezas}.</p>}
      {lineas.length > 0 && (
        <div className="desplazable">
          <table>
            <thead>
              <tr>
                <th>Objeto</th>
                <th className="num">Cuántos</th>
                <th className="num">Peso</th>
                <th className="num">Valor</th>
                <th>Nota</th>
              </tr>
            </thead>
            <tbody>
              {lineas.map((l) => (
                <tr key={l.objeto}>
                  <td>{l.objeto}</td>
                  <td className="num">{l.cantidad}</td>
                  <td className="num">{l.peso ? `${l.peso} kg` : '—'}</td>
                  <td className="num">{l.cobre ? enMonedas(l.cobre) : '—'}</td>
                  <td className="tenue">{l.nota}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={2}>Total</td>
                <td className="num destacado">{peso} kg</td>
                <td className="num destacado">{enMonedas(valor)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      {personaje.trasfondo.equipoLibre && <p className="prosa">{personaje.trasfondo.equipoLibre}</p>}
    </>
  );
}

function Rasgos({ personaje, ficha }: { personaje: Personaje; ficha: FichaCalculada }) {
  const listas: [string, string[]][] = [
    ['Ventajas', personaje.ventajas],
    ['Desventajas', personaje.desventajas],
    ['Legados de Sangre', personaje.legados ?? []],
    ['Habilidades Esenciales', personaje.habilidadesEsenciales ?? []],
  ];
  const conAlgo = listas.filter(([, cosas]) => cosas.length > 0);
  /** La sección ya se llama «Ventajas»: si no hay otra cosa, no se repite. */
  const soloVentajas = conAlgo.length === 1 && conAlgo[0][0] === 'Ventajas';
  return (
    <>
      <div className="columnas">
        {conAlgo.map(([titulo, cosas]) => (
          <div key={titulo}>
            {!soloVentajas && <h3>{titulo}</h3>}
            <ul>{cosas.map((v) => <li key={v}>{v}</li>)}</ul>
          </div>
        ))}
      </div>
      {ficha.efectos.notas.length > 0 && (
        <>
          <h3>Para no olvidarse en la mesa</h3>
          <dl className="glosario">
            {ficha.efectos.notas.map((n, i) => (
              <div key={i}>
                <dt>{n.origen}</dt>
                <dd>{n.texto}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </>
  );
}

function Desarrollo({ personaje, ficha }: { personaje: Personaje; ficha: FichaCalculada }) {
  const g = ficha.pdGastados;
  const filas: [string, number, number][] = [
    ['Combate', g.combate, ficha.limites.combate],
    ['Místicas', g.misticas, ficha.limites.misticas],
    ['Psíquicas', g.psiquicas, ficha.limites.psiquicas],
    ['Secundarias', g.secundarias, Infinity],
  ];
  const porLegado = (personaje.legados ?? []).length > 0;
  return (
    <div className="columnas anchas">
      <table>
        <caption>Puntos de Desarrollo</caption>
        <thead>
          <tr>
            <th>Campo</th>
            <th className="num">Gastado</th>
            <th className="num">Límite</th>
          </tr>
        </thead>
        <tbody>
          {filas.map(([campo, gastado, limite]) => (
            <tr key={campo}>
              <td>{campo}</td>
              <td className={`num ${gastado > limite ? 'alerta' : ''}`}>{gastado}</td>
              <td className="num tenue">{Number.isFinite(limite) ? limite : '—'}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>Total</td>
            <td className="num destacado">{g.total}</td>
            <td className="num destacado">{ficha.pdTotales}</td>
          </tr>
        </tfoot>
      </table>
      <div>
        <div className="fila-datos">
          <Dato nombre="Nivel" valor={ficha.nivel} />
          <Dato nombre="Experiencia" nota={`de ${ficha.experiencia.siguienteNivel} para el nivel ${ficha.nivel + 1}`} valor={ficha.experiencia.actual} />
        </div>
        {ficha.ajusteNivel > 0 && (
          <p className="menor tenue">
            Ajuste de nivel +{ficha.ajusteNivel}{' '}
            {!porLegado
              ? 'por la raza'
              : ficha.ajusteNivel > 1
                ? 'por la raza y por el Legado de Sangre'
                : 'por el Legado de Sangre'}
            : no da bonos, sólo encarece la experiencia como si fuera de nivel {ficha.nivelParaExperiencia}.
          </p>
        )}
      </div>
    </div>
  );
}

interface Bloque {
  id: string;
  titulo: string;
  contenido: ReactNode;
}

const TEXTOS: [keyof Personaje['trasfondo'], string][] = [
  ['apariencia', 'Apariencia'],
  ['personalidad', 'Personalidad'],
  ['motivacion', 'Motivación'],
  ['historia', 'Historia'],
  ['particularidades', 'Particularidades'],
  ['contactos', 'Contactos'],
];

export function VistaFicha(props: Props) {
  const { personaje, datos, ficha, mesa, sinCaracteristicas = false } = props;
  const { avisar } = useDialogos();

  // Desde aquí la exportación a Excel puede llevar los valores ya calculados; desde la
  // lista de personajes no, porque allí no está cargado el catálogo de cada ficha.
  const aExcel = async () => {
    const base = (personaje.nombre || 'ficha').replace(/[\\/:*?"<>|]/g, '-').trim();
    try {
      const { exportarAExcel } = await traer(() => import('../almacen/fichaExcel'));
      const blob = new Blob([exportarAExcel(personaje, ficha) as BlobPart], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const r = await guardarArchivo(`${base || 'ficha'}.xlsx`, blob);
      if (r.guardado) avisar(r.ruta ? `Guardada en ${r.ruta}` : 'Hoja de cálculo descargada.');
    } catch (e) {
      avisar(`No se ha podido guardar: ${e instanceof Error ? e.message : String(e)}`, { tono: 'error' });
    }
  };

  const magia = usaMagia(personaje);
  const psiquica = usaPsiquica(personaje);
  const ki = usaKi(personaje, ficha);
  const hayRasgos =
    personaje.ventajas.length + personaje.desventajas.length + (personaje.legados ?? []).length +
      (personaje.habilidadesEsenciales ?? []).length > 0;
  const textos = TEXTOS.filter(([k]) => personaje.trasfondo[k]?.trim());
  const hayTextos = textos.length > 0 || Boolean(personaje.notas?.trim());

  const bloques: Bloque[] = [
    { id: 'combate', titulo: 'Combate', contenido: <Combate personaje={personaje} ficha={ficha} conRaza={sinCaracteristicas} /> },
    { id: 'armadura', titulo: 'Armadura', contenido: <Armadura personaje={personaje} ficha={ficha} /> },
    {
      id: 'resistencias',
      titulo: 'Resistencias',
      contenido: (
        <ul className="lineas">
          {RESISTENCIAS.map((r) => (
            <li key={r}>
              <span>{NOMBRE_RESISTENCIA[r]}</span>
              <Tirable que={`Resistencia ${NOMBRE_RESISTENCIA[r].toLowerCase()}`} valor={ficha.resistencias[r].valor} clase="resistencia" />
            </li>
          ))}
        </ul>
      ),
    },
    { id: 'secundarias', titulo: 'Secundarias', contenido: <Secundarias ficha={ficha} datos={datos} /> },
    ...(magia ? [{ id: 'magia', titulo: 'Magia', contenido: <Magia {...props} /> }] : []),
    ...(psiquica ? [{ id: 'psiquica', titulo: 'Psíquica', contenido: <Psiquica {...props} /> }] : []),
    ...(ki ? [{ id: 'ki', titulo: 'Ki', contenido: <Ki {...props} /> }] : []),
    ...(hayRasgos
      ? [{ id: 'rasgos', titulo: 'Ventajas', contenido: <Rasgos personaje={personaje} ficha={ficha} /> }]
      : []),
    { id: 'equipo', titulo: 'Equipo', contenido: <Equipo personaje={personaje} ficha={ficha} /> },
    { id: 'desarrollo', titulo: 'Desarrollo', contenido: <Desarrollo personaje={personaje} ficha={ficha} /> },
    ...(hayTextos
      ? [{
          id: 'trasfondo',
          titulo: 'Trasfondo',
          contenido: (
            <dl className="glosario prosa">
              {textos.map(([k, titulo]) => (
                <div key={k}>
                  <dt>{titulo}</dt>
                  <dd>{personaje.trasfondo[k]}</dd>
                </div>
              ))}
              {personaje.notas?.trim() && (
                <div>
                  <dt>Notas</dt>
                  <dd>{personaje.notas}</dd>
                </div>
              )}
            </dl>
          ),
        }]
      : []),
  ];

  const panel = (b: Bloque) => (
    <section key={b.id} className={`panel de-${b.id}`} id={`ficha-${b.id}`}>
      <h2>{b.titulo}</h2>
      {b.contenido}
    </section>
  );

  const sinDesarrollar = [!magia && 'magia', !psiquica && 'psíquica', !ki && 'Ki'].filter(Boolean) as string[];

  return (
    <div className="hoja">
      <nav className="indice" aria-label="Partes de la ficha">
        {bloques.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => document.getElementById(`ficha-${b.id}`)?.scrollIntoView({ behavior: 'smooth' })}
          >
            {b.titulo}
          </button>
        ))}
      </nav>

      {ficha.experiencia.puedeSubir && (
        <p className="aviso bien">
          Con {ficha.experiencia.actual} puntos de experiencia ya puede subir al nivel {ficha.nivel + 1}. Cuándo sube
          lo decidís vosotros.
        </p>
      )}
      {ficha.avisos.length > 0 && (
        <details className="avisos-ficha">
          <summary>
            <Icono nombre="aviso" />
            {ficha.avisos.length === 1 ? 'Hay una cosa que mirar' : `Hay ${ficha.avisos.length} cosas que mirar`} en la
            ficha
          </summary>
          <ul>{ficha.avisos.map((a, i) => <li key={i} className={a.gravedad === 'error' ? 'alerta' : undefined}>{a.mensaje}</li>)}</ul>
        </details>
      )}

      {!sinCaracteristicas && (
        <section className="panel las-ocho" aria-label="Características">
          <Caracteristicas ficha={ficha} />
        </section>
      )}

      {/* La armadura y las resistencias son cortas y se miran a la vez: van una al lado de la otra. */}
      {panel(bloques[0])}
      <div className="pareja">{bloques.slice(1, 3).map(panel)}</div>
      {bloques.slice(3).map(panel)}

      {sinDesarrollar.length > 0 && (
        <Seccion titulo="Sin desarrollar" resumen={sinDesarrollar.join(', ')} abierta={false}>
          <div className="fila-datos">
            {!magia && (
              <>
                <Dato nombre="Zeón" valor={ficha.zeon.valor} />
                <Dato nombre="ACT" valor={ficha.act.valor} />
                <Dato nombre="Proyección Mágica">
                  <Tirable que="Proyección Mágica" valor={ficha.proyeccionMagica.valor} />
                </Dato>
              </>
            )}
            {!psiquica && (
              <>
                <Dato nombre="Cargas Vitales" valor={ficha.cv.valor} />
                <Dato nombre="Potencial Psíquico">
                  <Tirable que="Potencial Psíquico" valor={ficha.potencialPsiquico.valor} />
                </Dato>
                <Dato nombre="Proyección Psíquica">
                  <Tirable que="Proyección Psíquica" valor={ficha.proyeccionPsiquica.valor} />
                </Dato>
              </>
            )}
            {!ki && (
              <>
                <Dato nombre="Puntos de Ki" valor={ficha.ki.reserva} />
                <Dato nombre="Acumulación" valor={ficha.ki.acumulacionTotal} />
                <Dato nombre="Conocimiento Marcial" valor={ficha.ki.conocimientoMarcial.total} />
              </>
            )}
          </div>
          {!usaInvocacion(personaje) && <Invocar ficha={ficha} />}
        </Seccion>
      )}

      {mesa && (
        <p className="acciones">
          <button className="accion" onClick={() => void aExcel()} title="Una hoja de cálculo con los valores ya calculados">
            <Icono nombre="exportar" /> Exportar a Excel
          </button>
        </p>
      )}
    </div>
  );
}
