import { EFECTOS, MAXIMO_HABILIDADES_POR_VENTAJA, VENTAJAS_CON_HABILIDAD } from '../../motor/efectos';
import { SECUNDARIAS } from '../../motor/personaje';
import { useColeccion } from '../estado';
import { Seccion, cuenta } from '../Seccion';
import { Selector } from '../Selector';
import type { PropsPestana } from './comun';

/** A qué habilidad van las ventajas que se aplican a una elegida, como «Apto en una materia». */
function Elecciones({ personaje, datos, set }: PropsPestana) {
  const secundarias = datos.secundarias.length > 0 ? datos.secundarias : SECUNDARIAS;
  const suyas = VENTAJAS_CON_HABILIDAD.filter((v) => personaje.ventajas.includes(v));
  if (suyas.length === 0) return null;
  const elegir = (ventaja: string, i: number, habilidad: string) => {
    const lista = [...(personaje.eleccionesVentajas?.[ventaja] ?? [])];
    lista[i] = habilidad;
    set({
      eleccionesVentajas: { ...(personaje.eleccionesVentajas ?? {}), [ventaja]: lista.filter(Boolean) },
    });
  };
  return (
    <div className="elecciones">
      <h3>A qué habilidad van</h3>
      <p className="menor tenue">
        Cada habilidad que elijas es una vez que tomas la ventaja, hasta tres, y cada vez cuesta sus PC.
      </p>
      {suyas.map((ventaja) => {
        const elegidas = personaje.eleccionesVentajas?.[ventaja] ?? [];
        const casillas = Math.min(MAXIMO_HABILIDADES_POR_VENTAJA, elegidas.length + 1);
        return (
          <fieldset key={ventaja}>
            <legend>{ventaja}</legend>
            {Array.from({ length: casillas }, (_, i) => (
              <select
                key={i}
                aria-label={`${ventaja}: habilidad ${i + 1}`}
                value={elegidas[i] ?? ''}
                onChange={(e) => elegir(ventaja, i, e.target.value)}
              >
                <option value="">{i === 0 ? 'Elige habilidad' : 'Otra vez, si quieres'}</option>
                {secundarias.map((s) => <option key={s.nombre} value={s.nombre}>{s.nombre}</option>)}
              </select>
            ))}
          </fieldset>
        );
      })}
    </div>
  );
}

export function Ventajas(props: PropsPestana) {
  const { personaje, ficha, catalogo, set } = props;
  const ventajas = useColeccion(catalogo, 'ventajas');
  const legados = useColeccion(catalogo, 'legadosSangre');
  const seAplica = (nombre: string) => (EFECTOS[nombre] ? 'se aplica sola' : undefined);
  const susLegados = personaje.legados ?? [];
  return (
    <>
      <Seccion
        titulo="Ventajas"
        resumen={cuenta(personaje.ventajas.length, 'elegida', 'elegidas', 'ninguna')}
        ayuda={
          <>
            Las que dicen «se aplica sola» cambian los números de la ficha. El efecto de las demás lo
            lleváis vosotros, o lo apuntas en la columna Esp. de Habilidades.
          </>
        }
      >
        <Selector
          opciones={ventajas.filter((v) => !v.esDesventaja)}
          claveDe={(v) => v.nombre}
          detalleDe={(v) => `${v.coste} PC`}
          explicaDe={(v) => seAplica(v.nombre)}
          grupoDe={(v) => v.tipo}
          seleccionadas={personaje.ventajas}
          onCambiar={(v) => set({ ventajas: v })}
          etiquetaBusqueda="Buscar ventaja"
        />
        <Elecciones {...props} />
      </Seccion>

      <Seccion
        titulo="Desventajas"
        resumen={
          personaje.desventajas.length > 0
            ? `${personaje.desventajas.length}, dan ${ficha.puntosCreacion.ganados} PC`
            : 'ninguna'
        }
        abierta={personaje.desventajas.length > 0}
        ayuda="Dan Puntos de Creación, con el tope que tenga puesto la mesa."
      >
        <Selector
          opciones={ventajas.filter((v) => v.esDesventaja)}
          claveDe={(v) => v.nombre}
          detalleDe={(v) => `+${Math.abs(v.coste)} PC`}
          explicaDe={(v) => seAplica(v.nombre)}
          grupoDe={(v) => v.tipo}
          seleccionadas={personaje.desventajas}
          onCambiar={(v) => set({ desventajas: v })}
          etiquetaBusqueda="Buscar desventaja"
        />
      </Seccion>

      <Seccion
        titulo="Legados de Sangre"
        resumen={cuenta(susLegados.length, 'elegido', 'elegidos')}
        abierta={susLegados.length > 0}
        ayuda={
          <>
            Poderes que se llevan en la sangre, del Dominus Exxet. Se pagan con los mismos Puntos de
            Creación que las ventajas, y además dan <strong>+1 al ajuste de nivel</strong> por muchos que
            tengas: no suben tus bonos, sólo encarecen la experiencia. No se pueden coger al subir de
            nivel: o naces con ellos o no.
          </>
        }
      >
        <Selector
          opciones={legados}
          claveDe={(l) => l.legado}
          detalleDe={(l) => `${l.coste} PC`}
          explicaDe={(l) => l.efecto}
          seleccionadas={susLegados}
          onCambiar={(v) => set({ legados: v })}
          etiquetaBusqueda="Buscar Legado"
        />
      </Seccion>
    </>
  );
}
