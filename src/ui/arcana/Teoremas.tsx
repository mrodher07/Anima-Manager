import { useState } from 'react';
import type { TeoremaMagia } from '../../datos/tipos';
import type { Reglamento } from '../../motor/reglamento';
import {
  DISTANCIA_EFECTO,
  DURACION_EFECTO,
  ESPECIALIDADES,
  TIEMPO_OFUDA,
  VINCULOS_FISICOS,
  ZONAS_ESPIRITUALES,
  calcularEfectoNatural,
  calcularShamanica,
  calcularVodoun,
  costeSinOfuda,
  crearOfuda,
  danoVodoun,
  resultadoDe,
  type Afinidad,
  type GradoConjuro,
  type ZonaEspiritual,
} from '../../motor/teoremas';
import { Dato } from '../Dato';
import { CampoNumero } from '../Numero';
import { Segmentos } from '../Segmentos';
import { conSigno } from '../texto';
import { Avisos, Fichero } from './comun';
import { ControlDePoder } from './ControlDePoder';

function Onmyodo() {
  const [nivel, setNivel] = useState(20);
  const [costeBase, setCosteBase] = useState(50);
  const [tiempo, setTiempo] = useState('Media hora');
  const o = crearOfuda(nivel, costeBase, tiempo);
  const sin = costeSinOfuda(costeBase);

  return (
    <section className="panel">
      <h2>Crear un Ofuda</h2>
      <div className="rejilla">
        <CampoNumero id="ofuda-nivel" etiqueta="Nivel del conjuro" min={2} max={90} valor={nivel} onCambiar={setNivel} />
        <CampoNumero id="ofuda-coste" etiqueta="Coste en Grado Base" min={0} valor={costeBase} onCambiar={setCosteBase} />
        <div className="campo">
          <label htmlFor="ofuda-tiempo">Tiempo que se le dedica</label>
          <select id="ofuda-tiempo" value={tiempo} onChange={(e) => setTiempo(e.target.value)}>
            {TIEMPO_OFUDA.map((t) => (
              <option key={t.tiempo} value={t.tiempo}>{t.tiempo} ({conSigno(t.modificador)})</option>
            ))}
          </select>
        </div>
      </div>
      <div className="fila-datos">
        <Dato
          nombre="Caligrafía Ritual"
          valor={o.fueraDeTabla ? '·' : o.dificultad}
          nota={o.fueraDeTabla ? 'El manual llega a nivel 90' : `${o.dificultadBase} de base, ${conSigno(o.porTiempo)} por tiempo`}
        />
        <Dato nombre="Zeón dentro" valor={o.zeonInvertido} nota="la mitad del Grado Base" />
        <Dato nombre="Zeón Máximo" valor={conSigno(-o.reduccionZeonMaximo)} nota="mientras exista" />
        <Dato nombre="Lanzarlo sin Ofuda" valor={sin.coste} nota="sólo en Grado Base" />
      </div>
      <p className="tenue">
        No cabe más de la mitad: pasarse lo quema en el acto. Al consumirse o destruirse, quien lo
        creó recupera el Zeón Máximo, no el Zeón gastado.
      </p>
    </section>
  );
}

