import { SHEELE_VACIA, type TipoSheele } from '../../motor/sheele';
import { EditorSheele } from '../EditorSheele';
import { useColeccion } from '../estado';
import { usaMagia, usaPsiquica } from '../mesaPersonaje';
import { Seccion, cuenta } from '../Seccion';
import { Selector } from '../Selector';
import type { PropsPestana } from './comun';

/*
 * El orden es por cuántos personajes lo usan, no por el orden del manual: primero conjuros y
 * poderes psíquicos, que son lo que tiene casi cualquiera que lance algo, y detrás lo de Arcana
 * y los Espíritus del Alma, que son casos concretos.
 */
export function Poderes({ personaje, ficha, datos, catalogo, set }: PropsPestana) {
  const conjuros = useColeccion(catalogo, 'conjuros');
  const poderes = useColeccion(catalogo, 'poderesPsiquicos');
  const esenciales = useColeccion(catalogo, 'habilidadesEsenciales');
  const teoremas = useColeccion(catalogo, 'teoremas');
  const metamagia = useColeccion(catalogo, 'metamagia');
  const mejorasSheele = useColeccion(catalogo, 'sheele');
  const susEsenciales = personaje.habilidadesEsenciales ?? [];
  const esferas = personaje.metamagia ?? [];
  const suTeorema = personaje.teorema ?? 'General';
  // El suyo sale siempre, aunque la campaña no tenga puesto el manual del que viene.
  const nombresTeoremas = [...new Set(['General', ...teoremas.map((t) => t.teorema), suTeorema])];
  const explicaTeorema = teoremas.find((t) => t.teorema === suTeorema)?.resumen;
  return (
    <>
      <Seccion
        titulo="Conjuros"
        resumen={cuenta(personaje.conjuros.length, 'aprendido', 'aprendidos')}
        abierta={usaMagia(personaje)}
      >
        <p className="tenue">
          Zeón {ficha.zeon.valor}, ACT {ficha.act.valor}, Nivel de Magia {ficha.nivelMagia.valor}. Sin el Don no
          se pueden lanzar, pero se pueden apuntar igual.
        </p>
        <Selector
          opciones={conjuros}
          claveDe={(c) => c.conjuro}
          detalleDe={(c) => `nivel ${c.nivel}${c.zeonBase === undefined ? '' : `, ${c.zeonBase} Zeón`}`}
          explicaDe={(c) => c.efecto}
          grupoDe={(c) => c.via}
          seleccionadas={personaje.conjuros}
          onCambiar={(v) => set({ conjuros: v })}
          etiquetaBusqueda="Buscar conjuro"
        />
      </Seccion>

      <Seccion
        titulo="Poderes psíquicos"
        resumen={cuenta(personaje.poderesPsiquicos.length, 'dominado', 'dominados')}
        abierta={usaPsiquica(personaje)}
      >
        <Selector
          opciones={poderes}
          claveDe={(p) => p.poder}
          detalleDe={(p) => `nivel ${p.nivel}`}
          grupoDe={(p) => p.disciplina}
          seleccionadas={personaje.poderesPsiquicos}
          onCambiar={(v) => set({ poderesPsiquicos: v })}
          etiquetaBusqueda="Buscar poder"
        />
      </Seccion>

      <Seccion
        titulo="Habilidades Esenciales"
        resumen={cuenta(susEsenciales.length, 'elegida', 'elegidas', 'ninguna')}
        abierta={susEsenciales.length > 0}
        ayuda="Se compran con PD y algunas piden un mínimo de Gnosis. Su efecto lo aplicáis vosotros: la aplicación las anota, no las calcula."
      >
        <Selector
          opciones={esenciales}
          claveDe={(h) => h.nombre}
          detalleDe={(h) =>
            [h.coste ? `${h.coste} PD` : '', h.gnosis ? `Gnosis ${h.gnosis}` : ''].filter(Boolean).join(', ')
          }
          grupoDe={(h) => h._seccion ?? ''}
          seleccionadas={susEsenciales}
          onCambiar={(v) => set({ habilidadesEsenciales: v })}
          etiquetaBusqueda="Buscar habilidad esencial"
        />
      </Seccion>

      <Seccion
        titulo="Teorema de Magia"
        resumen={suTeorema}
        abierta={false}
        ayuda={
          <>
            Cómo formula tu personaje la magia. Sólo se puede <strong>usar</strong> uno: puede conocer los
            demás, pero no beneficiarse de sus reglas especiales. Las cuentas de cada Teorema están en la
            sección Arcana.
          </>
        }
      >
        <div className="campo">
          <label htmlFor="teorema">Teorema</label>
          <select
            id="teorema"
            value={suTeorema}
            onChange={(e) => set({ teorema: e.target.value })}
          >
            {nombresTeoremas.map((t) => <option key={t}>{t}</option>)}
          </select>
          {explicaTeorema && <small>{explicaTeorema}</small>}
        </div>
      </Seccion>

      <Seccion
        titulo="Metamagia"
        resumen={esferas.length > 0 ? cuenta(esferas.length, 'esfera', 'esferas') : 'sin esferas'}
        abierta={esferas.length > 0}
        ayuda={
          <>
            Las esferas de la Arcana Shepirah se pagan con puntos de <strong>Nivel de Magia</strong>, no con
            PD. Cada una pide además un nivel mínimo de personaje, y ese requisito no se salta ni teniendo
            puntos de sobra. Empiezas por una sin requisito y te mueves sólo a las que estén unidas por una
            línea en el árbol del manual: <em>esa</em> parte la lleváis vosotros, porque la hoja no guarda las
            uniones.
          </>
        }
      >
        <p className={ficha.metamagia.disponible < 0 ? 'alerta' : 'tenue'}>
          Llevas {ficha.metamagia.gastado} de Nivel de Magia en esferas y{' '}
          {ficha.metamagia.disponible < 0
            ? `te pasas ${-ficha.metamagia.disponible}`
            : `quedan ${ficha.metamagia.disponible}`}.
        </p>
        <Selector
          opciones={metamagia}
          claveDe={(m) => m.posicion}
          nombreDe={(m) => m.habilidad}
          detalleDe={(m) => `${m.coste} de Nivel de Magia`}
          explicaDe={(m) => `Esfera ${m.posicion}${m.nivelRequerido > 0 ? `. Pide nivel ${m.nivelRequerido}` : '. Se puede empezar por ella'}`}
          grupoDe={(m) => (m.nivelRequerido > 0 ? `Nivel ${m.nivelRequerido}` : 'Sin requisito')}
          seleccionadas={esferas}
          onCambiar={(v) => set({ metamagia: v })}
          etiquetaBusqueda="Buscar esfera"
        />
      </Seccion>

      <EditorSheele
        elecciones={personaje.sheele ?? SHEELE_VACIA}
        senor={{
          presencia: ficha.presencia.valor,
          // La presencia **base** es la que dobla la Proyección Mágica de la Sheele.
          presenciaBase: Math.floor(ficha.pdTotales / 20),
          turnoDesarmado: ficha.combate.turnoSinArma,
          resistencias: Object.fromEntries(Object.entries(ficha.resistencias).map(([k, v]) => [k, v.valor])),
          nivel: ficha.nivel,
          controlar: ficha.invocacion.Controlar.valor,
        }}
        tipos={(datos.tablas.tiposSheele ?? []) as unknown as TipoSheele[]}
        habilidadesDelSenor={Object.fromEntries(Object.entries(ficha.secundarias).map(([k, v]) => [k, v.valor]))}
        mejoras={mejorasSheele}
        actDelSenor={ficha.act.valor}
        onCambiar={(sheele) => set({ sheele })}
      />
    </>
  );
}
