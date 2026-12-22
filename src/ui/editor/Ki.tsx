import { useMemo } from 'react';
import {
  CARACTERISTICAS_KI,
  dependientesDe,
  type EleccionesKi,
  type HabilidadKi,
} from '../../motor/ki';
import {
  CATALOGO_SELLOS,
  CM_SELLO,
  FICHAS_SELLO,
  KI_SELLO,
  MENORES_POR_MAYOR,
  clave as claveSello,
} from '../../motor/sellos';
import { CreadorTecnicas } from '../CreadorTecnicas';
import { Dato } from '../Dato';
import { useColeccion } from '../estado';
import { NOMBRE_CARACTERISTICA } from '../nombres';
import { CampoNumero, Numero } from '../Numero';
import { Ayuda, Seccion, cuenta } from '../Seccion';
import { ListaMarcas, Selector } from '../Selector';
import type { PropsPestana } from './comun';

/** Profundidad de una habilidad: cuántos requisitos hay que subir hasta la raíz. */
function profundidad(h: HabilidadKi, porNombre: Map<string, HabilidadKi>): number {
  let n = 0;
  let actual = h;
  // Cortamos a la décima por si alguien se monta un ciclo con contenido propio.
  while (actual.requisito && n < 10) {
    const padre = porNombre.get(actual.requisito);
    if (!padre) break;
    actual = padre;
    n++;
  }
  return n;
}

/** Ordena el árbol para que cada habilidad salga justo debajo de su requisito. */
function ordenarArbol(habilidades: HabilidadKi[]): HabilidadKi[] {
  const hijos = new Map<string, HabilidadKi[]>();
  const raices: HabilidadKi[] = [];
  for (const h of habilidades) {
    if (!h.requisito) raices.push(h);
    else hijos.set(h.requisito, [...(hijos.get(h.requisito) ?? []), h]);
  }
  const salida: HabilidadKi[] = [];
  const visitar = (h: HabilidadKi) => {
    salida.push(h);
    for (const c of hijos.get(h.habilidad) ?? []) visitar(c);
  };
  for (const r of raices) visitar(r);
  // Lo que quede suelto (contenido propio con un requisito inventado) va al final.
  for (const h of habilidades) if (!salida.includes(h)) salida.push(h);
  return salida;
}

const alternar = (lista: string[], x: string) =>
  lista.includes(x) ? lista.filter((y) => y !== x) : [...lista, x];