function Vodoun() {
  const [vinculos, setVinculos] = useState<string[]>([]);
  const [ritual, setRitual] = useState(false);
  const [lejos, setLejos] = useState(false);
  const [km, setKm] = useState(100);
  const [dano, setDano] = useState(100);
  const r = calcularVodoun({ vinculos, ritualDeVinculacion: ritual, granDistancia: lejos, kilometros: km });

  return (
    <>
      <section className="panel">
        <h2>Vínculos físicos</h2>
        <fieldset>
          <legend>Lo que el brujo tiene de su víctima</legend>
          <div className="columnas anchas">
            {VINCULOS_FISICOS.map((v) => (
              <label className="opcion" key={v.vinculo}>
                <input
                  type="checkbox"
                  checked={vinculos.includes(v.vinculo)}
                  onChange={() => setVinculos((a) => (a.includes(v.vinculo) ? a.filter((x) => x !== v.vinculo) : [...a, v.vinculo]))}
                />
                <span>{v.vinculo} <span className="debil">({conSigno(v.bono)})</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="opcion">
          <input type="checkbox" checked={ritual} onChange={() => setRitual((x) => !x)} />
          <span>Ritual de Vinculación<small>Alcanza sin Proyección Mágica, gastando un vínculo.</small></span>
        </label>
        {ritual && (
          <label className="opcion">
            <input type="checkbox" checked={lejos} onChange={() => setLejos((x) => !x)} />
            <span>A gran distancia, sin verle<small>Hay que saber su nombre y su aspecto.</small></span>
          </label>
        )}
        {ritual && lejos && (
          <div className="medio">
            <CampoNumero id="vodoun-km" etiqueta="A cuántos kilómetros" min={0} valor={km} onCambiar={setKm} />
          </div>
        )}
        <div className="fila-datos">
          <Dato nombre="Sube la RM a superar" valor={conSigno(r.bonoRM)} />
          {r.automatico && (
            <Dato nombre="El blanco suma" valor={conSigno(r.bonoRMObjetivo)} nota="por no fijarlo con Proyección" />
          )}
          {r.automatico && <Dato nombre="Queda en" valor={conSigno(r.neto)} nota="a favor del brujo" />}
          {r.horasDeRitual > 0 && <Dato nombre="El ritual dura" valor={`${r.horasDeRitual} h`} nota="una por cada 25 km" />}
        </div>
        {r.gastadoEnVincular && (
          <p className="tenue">
            Para enlazar el hechizo se consume <strong>{r.gastadoEnVincular.toLowerCase()}</strong>, así que
            ese vínculo no da su bono.
          </p>
        )}
        <Avisos avisos={r.avisos} />
      </section>

      <section className="panel">
        <h2>Debilidad ofensiva</h2>
        <div className="medio">
          <CampoNumero id="vodoun-dano" etiqueta="Daño final del conjuro de Ataque" min={0} valor={dano} onCambiar={setDano} />
        </div>
        <div className="fila-datos">
          <Dato nombre="Daño que hace" valor={danoVodoun(dano)} nota="la mitad, redondeando a 5 hacia arriba" />
        </div>
      </section>
    </>
  );
}

const GRADOS: GradoConjuro[] = ['Base', 'Intermedio', 'Avanzado', 'Arcano'];
const AFINIDADES: Afinidad[] = ['Afines', 'Neutrales', 'Opuestos'];

function Shamanica() {
  const [zona, setZona] = useState<ZonaEspiritual>('Normal');
  const [llamar, setLlamar] = useState(false);
  const [grado, setGrado] = useState<GradoConjuro>('Base');
  const [afinidad, setAfinidad] = useState<Afinidad>('Neutrales');
  const r = calcularShamanica(zona, llamar, grado, afinidad);
  const en = <T extends string>(xs: readonly T[]) => xs.map((x) => ({ valor: x, texto: x }));

  return (
    <section className="panel">
      <h2>Lanzar en una zona espiritual</h2>
      <div className="etiqueta">La zona, por su naturaleza</div>
      <Segmentos etiqueta="Zona" opciones={en(ZONAS_ESPIRITUALES)} valor={zona} onElegir={setZona} />
      <div className="etiqueta">Grado que se pretende</div>
      <Segmentos etiqueta="Grado" opciones={en(GRADOS)} valor={grado} onElegir={setGrado} />
      <div className="etiqueta">Los espíritus del sitio son</div>
      <Segmentos etiqueta="Espíritus" opciones={en(AFINIDADES)} valor={afinidad} onElegir={setAfinidad} />
      <label className="opcion">
        <input type="checkbox" checked={llamar} onChange={() => setLlamar((x) => !x)} />
        <span>Llamar Espíritus<small>Sube la zona un grado antes de lanzar.</small></span>
      </label>
      <div className="fila-datos">
        <Dato nombre="Sale en grado"><span className="texto-dato">{r.fracasa ? 'Fracasa' : (r.grado ?? '·')}</span></Dato>
        <Dato nombre="Zona al lanzar"><span className="texto-dato">{r.zona}</span></Dato>
        {r.zeonLlamada > 0 && <Dato nombre="La llamada cuesta" valor={r.zeonLlamada} nota="de Zeón" />}
        {r.mitadDeZeon && <Dato nombre="Zeón del conjuro" valor="½" nota="del coste normal" />}
        {r.bonoACT > 0 && <Dato nombre="ACT y Proyección" valor={conSigno(r.bonoACT)} />}
      </div>
      <Avisos avisos={r.avisos} />
      <p className="menor debil">
        Si los espíritus de un sitio son afines lo decide la mesa: depende de quién es el personaje y
        de lo que ha hecho.
      </p>
    </section>
  );
}

function MagiaNatural({ reglamento }: { reglamento: Reglamento }) {
  const [nivel, setNivel] = useState(2);
  const [distancia, setDistancia] = useState('Proyectado +0');
  const [duracion, setDuracion] = useState('Instantáneo');
  const [zeon, setZeon] = useState(150);
  const [poder, setPoder] = useState(8);
  const [especialidad, setEspecialidad] = useState('');
  const [dentro, setDentro] = useState(true);
  const [puro, setPuro] = useState(false);
  const [pasoAtras, setPasoAtras] = useState(false);

  const e = calcularEfectoNatural({
    nivel,
    distancia,
    duracion,
    zeon,
    dentroDeSuEspecialidad: especialidad ? dentro : null,
    elementalistaPuro: especialidad === 'Elementalista' && puro,
    unPasoAtras: pasoAtras,
  });

  return (
    <section className="panel">
      <h2>Efecto místico natural</h2>
      <div className="etiqueta">Nivel del efecto, que lo pone el máster</div>
      <Segmentos
        etiqueta="Nivel del efecto"
        opciones={[1, 2, 3, 4, 5].map((n) => ({ valor: n, texto: String(n) }))}
        valor={nivel}
        onElegir={setNivel}
      />
      <div className="rejilla">
        <div className="campo">
          <label htmlFor="nat-dist">Distancia</label>
          <select id="nat-dist" value={distancia} onChange={(ev) => setDistancia(ev.target.value)}>
            {DISTANCIA_EFECTO.map((d) => (
              <option key={d.distancia} value={d.distancia}>{d.distancia} ({conSigno(d.modificador)})</option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="nat-dur">Duración</label>
          <select id="nat-dur" value={duracion} onChange={(ev) => setDuracion(ev.target.value)}>
            {DURACION_EFECTO.map((d) => (
              <option key={d.duracion} value={d.duracion}>{d.duracion} ({conSigno(d.modificador)})</option>
            ))}
          </select>
        </div>
        <CampoNumero id="nat-zeon" etiqueta="Zeón acumulado" min={0} valor={zeon} onCambiar={setZeon} />
        <CampoNumero id="nat-poder" etiqueta="Poder" min={1} valor={poder} onCambiar={setPoder} />
        <div className="campo">
          <label htmlFor="nat-esp">Especialidad</label>
          <select id="nat-esp" value={especialidad} onChange={(ev) => setEspecialidad(ev.target.value)}>
            <option value="">Ninguna</option>
            {ESPECIALIDADES.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
      </div>
      {especialidad && (
        <label className="opcion">
          <input type="checkbox" checked={dentro} onChange={() => setDentro((x) => !x)} />
          <span>El efecto cae dentro de su campo</span>
        </label>
      )}
      {especialidad === 'Elementalista' && (
        <label className="opcion">
          <input type="checkbox" checked={puro} onChange={() => setPuro((x) => !x)} />
          <span>Se ciñe a un solo elemento<small>+4 con el suyo, y nada con el resto.</small></span>
        </label>
      )}
      <label className="opcion">
        <input type="checkbox" checked={pasoAtras} onChange={() => setPasoAtras((x) => !x)} />
        <span>Es un mago acostumbrado a conjuros<small>Regla opcional «Un paso atrás»: −4.</small></span>
      </label>
      <p className="menor debil">
        Dificultad: {e.dificultadBase} por el nivel, {conSigno(e.porDistancia)} por la distancia y{' '}
        {conSigno(e.porDuracion)} por la duración.
      </p>
      <ControlDePoder
        valor={poder + e.bonoTotal}
        desglose={e.bonoTotal !== 0 ? `${poder} ${conSigno(e.bonoTotal)}` : undefined}
        dificultad={e.dificultadFinal}
        reglamento={reglamento}
      >
        {(margen) => <p>{resultadoDe(margen).efecto}</p>}
      </ControlDePoder>
    </section>
  );
}

/** Los Teoremas de Magia: cómo funciona cada uno y las cuentas que trae. */
export function Teoremas({ teoremas, reglamento }: { teoremas: TeoremaMagia[]; reglamento: Reglamento }) {
  // Sin nada elegido, el primero: el manual puede tardar en llegar más que la pantalla.
  const [pedido, setPedido] = useState<string | null>(null);
  const t = teoremas.find((x) => x.teorema === pedido) ?? teoremas[0];
  if (!t) return null;
  const elegido = t.teorema;
  return (
    <>
      <section className="panel">
        <Segmentos
          etiqueta="Teorema"
          opciones={teoremas.map((x) => ({ valor: x.teorema, texto: x.teorema }))}
          valor={elegido}
          onElegir={setPedido}
        />
        <p className="prosa">{t.descripcion}</p>
        <Fichero campos={[['A favor', t.ventajas], ['En contra', t.desventajas], ['Otras reglas', t.reglas]]} />
        {elegido === 'General' && (
          <p className="tenue">Es el que usa el resto de la aplicación: no tiene cuentas propias.</p>
        )}
      </section>
      {elegido === 'Onmyodo' && <Onmyodo />}
      {elegido === 'Vodoun' && <Vodoun />}
      {elegido === 'Shamanica' && <Shamanica />}
      {elegido === 'Magia natural' && <MagiaNatural reglamento={reglamento} />}
    </>
  );
}
