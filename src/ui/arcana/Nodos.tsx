import { useState } from 'react';
import {
  DIFICULTAD_BASE_NODO,
  GRADOS_SANCTUM,
  ZEON_POR_EFECTO_MENOR,
  beneficiosDe,
  calcularNodo,
  consecuenciaDe,
  crearSanctum,
  type Beneficio,
  type Dominio,
} from '../../motor/nodos';
import type { Reglamento } from '../../motor/reglamento';
import { Dato } from '../Dato';
import { CampoNumero } from '../Numero';
import { Segmentos } from '../Segmentos';
import { conSigno } from '../texto';
import { Avisos } from './comun';
import { ControlDePoder } from './ControlDePoder';

const DOMINIOS: { valor: Dominio; texto: string }[] = [
  { valor: 'magia', texto: 'Magia' },
  { valor: 'psiquico', texto: 'Poderes psíquicos' },
  { valor: 'ki', texto: 'Ki' },
];

const ESTADOS = [
  { valor: -3, texto: 'Controlado, muy avanzado' },
  { valor: -2, texto: 'Controlado' },
  { valor: -1, texto: 'Controlado, sistema básico' },
  { valor: 0, texto: 'Normal' },
  { valor: 1, texto: 'Algo corrompido' },
  { valor: 3, texto: 'Corrompido' },
  { valor: 5, texto: 'Caótico' },
];

const loQueCuesta = (b: Beneficio) =>
  [b.nota === 'NA' ? 'sin coste' : conSigno(b.modificador), b.nota !== 'NA' && b.nota].filter(Boolean).join(', ');

function Nodo({ reglamento }: { reglamento: Reglamento }) {
  const [dominio, setDominio] = useState<Dominio>('magia');
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [estado, setEstado] = useState(0);
  const [primerEnlace, setPrimerEnlace] = useState(true);
  const [poder, setPoder] = useState(10);
  const tabla = beneficiosDe(dominio);
  const grupos = [...new Set(tabla.map((b) => b.grupo))];
  const r = calcularNodo({ dominio, beneficios: elegidos, estadoDelNodo: estado, primerEnlace });

  return (
    <section className="panel">
      <h2>Sincronizar con un Nodo</h2>
      <p className="tenue">
        Sólo hay siete en toda Gaïa. Se eligen los beneficios y se hace un control de Poder contra{' '}
        {DIFICULTAD_BASE_NODO} más lo que sumen. Si sale, duran cinco asaltos.
      </p>
      <Segmentos
        etiqueta="Lo que se busca en el Nodo"
        opciones={DOMINIOS}
        valor={dominio}
        onElegir={(d) => { setDominio(d); setElegidos([]); }}
      />
      {/* De cada tipo de ventaja sólo se puede coger una, así que cada tipo es un desplegable. */}
      <div className="rejilla">
        {grupos.map((g) => {
          const suyos = tabla.filter((b) => b.grupo === g);
          const id = `nodo-${g.replace(/\s/g, '-')}`;
          return (
            <div key={g} className="campo">
              <label htmlFor={id}>{g}</label>
              <select
                id={id}
                value={elegidos.find((e) => suyos.some((b) => b.beneficio === e)) ?? ''}
                onChange={(e) =>
                  setElegidos((a) => [
                    ...a.filter((x) => !suyos.some((b) => b.beneficio === x)),
                    ...(e.target.value ? [e.target.value] : []),
                  ])}
              >
                <option value="">Nada</option>
                {suyos.map((b) => (
                  <option key={b.beneficio} value={b.beneficio}>{b.beneficio} ({loQueCuesta(b)})</option>
                ))}
              </select>
            </div>
          );
        })}
        <div className="campo">
          <label htmlFor="nodo-estado">Estado del Nodo</label>
          <select id="nodo-estado" value={estado} onChange={(e) => setEstado(Number(e.target.value))}>
            {ESTADOS.map((x) => <option key={x.valor} value={x.valor}>{x.texto} ({conSigno(x.valor)})</option>)}
          </select>
        </div>
        <CampoNumero id="nodo-poder" etiqueta="Poder" min={1} valor={poder} onCambiar={setPoder} />
      </div>
      <label className="opcion">
        <input type="checkbox" checked={primerEnlace} onChange={() => setPrimerEnlace((v) => !v)} />
        <span>Es la primera vez que se enlaza con este Nodo <span className="debil">(+1)</span></span>
      </label>
      <ControlDePoder valor={poder} dificultad={r.dificultad} reglamento={reglamento}>
        {(margen) => {
          const consecuencia = consecuenciaDe(dominio, -margen);
          return consecuencia
            ? <p><strong>{consecuencia.resultado}.</strong> {consecuencia.efecto}</p>
            : <p>Los beneficios duran cinco asaltos sin volver a tirar. Cambiarlos pide otro control.</p>;
        }}
      </ControlDePoder>
      <Avisos avisos={r.avisos} />
    </section>
  );
}

function Sanctum() {
  const [grado, setGrado] = useState(2);
  const [menores, setMenores] = useState(5);
  const [mayores, setMayores] = useState(1);
  const [presencia, setPresencia] = useState(0);
  const s = crearSanctum(grado, menores, mayores, presencia);

  return (
    <section className="panel">
      <h2>Crear un Sanctum Sanctorum</h2>
      <p className="tenue">
        No se tira, se paga, y para siempre: cada Efecto Menor cuesta {ZEON_POR_EFECTO_MENOR} puntos de
        Zeón máximo y cada Mayor, un punto de Poder.
      </p>
      <Segmentos
        etiqueta="Grado"
        opciones={GRADOS_SANCTUM.map((g) => ({ valor: g.grado, texto: `Grado ${g.grado}` }))}
        valor={grado}
        onElegir={setGrado}
      />
      <div className="rejilla">
        <CampoNumero
          id="sanctum-menores" etiqueta="Efectos Menores" min={0} valor={menores} onCambiar={setMenores}
          nota={s.grado && `De ${s.grado.menores} como mucho`}
        />
        <CampoNumero
          id="sanctum-mayores" etiqueta="Efectos Mayores" min={0} valor={mayores} onCambiar={setMayores}
          nota={s.grado && (s.grado.mayores === 0 ? 'Este grado no admite' : `De ${s.grado.mayores} como mucho`)}
        />
        <CampoNumero id="sanctum-presencia" etiqueta="Presencia base del mago" min={0} valor={presencia} onCambiar={setPresencia} />
      </div>
      <div className="fila-datos">
        <Dato nombre="Zeón máximo" valor={conSigno(-s.zeonMaximoSacrificado)} nota="para siempre" />
        <Dato nombre="Poder" valor={conSigno(-s.poderSacrificado)} nota="para siempre" />
        <Dato nombre="Presencia" valor={s.presenciaRequerida} nota="como poco" />
        <Dato nombre="Ritual de Ocultismo"><span className="texto-dato">{s.ritual}</span></Dato>
      </div>
      {s.grado && <p>{s.grado.requisitos}</p>}
      <Avisos avisos={s.avisos} />
    </section>
  );
}

/** Los Nodos y los Santuarios. Arcana Exxet, cap. 10. Las dos reglas son opcionales. */
export function Nodos({ reglamento }: { reglamento: Reglamento }) {
  return (
    <>
      <Nodo reglamento={reglamento} />
      <Sanctum />
    </>
  );
}
