import { useState } from 'react';
import type { EntradaTabla } from '../datos/tipos';
import type { Caracteristica } from '../motor/personaje';
import {
  BONOS_POR_NIVEL,
  SHEELE_VACIA,
  TIPO_POR_TIRADA,
  calcularSheele,
  cederACT,
  potenciacionMistica,
  type EleccionesSheele,
  type SenorDeLaSheele,
  type TipoSheele,
} from '../motor/sheele';
import { Dato } from './Dato';
import { Icono } from './Icono';
import { NOMBRE_CARACTERISTICA } from './nombres';
import { CampoNumero } from './Numero';
import { Ayuda, Seccion, cuenta } from './Seccion';
import { Selector } from './Selector';

interface Props {
  elecciones: EleccionesSheele;
  senor: SenorDeLaSheele;
  tipos: TipoSheele[];
  /** Las secundarias del señor, para avisar si la Sheele le pasa en conocimiento. */
  habilidadesDelSenor?: Record<string, number>;
  /** Las 95 mejoras del catálogo. */
  mejoras: EntradaTabla[];
  actDelSenor: number;
  onCambiar: (e: EleccionesSheele) => void;
}

/** Las mejoras que sirven para cualquier Sheele; las demás son del elemento de cada una. */
const GENERALES = ['ESOTÉRICAS', 'FORMA DE ALMA', 'MAGIA', 'POTENCIACIÓN'];

/** Una cosa que sube y baja de uno en uno, con lo que lleva subido. */
function Subible({
  nombre,
  valor,
  nota,
  onSubir,
  onBajar,
}: {
  nombre: string;
  valor: number;
  nota?: string;
  onSubir: () => void;
  onBajar?: () => void;
}) {
  return (
    <li>
      <span>
        {nombre}
        {nota && <small>{nota}</small>}
      </span>
      <span className="cifra">{valor}</span>
      <span className="pasador corto">
        <button type="button" aria-label={`Bajar ${nombre}`} disabled={!onBajar} onClick={onBajar}>
          <Icono nombre="menos" />
        </button>
        <button type="button" aria-label={`Subir ${nombre}`} onClick={onSubir}>
          <Icono nombre="mas" />
        </button>
      </span>
    </li>
  );
}

