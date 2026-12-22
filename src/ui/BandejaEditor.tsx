import type { FichaCalculada, Personaje } from '../motor/personaje';
import { Bandeja } from './Bandeja';
import { Icono } from './Icono';
import { usaKi, usaMagia, usaPsiquica } from './mesaPersonaje';

/** Lo gastado de algo que tiene tope. Pasarse no se impide: se ve. */
function Presupuesto({ nombre, gastado, tope }: { nombre: string; gastado: number; tope: number }) {
  const conTope = Number.isFinite(tope);
  const pasado = conTope && gastado > tope;
  return (
    <div className={`presupuesto${pasado ? ' pasado' : ''}`}>
      <span className="rotulo">{nombre}</span>
      <span className="cifra">
        {gastado}
        {conTope && <span className="de-tope"> / {tope}</span>}
      </span>
      {conTope && (
        <span className="barra"><i style={{ width: `${Math.min(100, tope > 0 ? (gastado / tope) * 100 : gastado > 0 ? 100 : 0)}%` }} /></span>
      )}
    </div>
  );
}

/**
 * Mientras se edita, la bandeja lleva las cuentas: lo que se ha gastado de cada cosa y lo que
 * no cuadra. Antes había que ir a la ficha a mirarlo después de cada cambio.
 */
export function BandejaEditor({ personaje, ficha }: { personaje: Personaje; ficha: FichaCalculada }) {
  const pd = ficha.pdGastados;
  const pc = ficha.puntosCreacion;
  const cm = ficha.ki.conocimientoMarcial;
  const magia = usaMagia(personaje);
  const quedan = ficha.pdTotales - pd.total;
  const errores = ficha.avisos.filter((a) => a.gravedad === 'error').length;
  return (
    <Bandeja
      etiqueta="las cuentas del personaje"
      asa={
        <>
          <span className="asa-recursos">
            <span className={quedan < 0 ? 'vida' : undefined}>
              <small>{quedan < 0 ? 'PD de más' : 'PD libres'}</small>
              <span className="cifra">{Math.abs(quedan)}</span>
            </span>
            <span className={pc.gastados > pc.disponibles ? 'vida' : undefined}>
              <small>PC</small>
              <span className="cifra">{pc.gastados}/{pc.disponibles}</span>
            </span>
          </span>
          {ficha.avisos.length > 0 && (
            <span className={errores > 0 ? 'alerta' : 'tenue'}>
              <Icono nombre="aviso" /> {ficha.avisos.length}
            </span>
          )}
        </>
      }
    >
      <section className="cuentas" aria-label="Puntos de Desarrollo">
        <h2>Puntos de Desarrollo</h2>
        <Presupuesto nombre={quedan < 0 ? `Te pasas ${-quedan}` : `Quedan ${quedan}`} gastado={pd.total} tope={ficha.pdTotales} />
        <Presupuesto nombre="Combate" gastado={pd.combate} tope={ficha.limites.combate} />
        {(magia || pd.misticas > 0) && <Presupuesto nombre="Místicas" gastado={pd.misticas} tope={ficha.limites.misticas} />}
        {(usaPsiquica(personaje) || pd.psiquicas > 0) && (
          <Presupuesto nombre="Psíquicas" gastado={pd.psiquicas} tope={ficha.limites.psiquicas} />
        )}
        <Presupuesto nombre="Secundarias" gastado={pd.secundarias} tope={Infinity} />
      </section>
      <section className="cuentas" aria-label="Otros puntos">
        <Presupuesto nombre="Puntos de Creación" gastado={pc.gastados} tope={pc.disponibles} />
        {(usaKi(personaje, ficha) || cm.total - cm.disponible > 0) && (
          <Presupuesto nombre="Conocimiento Marcial" gastado={cm.total - cm.disponible} tope={cm.total} />
        )}
        {ficha.metamagia.gastado > 0 && (
          <Presupuesto nombre="Metamagia" gastado={ficha.metamagia.gastado} tope={ficha.metamagia.gastado + ficha.metamagia.disponible} />
        )}
      </section>
      <section className="avisos-bandeja" aria-label="Lo que no cuadra">
        {ficha.avisos.length === 0 ? (
          <p className="debil"><Icono nombre="bien" /> Todo cuadra.</p>
        ) : (
          <ul>{ficha.avisos.map((a, i) => <li key={i} className={a.gravedad === 'error' ? 'alerta' : undefined}>{a.mensaje}</li>)}</ul>
        )}
      </section>
    </Bandeja>
  );
}
