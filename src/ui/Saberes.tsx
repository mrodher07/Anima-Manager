import { useMemo } from 'react';
import type { Catalogo } from '../datos/paquetes';
import type { Conjuro, PoderPsiquico } from '../datos/tipos';
import { DIFICULTADES } from '../motor/dados';
import { calcularTecnica, leerCoste, resumirCoste } from '../motor/tecnicas';
import type { DatosCalculo, FichaCalculada, Personaje } from '../motor/personaje';
import { Tirable } from './Dados';
import { useColeccion } from './estado';
import { Icono } from './Icono';
import type { MesaPersonaje } from './mesaPersonaje';
import { enLinea } from './texto';

/*
 * Lo que el personaje sabe hacer: conjuros, poderes y Técnicas, con lo que cuesta cada cosa y
 * lo que hace. Con una mesa delante se usan desde aquí —se gasta el Zeón o el Ki y queda
 * apuntado—; sin ella, la vista del máster, sólo se leen.
 */

const GRADOS = [
  { nombre: 'Base', clave: 'Base' },
  { nombre: 'Intermedio', clave: 'Intermedio' },
  { nombre: 'Avanzado', clave: 'Avanzado' },
  { nombre: 'Arcano', clave: 'Arcano' },
] as const;

const campo = (c: Conjuro, prefijo: string, grado: string) => c[`${prefijo}${grado}`];