function Puntos({ personaje, ficha, datos, set }: PropsPestana) {
  const ki = ficha.ki;
  const costeKi = Number(datos.categoria?.costeKi ?? 0);
  const costeAcum = Number(datos.categoria?.costeAcumKi ?? 0);
  const casilla = (clave: string, etiqueta: string, sePuede: boolean) => (
    <Numero
      min={0}
      disabled={!sePuede}
      aria-label={etiqueta}
      valor={personaje.pdInvertidos[clave] ?? 0}
      onCambiar={(pd) => set({ pdInvertidos: { ...personaje.pdInvertidos, [clave]: pd } })}
    />
  );
  return (
    <Seccion titulo="Puntos y Acumulación" resumen={`${ki.reserva} de Ki, acumula ${ki.acumulacionTotal}`}>
      {costeKi === 0 && costeAcum === 0 ? (
        <p className="aviso">
          Tu categoría no permite comprar Ki ni Acumulación con PD. Lo que tengas viene de tus características.
        </p>
      ) : (
        <p className="tenue">
          Cada punto de Ki cuesta {costeKi || '—'} PD, y cada uno de Acumulación, {costeAcum || '—'}.
        </p>
      )}
      <table className="tabla-editor puntos-ki">
        <thead>
          <tr>
            <th>Característica</th>
            <th className="num">PD en Ki</th>
            <th className="num">Ki</th>
            <th className="num">PD en Acum.</th>
            <th className="num">Acumulación</th>
          </tr>
        </thead>
        <tbody>
          {CARACTERISTICAS_KI.map((c) => {
            const p = ki.puntos[c];
            const a = ki.acumulacion[c];
            return (
              <tr key={c}>
                <td>{NOMBRE_CARACTERISTICA[c]}</td>
                <td className="num" data-que="PD en Ki">{casilla(`Ki${c}`, `PD en Ki de ${c}`, costeKi > 0)}</td>
                <td className="num" data-que="Ki">
                  <span className="cifra">{p.total}</span>
                  {p.total !== p.base && <small className="debil"> {p.base} de base</small>}
                </td>
                <td className="num" data-que="PD en Acum.">
                  {casilla(`AcumKi${c}`, `PD en Acumulación de ${c}`, costeAcum > 0)}
                </td>
                <td className="num" data-que="Acumulación">
                  <span className="cifra">{a.total}</span>
                  {a.mitad !== a.total && <small className="debil"> {a.mitad} si hace algo más</small>}
                  {a.penalizadorArmadura < 0 && (
                    <small className="alerta" title="Resta 1 por cada 20 de penalizador a toda acción (cansancio…)">
                      {' '}{a.penalizadorArmadura} por el penalizador a toda acción
                    </small>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <label className="opcion">
        <input
          type="checkbox"
          checked={personaje.ki.unificado ?? false}
          onChange={(e) => set({ ki: { ...personaje.ki, unificado: e.target.checked } })}
        />
        <span>
          Unificar los puntos de Ki
          <small>
            Regla opcional del Dominus Exxet: una sola Reserva en lugar de seis montones. Sigues usando las
            Acumulaciones, pero el gasto sale del total.
          </small>
        </span>
      </label>
    </Seccion>
  );
}

export function Ki(props: PropsPestana) {
  const { personaje, ficha, datos, catalogo, set } = props;
  const habilidadesKi = useColeccion(catalogo, 'habilidadesKi') as unknown as HabilidadKi[];
  const artesMarciales = useColeccion(catalogo, 'artesMarciales');
  const arsMagnus = useColeccion(catalogo, 'arsMagnus');
  const compendio = useColeccion(catalogo, 'tecnicasCompendio');
  const limites = datos.tablas.limitesKi ?? [];
  const ki = ficha.ki;
  const cm = ki.conocimientoMarcial;
  const suyo: EleccionesKi = personaje.ki;
  const sellos = suyo.sellos ?? [];
  const ars = suyo.arsMagnus ?? [];
  const propias = suyo.propias ?? [];

  const porNombre = useMemo(() => new Map(habilidadesKi.map((h) => [h.habilidad, h])), [habilidadesKi]);
  const ordenadas = useMemo(() => ordenarArbol(habilidadesKi), [habilidadesKi]);

  const setKi = (cambios: Partial<EleccionesKi>) => set({ ki: { ...suyo, ...cambios } });
  /** Nivel de una Técnica del compendio, para la regla de árbol. */
  const nivelDelCompendio = (nombre: string) => Number(compendio.find((t) => t.tecnica === nombre)?.nivel ?? 1);

  const alternarHabilidad = (nombre: string) => {
    if (!suyo.habilidades.includes(nombre)) {
      setKi({ habilidades: [...suyo.habilidades, nombre] });
      return;
    }
    // Al quitar una habilidad se quitan también las que colgaban de ella: dejarlas sueltas
    // sólo genera avisos que el jugador no ha pedido.
    const aQuitar = new Set([nombre]);
    for (const n of aQuitar) for (const dep of dependientesDe(habilidadesKi, n)) aQuitar.add(dep);
    setKi({ habilidades: suyo.habilidades.filter((h) => !aQuitar.has(h)) });
  };

  return (
    <>
      <section className="panel">
        <h2>Dominios del Ki</h2>
        <div className="fila-datos ki">
          <Dato nombre="Reserva" valor={ki.reserva} />
          <Dato nombre="Acumulación" valor={ki.acumulacionTotal} nota={`${ki.acumulacionReducida} si hace algo más`} />
          <Dato
            nombre="Conocimiento Marcial"
            valor={cm.disponible}
            nota={cm.disponible < 0 ? `te pasas, tienes ${cm.total}` : `libres de ${cm.total}`}
          />
          {ki.deteccion !== null && <Dato nombre="Detección" valor={ki.deteccion} />}
          {ki.ocultacion !== null && <Dato nombre="Ocultación" valor={ki.ocultacion} />}
        </div>
        <Ayuda>
          El Ki sale de las seis características físicas y anímicas: cada punto hasta 10 da uno de Ki y cada punto
          por encima da dos. La <strong>Acumulación</strong> es lo que puedes reunir en un asalto; se reduce a la
          mitad, redondeando hacia arriba, si además haces cualquier otra cosa. Cuándo acumular y cuándo descargar
          lo decides tú en la mesa, no la aplicación.
        </Ayuda>
      </section>

      <Puntos {...props} />

      <Seccion titulo="Conocimiento Marcial" resumen={`${cm.disponible} libres de ${cm.total}`}>
        <div className="rejilla">
          <CampoNumero
            id="pd-cm"
            etiqueta="PD invertidos"
            nota={`Cada 5 PD dan 5.${Number.isFinite(cm.limitePD) ? ` Como mucho, ${cm.limitePD} PD.` : ''}`}
            min={0}
            step={5}
            valor={personaje.pdInvertidos.CM ?? 0}
            onCambiar={(pd) => set({ pdInvertidos: { ...personaje.pdInvertidos, CM: pd } })}
          />
        </div>
        <p className="tenue">
          De la categoría {cm.categoria}, de artes marciales {cm.artesMarciales}, de ventajas {cm.ventajas} y
          comprado {cm.comprado}: {cm.total} en total, de los que llevas gastados {cm.gastado}.
        </p>
        <p className="menor debil">
          Sólo sirve para habilidades, Límites y Técnicas, no para comprar puntos de Ki ni Acumulación. Lo que
          gastes en él entra en el límite de combate.
        </p>
      </Seccion>

      <Seccion
        titulo="Habilidades del Ki y del Némesis"
        resumen={cuenta(suyo.habilidades.length, 'dominada', 'dominadas', 'ninguna')}
        abierta={suyo.habilidades.length > 0}
        ayuda="Cada una cuelga de otra. Puedes marcar la que quieras aunque te falte el requisito, porque el manual deja el aprendizaje en manos del máster, pero la ficha te avisará. Al desmarcar una se quitan también las que dependían de ella."
      >
        {(['Ki', 'Némesis'] as const).map((dominio) => (
          <div key={dominio}>
            <h3>{dominio === 'Ki' ? 'Dominios del Ki' : 'El Némesis'}</h3>
            <ListaMarcas
              elegidas={suyo.habilidades}
              onAlternar={alternarHabilidad}
              marcas={ordenadas
                .filter((h) => h.dominio === dominio)
                .map((h) => {
                  const faltan = [h.requisito, h.requisitoExtra].filter(
                    (r): r is string => Boolean(r) && !suyo.habilidades.includes(r!),
                  );
                  return {
                    clave: h.habilidad,
                    nombre: h.habilidad,
                    detalle: `${h.CM} CM`,
                    hondura: profundidad(h, porNombre),
                    explica:
                      suyo.habilidades.includes(h.habilidad) && faltan.length > 0 ? (
                        <span className="alerta">Le falta {faltan.join(' y ')}</span>
                      ) : undefined,
                  };
                })}
            />
          </div>
        ))}
      </Seccion>

      <Seccion
        titulo="Límite"
        resumen={suyo.limites.length > 0 ? suyo.limites.join(', ') : 'ninguno'}
        abierta={suyo.limites.length > 0}
        ayuda="Un Límite devuelve Ki en una circunstancia concreta. Se elige uno solo y no se puede cambiar después; con la ventaja Límite dual, dos. Piden Natura 10 o más, así que las entidades Entre Mundos y los Espíritus se quedan sin."
      >
        <ListaMarcas
          elegidas={suyo.limites}
          onAlternar={(l) => setKi({ limites: alternar(suyo.limites, l) })}
          marcas={limites.map((l) => ({
            clave: l.limite, nombre: l.limite, explica: l.efecto, detalle: `${l.coste} CM`,
          }))}
        />
      </Seccion>

      <Seccion
        titulo="Artes marciales"
        resumen={cuenta(suyo.artesMarciales.length, 'grado', 'grados', 'ninguna')}
        abierta={suyo.artesMarciales.length > 0}
        ayuda={
          <>
            Dominar un grado de arte marcial <strong>da</strong> CM, no lo gasta. Las básicas tienen tres grados
            (Base, Avanzado y Supremo) y las avanzadas dos (Base y Arcano); siempre hace falta el grado anterior.
          </>
        }
      >
        <Selector
          opciones={artesMarciales}
          claveDe={(a) => String(a.arte ?? '')}
          detalleDe={(a) => (Number(a.CM ?? 0) > 0 ? `+${a.CM} CM` : '')}
          explicaDe={(a) => (a.especial && a.especial !== '-' ? String(a.especial) : undefined)}
          grupoDe={(a) => String(a._seccion ?? '')}
          seleccionadas={suyo.artesMarciales}
          onCambiar={(v) => setKi({ artesMarciales: v })}
          etiquetaBusqueda="Buscar arte marcial"
        />
      </Seccion>

      <Seccion
        titulo="Técnicas de Dominio"
        resumen={cuenta(suyo.tecnicas.length, 'técnica', 'técnicas', 'ninguna')}
        abierta={suyo.tecnicas.length > 0}
        ayuda="Las del compendio del Dominus Exxet, con su coste en CM ya calculado. Cada árbol va por niveles: normalmente hace falta una del nivel anterior para aprender la siguiente, salvo con la ventaja Técnicas desvinculadas."
      >
        <Selector
          opciones={compendio}
          claveDe={(t) => t.tecnica}
          detalleDe={(t) => `${t.CM ?? 0} CM`}
          explicaDe={(t) =>
            [`Nivel ${t.nivel ?? '?'}`, t.coste ? `Ki: ${t.coste}` : '', t.efectos ?? ''].filter(Boolean).join('. ')
          }
          grupoDe={(t) => String(t.arbol ?? '')}
          seleccionadas={suyo.tecnicas.map((t) => t.nombre)}
          onCambiar={(nombres) =>
            setKi({
              tecnicas: nombres.map((n) => ({
                nombre: n,
                CM: Number(compendio.find((t) => t.tecnica === n)?.CM ?? 0),
              })),
            })
          }
          etiquetaBusqueda="Buscar Técnica"
        />
      </Seccion>

      <Seccion
        titulo="Técnicas propias"
        resumen={cuenta(propias.length, 'creada', 'creadas', 'ninguna')}
        abierta={propias.length > 0}
        ayuda="Una Técnica es un Efecto Primario más los Secundarios que quepan. El nivel decide cuánto CM puede costar y cuántas desventajas admite. Repartir el coste en Ki entre características es el paso 6 del manual: mover puntos a una característica alternativa suma su recargo al coste del Efecto."
      >
        <CreadorTecnicas
          propias={propias}
          nivelesConocidos={[
            ...suyo.tecnicas.map((t) => t.nivel ?? nivelDelCompendio(t.nombre)),
            ...propias.map((t) => t.nivel),
          ]}
          tecnicasDesvinculadas={personaje.ventajas.includes('Técnicas desvinculadas')}
          catalogo={catalogo}
          onCambiar={(v) => setKi({ propias: v })}
        />
      </Seccion>

      <Seccion
        titulo="Sellos de Invocación"
        resumen={cuenta(sellos.length, 'sello', 'sellos')}
        abierta={sellos.length > 0}
        ayuda={
          <>
            <p>
              Convocar criaturas con Ki, sin tocar Convocar ni Dominación. Dominar un Sello cuesta CM; ejecutarlo,
              puntos de Ki. Un Sello <strong>Mayor</strong> vale por {MENORES_POR_MAYOR} Menores de su elemento a la
              hora de llamar a un ser, pero sale más barato en Ki. Para el Mayor de un elemento hace falta antes su
              Menor.
            </p>
            <p>
              Sólo responden los Seres Entre Mundos y los Espíritus: ni los Seres Naturales, ni los construidos, ni
              los no muertos. Y hace falta un <strong>Pacto de Sangre</strong> con la criatura antes de poder llamarla
              a voluntad; si acepta o no, lo decidís en la mesa.
            </p>
          </>
        }
      >
        <ListaMarcas
          elegidas={sellos}
          onAlternar={(s) => setKi({ sellos: alternar(sellos, s) })}
          marcas={CATALOGO_SELLOS.map((s) => ({
            clave: claveSello(s),
            nombre: claveSello(s),
            explica: `${FICHAS_SELLO[s.sello].elemento}. ${FICHAS_SELLO[s.sello].afinidades}`,
            detalle: `${CM_SELLO[s.grado]} CM, ${KI_SELLO[s.grado]} de Ki`,
          }))}
        />
      </Seccion>

      <Seccion
        titulo="Ars Magnus"
        resumen={ars.length > 0 ? `${ars.length}, ${ki.pdArsMagnus} PD` : 'ninguno'}
        abierta={ars.length > 0}
        ayuda={
          <>
            Capacidades únicas de luchador: desde entrar en frenesí hasta manejar armas imposibles. Se pagan{' '}
            <strong>dos veces</strong>, en CM y en PD, y los PD cuentan dentro del límite de combate.
          </>
        }
      >
        <Selector
          opciones={arsMagnus}
          claveDe={(a) => String(a.nombre ?? '')}
          detalleDe={(a) => `${a.PD ?? 0} PD, ${a.CM ?? 0} CM`}
          explicaDe={(a) =>
            [
              String(a.descripcion ?? ''),
              a.requisitos && a.requisitos !== '-' && a.requisitos !== 'NO' ? `Pide ${a.requisitos}.` : '',
              a.descuentoCon ? `Cuesta ${a.descuentoPD} PD menos con ${a.descuentoCon}.` : '',
              a.notaPD ? String(a.notaPD) : '',
            ].filter(Boolean).join(' ')
          }
          grupoDe={(a) => String(a._seccion ?? '')}
          seleccionadas={ars}
          onCambiar={(v) => setKi({ arsMagnus: v })}
          etiquetaBusqueda="Buscar Ars Magnus"
        />
      </Seccion>
    </>
  );
}