export function EditorSheele({
  elecciones,
  senor,
  tipos,
  habilidadesDelSenor = {},
  mejoras,
  actDelSenor,
  onCambiar,
}: Props) {
  const [zeonPotenciacion, setZeonPotenciacion] = useState(40);
  const [actCedido, setActCedido] = useState(0);

  const e = elecciones ?? SHEELE_VACIA;
  const tipo = tipos.find((t) => t.tipo === e.tipo);
  const ficha = calcularSheele(e, tipo, senor, habilidadesDelSenor);
  const pot = potenciacionMistica(zeonPotenciacion, senor.controlar, e.formaDeAlma);
  const act = cederACT(actDelSenor, actCedido);
  const suyas = e.mejoras ?? [];

  const set = (cambios: Partial<EleccionesSheele>) => onCambiar({ ...e, ...cambios });
  const mover = (campo: 'subidasCaracteristica' | 'bonosHabilidad', clave: string, cuanto: number) =>
    set({ [campo]: { ...e[campo], [clave]: Math.max((e[campo][clave] ?? 0) + cuanto, 0) } });

  const disponibles = mejoras.filter((m) => {
    const g = String(m.grupo ?? '').toUpperCase();
    return GENERALES.includes(g) || g === (e.tipo || '').toUpperCase();
  });
  const conValor = (v: unknown) => v !== undefined && v !== null && v !== '' && v !== '-';

  return (
    <Seccion
      titulo="Sheele"
      resumen={e.tipo || 'sin Sheele'}
      abierta={Boolean(e.tipo)}
      ayuda={
        <>
          Una Sheele, o Espíritu del Alma, <strong>no se calcula como una criatura normal</strong>: no tiene PD ni
          desarrolla habilidades, y casi todos sus valores salen de su señor. Sus PV son el doble de tu presencia, su
          turno el tuyo desarmado, y comparte tus resistencias.
        </>
      }
    >
      <div className="rejilla">
        <div className="campo">
          <label htmlFor="sheele-tipo">Tipo</label>
          <select id="sheele-tipo" value={e.tipo} onChange={(ev) => set({ tipo: ev.target.value })}>
            <option value="">Sin Sheele</option>
            {tipos.map((t) => <option key={t.tipo} value={t.tipo}>{t.tipo}, {t.nombre}</option>)}
          </select>
          {!e.tipo && (
            <small>
              Con un D100: {TIPO_POR_TIRADA.map((f) => `${f.desde}-${f.hasta} ${f.tipo}`).join(', ')}.
            </small>
          )}
        </div>
      </div>

      {e.tipo && (
        <>
          <div className="fila-datos">
            <Dato nombre="Puntos de Vida" valor={ficha.puntosVida} nota="doble de tu presencia" />
            <Dato nombre="Turno" valor={ficha.turno} nota="el tuyo desarmado" />
            <Dato nombre="Proyección Mágica" valor={ficha.proyeccionMagica} nota="doble de tu presencia base" />
            {Object.entries(ficha.resistencias).map(([k, v]) => <Dato key={k} nombre={k} valor={v} nota="la tuya" />)}
          </div>
          {ficha.avisos.length > 0 && (
            <ul className="aviso">{ficha.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
          )}

          <div className="columnas anchas">
            <div>
              <h3>Características</h3>
              <Ayuda>
                Las de su elemento. Cada vez que <em>tú</em> subes de nivel puedes sumarle +1 a una: una por nivel, no
                una cada dos.
              </Ayuda>
              <ul className="subibles">
                {Object.entries(ficha.caracteristicas).map(([c, v]) => (
                  <Subible
                    key={c}
                    nombre={NOMBRE_CARACTERISTICA[c as Caracteristica] ?? c}
                    valor={v}
                    nota={e.subidasCaracteristica[c] ? `+${e.subidasCaracteristica[c]} de tus niveles` : undefined}
                    onSubir={() => mover('subidasCaracteristica', c, 1)}
                    onBajar={e.subidasCaracteristica[c] ? () => mover('subidasCaracteristica', c, -1) : undefined}
                  />
                ))}
              </ul>
            </div>
            <div>
              <h3>Secundarias</h3>
              <p className="tenue menor">
                Bonos de +10: {ficha.bonosRepartidos} de {ficha.bonosDisponibles}, a {BONOS_POR_NIVEL} por nivel tuyo.
              </p>
              <Ayuda>
                Nunca suman el bono de característica, y ninguna basada en el conocimiento puede pasar de lo que tú
                sepas en esa misma habilidad.
              </Ayuda>
              <ul className="subibles">
                {Object.entries(ficha.habilidades).map(([h, v]) => (
                  <Subible
                    key={h}
                    nombre={h}
                    valor={v}
                    nota={e.bonosHabilidad[h] ? cuenta(e.bonosHabilidad[h], 'bono', 'bonos') : undefined}
                    onSubir={() => mover('bonosHabilidad', h, 1)}
                    onBajar={e.bonosHabilidad[h] ? () => mover('bonosHabilidad', h, -1) : undefined}
                  />
                ))}
              </ul>
            </div>
          </div>

          <h3>Mejoras</h3>
          <Selector
            opciones={disponibles}
            claveDe={(m) => String(m.mejora ?? '')}
            grupoDe={(m) => String(m.grupo ?? '')}
            detalleDe={(m) => (conValor(m.zeon) ? `${m.zeon} Zeón` : '')}
            explicaDe={(m) =>
              [
                conValor(m.proyeccion) ? `Proyección ${m.proyeccion}` : '',
                conValor(m.dano) ? `Daño ${m.dano}` : '',
                m.efecto ? String(m.efecto) : '',
              ].filter(Boolean).join('. ') || undefined
            }
            seleccionadas={suyas}
            onCambiar={(v) => set({ mejoras: v })}
            etiquetaBusqueda="Buscar mejora"
          />

          <h3>En la mesa</h3>
          <label className="opcion">
            <input type="checkbox" checked={Boolean(e.formaDeAlma)} onChange={() => set({ formaDeAlma: !e.formaDeAlma })} />
            <span>
              Está en Forma de Alma
              <small>La Potenciación Mística le rinde la mitad.</small>
            </span>
          </label>
          <div className="rejilla">
            <CampoNumero
              id="sheele-zeon"
              etiqueta="Zeón en Potenciación Mística"
              nota={`+${pot.bono} a su acción, con tope ${pot.tope} por Controlar ${senor.controlar}`}
              min={0}
              step={10}
              valor={zeonPotenciacion}
              onCambiar={setZeonPotenciacion}
            />
            <CampoNumero
              id="sheele-act"
              etiqueta="ACT que le cedes"
              nota={`Tú acumulas ${act.senor} y ella ${act.sheele}`}
              min={0}
              max={actDelSenor}
              valor={actCedido}
              onCambiar={setActCedido}
            />
          </div>
          {pot.avisos.map((a) => <p key={a} className="menor tenue">{a}</p>)}
          <p className="menor debil">
            Es la Sheele quien lanza el conjuro, así que usa su propia Proyección Mágica y sólo puede lanzar lo que ella
            conozca, aunque tú sepas más.
          </p>
        </>
      )}
    </Seccion>
  );
}
