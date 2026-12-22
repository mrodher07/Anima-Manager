import { useState } from 'react';
import type { Encarnacion } from '../../datos/tipos';
import {
  GRADOS,
  PENALIZADOR_SIN_INFORMACION,
  TIEMPOS_SINCRONIZACION,
  sincronizar,
  type Grado,
} from '../../motor/encarnaciones';
import { Dato } from '../Dato';
import { Segmentos } from '../Segmentos';
import { conSigno, numero } from '../texto';

/** Sincronizar con uno de los héroes de la existencia: contra qué se tira y qué se gana. */
export function Encarnaciones({ encarnaciones }: { encarnaciones: Encarnacion[] }) {
  const [nombre, setNombre] = useState('');
  const [grado, setGrado] = useState<Grado>('Menor');
  const [rasgos, setRasgos] = useState<string[]>([]);
  const [tiempo, setTiempo] = useState('Un minuto');
  const [sinInformacion, setSinInformacion] = useState(false);

  const e = encarnaciones.find((x) => x.encarnacion === nombre);
  const elegir = (
    <div className="campo">
      <label htmlFor="elige-encarnacion">Encarnación</label>
      <select
        id="elige-encarnacion"
        value={nombre}
        onChange={(ev) => {
          setNombre(ev.target.value);
          // Los rasgos son de cada una, así que al cambiar dejan de valer.
          setRasgos([]);
        }}
      >
        <option value="">Elige una…</option>
        {encarnaciones.map((x) => <option key={x.encarnacion} value={x.encarnacion}>{x.encarnacion}</option>)}
      </select>
    </div>
  );

  if (!e) {
    return (
      <section className="panel">
        {elegir}
        <p className="tenue">
          Verás sus tres grados de afinidad y, marcando los rasgos que cumpla tu personaje, la
          dificultad de sincronizar con ella.
        </p>
      </section>
    );
  }

  const calculo = sincronizar(e, { grado, rasgos, tiempo, sinInformacion });
  const afinidad = calculo.afinidad;

  return (
    <>
      <section className="panel">
        {elegir}
        {e.descripcion && <p className="tenue prosa">{e.descripcion}</p>}
      </section>

      <section className="panel">
        <h2>Control de Invocación</h2>
        <div className="fila-datos grande">
          <Dato
            nombre="Dificultad"
            valor={calculo.dificultad}
            nota={[
              `${calculo.base} de base`,
              calculo.porRasgos !== 0 && `${conSigno(calculo.porRasgos)} por rasgos`,
              calculo.porTiempo !== 0 && `${conSigno(calculo.porTiempo)} por tiempo`,
              calculo.porInformacion !== 0 && `${conSigno(calculo.porInformacion)} sin datos`,
            ].filter(Boolean).join(', ')}
          />
          <Dato nombre="Zeón" valor={numero(calculo.zeon)} />
          <Dato nombre="Nivel" valor={calculo.nivelRequerido} nota="como poco" />
        </div>

        <Segmentos
          etiqueta="Grado de afinidad"
          opciones={GRADOS.map((g) => ({ valor: g, texto: g }))}
          valor={grado}
          onElegir={setGrado}
        />
        <div className="campo medio">
          <label htmlFor="tiempo-sincro">Cuánto tiene que durar</label>
          <select id="tiempo-sincro" value={tiempo} onChange={(ev) => setTiempo(ev.target.value)}>
            {TIEMPOS_SINCRONIZACION.map((t) => (
              <option key={t.tiempo} value={t.tiempo}>{t.tiempo} ({conSigno(t.modificador)})</option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend>Rasgos que cumple, y cuánto cambian la dificultad</legend>
          <div className="columnas anchas">
            {e.modificadores.map((m) => (
              <label className="opcion" key={m.rasgo}>
                <input
                  type="checkbox"
                  checked={rasgos.includes(m.rasgo)}
                  onChange={() => setRasgos((a) => (a.includes(m.rasgo) ? a.filter((r) => r !== m.rasgo) : [...a, m.rasgo]))}
                />
                {/* El manual da lo que ayuda en positivo; en la dificultad, eso resta. */}
                <span>{m.rasgo} <span className="debil">({conSigno(-m.modificador)})</span></span>
              </label>
            ))}
            <label className="opcion">
              <input type="checkbox" checked={sinInformacion} onChange={() => setSinInformacion((v) => !v)} />
              <span>
                No conoce bien su vida ni su personalidad{' '}
                <span className="debil">({conSigno(PENALIZADOR_SIN_INFORMACION)})</span>
              </span>
            </label>
          </div>
        </fieldset>
      </section>

      {afinidad && (
        <section className="panel">
          <h2>Lo que da la afinidad {grado.toLowerCase()}</h2>
          <div className="fila-datos">
            {afinidad.hAtaque != null && <Dato nombre="Ataque" valor={afinidad.hAtaque} />}
            {afinidad.hDefensa != null && <Dato nombre={afinidad.tipoDefensa ?? 'Defensa'} valor={afinidad.hDefensa} />}
            {afinidad.proyeccionMagica != null && <Dato nombre="Proyección Mágica" valor={afinidad.proyeccionMagica} />}
            {afinidad.turno != null && <Dato nombre="Turno" valor={afinidad.turno} />}
            {afinidad.arma && <Dato nombre="Arma"><span className="texto-dato">{afinidad.arma}</span></Dato>}
          </div>
          <p className="prosa">{afinidad.poderes}</p>
          {e.poderesGenericos && (
            <>
              <h3>En cualquier grado</h3>
              <p className="prosa">{e.poderesGenericos}</p>
            </>
          )}
        </section>
      )}
    </>
  );
}