function FilaConjuro({
  conjuro,
  inteligencia,
  zeon,
  mesa,
}: {
  conjuro: Conjuro;
  inteligencia: number;
  zeon: number;
  mesa?: MesaPersonaje;
}) {
  const lanzarlo = (grado: string) => {
    const coste = Number(campo(conjuro, 'zeon', grado)) || 0;
    const mantener = campo(conjuro, 'mant', grado);
    const seMantiene = typeof mantener === 'number' && mantener > 0;
    const cadaCuanto = /^s[ií]$/i.test(conjuro.diario ?? '') ? 'al día' : 'por asalto';
    const cuenta =
      `${coste} de Zeón` + (seMantiene ? ` · mantenerlo, ${mantener} ${cadaCuanto}` : '');
    mesa!.ajustar('zeonActual', -coste);
    mesa!.mostrar({
      que: `${conjuro.conjuro}, grado ${grado.toLowerCase()}`,
      total: `−${coste}`,
      cuenta,
      remate: String(campo(conjuro, 'efecto', grado) ?? ''),
    });
    mesa!.anotar(`Lanza ${conjuro.conjuro} (${grado.toLowerCase()})`, cuenta);
  };

  return (
    <details className="saber">
      <summary>
        <span className="nombre">{conjuro.conjuro}</span>
        <span className="apunte">
          {conjuro.via}, nivel {conjuro.nivel}
          {conjuro.tipo && ` · ${conjuro.tipo.toLowerCase()}`}
        </span>
        <span className="cifra zeon">{conjuro.zeonBase}</span>
      </summary>
      {conjuro.efecto && <p className="tenue">{conjuro.efecto}</p>}
      <div className="desplazable">
        <table>
          <thead>
            <tr>
              <th>Grado</th>
              <th className="num">Zeón</th>
              <th className="num">Mantener</th>
              <th>Qué hace</th>
              {mesa && <th><span className="solo-lector">Lanzarlo</span></th>}
            </tr>
          </thead>
          <tbody>
            {GRADOS.map(({ nombre, clave }) => {
              const pide = Number(campo(conjuro, 'intR', clave)) || 0;
              const coste = Number(campo(conjuro, 'zeon', clave)) || 0;
              const mantener = campo(conjuro, 'mant', clave);
              const llega = inteligencia >= pide;
              return (
                <tr key={clave} className={llega ? undefined : 'debil'}>
                  <td>
                    {nombre}
                    {!llega && <small className="bloque">pide INT {pide}</small>}
                  </td>
                  <td className="num destacado">{coste}</td>
                  <td className="num">{typeof mantener === 'number' ? mantener : 'no'}</td>
                  <td>{campo(conjuro, 'efecto', clave)}</td>
                  {mesa && (
                    <td className="num">
                      <button
                        className="accion"
                        disabled={zeon < coste}
                        title={zeon < coste ? `Te queda ${zeon} de Zeón` : `Gasta ${coste} de Zeón`}
                        onClick={() => lanzarlo(clave)}
                      >
                        Lanzar
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Conjuros({
  personaje,
  ficha,
  catalogo,
  mesa,
}: {
  personaje: Personaje;
  ficha: FichaCalculada;
  catalogo: Catalogo;
  mesa?: MesaPersonaje;
}) {
  const todos = useColeccion(catalogo, 'conjuros');
  const suyos = useMemo(() => {
    const por = new Map(todos.map((c) => [c.conjuro, c]));
    return personaje.conjuros
      .map((n) => por.get(n) ?? ({ conjuro: n, via: 'Fuera del catálogo', nivel: 0 } as Conjuro))
      .sort((a, b) => a.via.localeCompare(b.via) || a.nivel - b.nivel);
  }, [todos, personaje.conjuros]);
  const zeon = personaje.estado.zeonActual ?? ficha.zeon.valor;
  if (suyos.length === 0) return <p className="debil">Aún no ha aprendido ningún conjuro.</p>;
  return (
    <div className="saberes">
      {suyos.map((c) =>
        c.zeonBase === undefined ? (
          <p key={c.conjuro} className="saber-suelto">
            {c.conjuro} <span className="debil">{todos.length === 0 ? '' : 'no está en los manuales activos'}</span>
          </p>
        ) : (
          <FilaConjuro
            key={c.conjuro}
            conjuro={c}
            inteligencia={ficha.caracteristicas.INT.total}
            zeon={zeon}
            mesa={mesa}
          />
        ),
      )}
    </div>
  );
}

/** La columna de cada dificultad en la tabla de un poder psíquico. */
const COLUMNA: Record<string, string> = {
  Rutinaria: 'RUT', Fácil: 'FAC', Media: 'MED', Difícil: 'DIF', 'Muy difícil': 'MDF',
  Absurda: 'ABS', 'Casi imposible': 'CIM', Imposible: 'IMP', Inhumana: 'INH', Zen: 'ZEN',
};

const efectoDe = (p: PoderPsiquico, dificultad: string): string => String(p[COLUMNA[dificultad]] ?? '');

export function Poderes({
  personaje,
  ficha,
  catalogo,
  mesa,
}: {
  personaje: Personaje;
  ficha: FichaCalculada;
  catalogo: Catalogo;
  mesa?: MesaPersonaje;
}) {
  const todos = useColeccion(catalogo, 'poderesPsiquicos');
  const suyos = useMemo(() => {
    const por = new Map(todos.map((p) => [p.poder, p]));
    return personaje.poderesPsiquicos
      .map((n) => por.get(n) ?? ({ poder: n, disciplina: '', nivel: 0 } as PoderPsiquico))
      .sort((a, b) => a.disciplina.localeCompare(b.disciplina) || a.nivel - b.nivel);
  }, [todos, personaje.poderesPsiquicos]);
  const potencial = ficha.potencialPsiquico.valor;
  if (suyos.length === 0) return <p className="debil">Aún no domina ningún poder.</p>;
  return (
    <div className="saberes">
      {suyos.map((p) =>
        p.RUT === undefined ? (
          <p key={p.poder} className="saber-suelto">
            {p.poder} <span className="debil">{todos.length === 0 ? '' : 'no está en los manuales activos'}</span>
          </p>
        ) : (
          <details key={p.poder} className="saber">
            <summary>
              <span className="nombre">{p.poder}</span>
              <span className="apunte">
                {p.disciplina}, nivel {p.nivel} · {/^s/i.test(p.mantenido ?? '') ? 'se mantiene' : 'no se mantiene'}
              </span>
            </summary>
            {mesa && (
              <p>
                Tirar el potencial:{' '}
                <Tirable
                  que={`Potencial, ${p.poder}`}
                  valor={potencial}
                  signo
                  lectura={(total) => {
                    const llega = [...DIFICULTADES].reverse().find((d) => total >= d.valor);
                    return llega ? efectoDe(p, llega.nombre) : undefined;
                  }}
                />
              </p>
            )}
            <dl className="escalera">
              {DIFICULTADES.map((d) => (
                <div key={d.nombre}>
                  <dt>
                    {d.nombre} <span className="cifra">{d.valor}</span>
                  </dt>
                  <dd>{efectoDe(p, d.nombre)}</dd>
                </div>
              ))}
            </dl>
          </details>
        ),
      )}
    </div>
  );
}

export function Tecnicas({
  personaje,
  ficha,
  datos,
  catalogo,
  mesa,
}: {
  personaje: Personaje;
  ficha: FichaCalculada;
  datos: DatosCalculo;
  catalogo: Catalogo;
  mesa?: MesaPersonaje;
}) {
  const compendio = useColeccion(catalogo, 'tecnicasCompendio');
  const reserva = personaje.estado.kiActual ?? ficha.ki.reserva;

  const usar = (nombre: string, ki: number, mantenimiento: number, efecto: string) => {
    const cuenta = `${ki} de Ki` + (mantenimiento > 0 ? ` · mantenerla, ${mantenimiento} por asalto` : '');
    mesa!.ajustar('kiActual', -ki);
    mesa!.mostrar({ que: nombre, total: `−${ki}`, cuenta, remate: efecto });
    mesa!.anotar(`Usa ${nombre}`, cuenta);
  };

  const filas = [
    ...personaje.ki.tecnicas.map((t) => {
      const c = compendio.find((x) => x.tecnica === t.nombre);
      const coste = leerCoste(c?.coste ?? '');
      return {
        nombre: t.nombre,
        apunte: enLinea(c?.arbol, `nivel ${c?.nivel ?? t.nivel ?? 1}`, `${t.CM} CM`),
        ki: coste.ki,
        mantenimiento: coste.mantenimiento,
        reparto: c?.coste ?? '',
        efecto: c?.efectos ?? '',
        texto: c?.desventajas ? `Desventajas: ${c.desventajas}` : '',
      };
    }),
    ...(personaje.ki.propias ?? []).map((d) => {
      const c = calcularTecnica(d, { opciones: datos.efectosTecnica, fichas: datos.tiposEfectoTecnica });
      return {
        nombre: d.nombre || 'Técnica sin nombre',
        apunte: enLinea(d.arbol, `nivel ${d.nivel}`, `${c.CM} CM`, 'propia'),
        ki: Object.values(c.ki).reduce((t, n) => t + (n ?? 0), 0),
        mantenimiento: c.kiMantenimiento,
        reparto: resumirCoste(c.ki),
        efecto: c.detalles
          .map((x) => `${x.efecto} (${x.opcion})${x.primario ? ', primario' : ''}`)
          .join(', '),
        texto: d.descripcion ?? '',
      };
    }),
  ];
  if (filas.length === 0) return null;
  return (
    <div className="saberes">
      {filas.map((f, i) => (
        <details key={`${f.nombre}-${i}`} className="saber">
          <summary>
            <span className="nombre">{f.nombre}</span>
            <span className="apunte">{f.apunte}</span>
            {f.ki > 0 && <span className="cifra ki">{f.ki}</span>}
          </summary>
          <p>{f.efecto || 'Sin Efectos todavía.'}</p>
          {f.texto && <p className="tenue">{f.texto}</p>}
          <div className="acciones">
            {mesa && f.ki > 0 && (
              <button
                className="accion"
                disabled={reserva < f.ki}
                title={reserva < f.ki ? `Quedan ${reserva} de Ki` : undefined}
                onClick={() => usar(f.nombre, f.ki, f.mantenimiento, f.efecto)}
              >
                <Icono nombre="llama" /> Usarla: {f.ki} de Ki
              </button>
            )}
            <span className="debil menor">
              {f.reparto}
              {f.mantenimiento > 0 && ` · mantenerla, ${f.mantenimiento} por asalto`}
            </span>
          </div>
        </details>
      ))}
    </div>
  );
}
