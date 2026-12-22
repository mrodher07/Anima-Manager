/**
 * Las casillas de raza que la hoja tiene en su pestaña Personalización: sólo salen para las
 * razas que las usan.
 */
import {
  CERCANIA_DRAGON, EXTASIS_VETALA, TRANSFORMACION_TUAN_DALYR, type OpcionesRaza,
} from '../motor/razas';

interface Props {
  raza: string;
  opciones: OpcionesRaza;
  onCambiar: (o: OpcionesRaza) => void;
}

function Marca({ etiqueta, valor, onCambiar }: { etiqueta: string; valor?: boolean; onCambiar: (v: boolean) => void }) {
  return (
    <label className="opcion">
      <input type="checkbox" checked={valor ?? false} onChange={(e) => onCambiar(e.target.checked)} />
      <span>{etiqueta}</span>
    </label>
  );
}

export function tieneOpcionesRaza(raza: string): boolean {
  return ['Vetala', 'Nephilim Vetala', 'Ebudan', 'Tuan Dalyr', 'Turak'].includes(raza);
}

export function OpcionesRazaEditor({ raza, opciones: o, onCambiar }: Props) {
  const cambiar = (c: Partial<OpcionesRaza>) => onCambiar({ ...o, ...c });

  if (raza === 'Vetala' || raza === 'Nephilim Vetala') {
    return (
      <fieldset className="regla">
        <legend>Sangre</legend>
        <div className="rejilla">
          <div className="campo">
            <label htmlFor="extasis">Éxtasis sanguíneo</label>
            <select
              id="extasis"
              value={o.extasis ?? ''}
              onChange={(e) => cambiar({ extasis: (e.target.value || undefined) as OpcionesRaza['extasis'] })}
            >
              <option value="">Sin elegir</option>
              {EXTASIS_VETALA.map((c) => <option key={c} value={c}>+1 {c}</option>)}
            </select>
          </div>
        </div>
        <Marca etiqueta="En éxtasis ahora" valor={o.extasisActivo} onCambiar={(v) => cambiar({ extasisActivo: v })} />
        {raza === 'Vetala' && (
          <Marca etiqueta="De noche: +1 FUE y +1 POD" valor={o.nocturno} onCambiar={(v) => cambiar({ nocturno: v })} />
        )}
        <Marca
          etiqueta={`Bien alimentado: Regeneración +${raza === 'Vetala' ? 4 : 1}`}
          valor={o.bienAlimentado}
          onCambiar={(v) => cambiar({ bienAlimentado: v })}
        />
      </fieldset>
    );
  }

  if (raza === 'Ebudan') {
    return (
      <fieldset className="regla">
        <legend>Sue'Aman</legend>
        <Marca
          etiqueta="Cumplido: ajuste de nivel 3, +2 POD y +2 VOL"
          valor={o.sueAman}
          onCambiar={(v) => cambiar({ sueAman: v, trascendido: v ? o.trascendido : false })}
        />
        {o.sueAman && (
          <Marca etiqueta="Trascendido: Natura 30" valor={o.trascendido} onCambiar={(v) => cambiar({ trascendido: v })} />
        )}
      </fieldset>
    );
  }

  if (raza === 'Tuan Dalyr') {
    return (
      <fieldset className="regla">
        <legend>Luna y transformación</legend>
        <div className="rejilla">
          <div className="campo">
            <label htmlFor="fase">Fase lunar</label>
            <select
              id="fase"
              value={o.faseLunar ?? 'Neutra'}
              onChange={(e) => cambiar({ faseLunar: e.target.value as OpcionesRaza['faseLunar'] })}
            >
              <option>Afín</option>
              <option>Neutra</option>
              <option>Opuesta</option>
            </select>
          </div>
        </div>
        <Marca etiqueta="Transformado" valor={o.transformado} onCambiar={(v) => cambiar({ transformado: v })} />
        {o.transformado && (
          <>
            <p className="menor tenue">
              Hasta 3 puntos en total; la fase afín da uno más a cada característica que hayas subido.
            </p>
            <div className="reparto">
              {TRANSFORMACION_TUAN_DALYR.map((c) => (
                <div className="campo" key={c}>
                  <label htmlFor={`transformacion-${c}`}>{c}</label>
                  <select
                    id={`transformacion-${c}`}
                    value={o.transformacion?.[c] ?? 0}
                    onChange={(e) =>
                      cambiar({ transformacion: { ...o.transformacion, [c]: Number(e.target.value) || undefined } })
                    }
                  >
                    <option value={0}>0</option>
                    <option value={1}>+1</option>
                    <option value={2}>+2</option>
                  </select>
                </div>
              ))}
            </div>
          </>
        )}
      </fieldset>
    );
  }

  if (raza === 'Turak') {
    const rasgos = o.cercaniaDragon ?? [];
    return (
      <fieldset className="regla">
        <legend>Cercanía con El Dragón</legend>
        <p className="menor tenue">Hasta tres rasgos. Con más de uno, el ajuste de nivel pasa a 2.</p>
        <div className="marcas">
          {CERCANIA_DRAGON.map((r) => (
            <Marca
              key={r}
              etiqueta={r}
              valor={rasgos.includes(r)}
              onCambiar={(v) =>
                cambiar({ cercaniaDragon: v ? [...rasgos, r].slice(0, 3) : rasgos.filter((x) => x !== r) })
              }
            />
          ))}
        </div>
      </fieldset>
    );
  }
  return null;
}
