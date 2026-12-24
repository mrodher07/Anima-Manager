import { useState } from 'react';
import { Estrella } from '../escena/Estrella';
import { Cara } from '../escena/Retrato';
import { Icono } from '../Icono';
import { Cuaderno, Medidores, Situacion, loPuesto } from '../Mando';
import { ESTRECHO, useAltos, useMedia } from '../medir';
import { rotulosDe, type PropsEscenario } from './escenario';
import type { Lectura } from './lectura';
import {
  Arma, BonoPuesto, Contra, Desenlace, Despues, MasAbajo, MasOpciones, Orden, OtraAccion, PorDonde, resumenDe, Tajo,
} from './piezas';

/** Lo que ha pasado, a gritos. Escrito para leerlo va con el resto, así que esto no se repite. */
function Estallido({ lectura }: { lectura: Lectura }) {
  return (
    <div className={`estallido ${lectura.tono}`} aria-hidden="true">
      <Estrella />
      <strong className={lectura.titulo.length > 13 ? 'largo' : undefined}>{lectura.titulo}</strong>
    </div>
  );
}

/**
 * El combate en «Viñetas»: una página de cómic. Arriba la tira de turnos, en medio los dos que se
 * pelean cortados en diagonal con el botón gritado entre ellos, y debajo el mapa.
 */
export function Vinetas({
  yo, personajeId, mesa, combate, turno, asalto, lectura, lejos, pestanas, mapa, onIniciativa, masAbajo,
}: PropsEscenario) {
  const [registro, setRegistro] = useState(false);
  /** En el móvil, por dónde llega y los modificadores están plegados hasta que hacen falta. */
  const [ajustes, setAjustes] = useState(false);
  const estrecho = useMedia(ESTRECHO);
  const caja = useAltos<HTMLElement>({ '--alto-mando': '.mando' }, estrecho);
  const ataco = asalto.modo === 'atacar';
  const rotulos = rotulosDe({ combate, turno });

  const orden = combate && (
    <Orden combate={combate} personajeId={personajeId} rivalId={asalto.rival.id} onElegir={asalto.elegirRival} />
  );
  const titulo = (
    <div className="de-quien" role="status">
      <h1 className={rotulos.titulo.length > 14 ? 'largo' : undefined}>{rotulos.titulo}</h1>
      {rotulos.detalle && <p>{rotulos.detalle}</p>}
    </div>
  );
  const grito = lectura
    ? <Estallido lectura={lectura} />
    : <Tajo asalto={asalto} turno={turno} onIniciativa={onIniciativa} fondo={<Estrella />} />;
  const porDonde = (
    <div className="por-donde">
      <span className="rotulo">{ataco ? 'Le llega por' : 'Te llega por'}</span>
      <PorDonde asalto={asalto} />
    </div>
  );
  const desenlace = lectura && (
    <Desenlace asalto={asalto} lectura={lectura}>
      <Despues asalto={asalto} lectura={lectura} />
    </Desenlace>
  );
  const mas = <MasOpciones asalto={asalto} boton={<Icono nombre="ajustes" />} claseDelBoton="accion solo-icono" />;
  const abrirRegistro = (
    <button
      type="button"
      className="accion solo-icono abrir-cuaderno"
      aria-label="Registro"
      title="Registro"
      aria-expanded={registro}
      onClick={() => setRegistro(!registro)}
    >
      <Icono nombre="libro" />
    </button>
  );
  const cuaderno = <Cuaderno mesa={mesa} abierto={registro} onCerrar={() => setRegistro(false)} />;

  const clase = [
    'plancha',
    mapa ? '' : 'sin-mapa',
    lectura ? 'con-desenlace' : '',
  ].filter(Boolean).join(' ');

  const mio = (
    <div className="corte mio">
      <Cara id={yo.retratoId} nombre={yo.nombre} donde={estrecho ? [0.42, 0.37] : undefined} grande />
      {!estrecho && (
        <div className="lo-mio">
          {titulo}
          {desenlace ?? (
            <div className="con-lo-que">
              <Arma asalto={asalto} />
              <BonoPuesto asalto={asalto} />
            </div>
          )}
        </div>
      )}
    </div>
  );
  const suyo = (
    <div className="corte suyo">
      <Contra
        asalto={asalto}
        rotulo={ataco ? 'Contra' : 'Te ataca'}
        lejos={lejos}
        donde={estrecho ? [0.58, 0.35] : [0.56, 0.47]}
        grande
      />
      {!estrecho && !lectura && porDonde}
    </div>
  );

  if (estrecho) {
    return (
      <section ref={caja} className={clase} data-modo={asalto.modo} aria-label={combate?.nombre ?? 'Combate'}>
        <div className="fila-tira">{pestanas}</div>
        {orden}
        <div className="cruce">
          {mio}
          {suyo}
          {titulo}
          {lectura && <div className="globo">{grito}</div>}
          {!mapa && abrirRegistro}
        </div>
        {mapa && <div className="vineta-mapa">{mapa}{abrirRegistro}</div>}

        <section className={`mando mando-pelea${ajustes ? ' con-ajustes' : ''}`} aria-label="Tus mandos">
          <Medidores mesa={mesa} />
          {desenlace ?? (
            <>
              <div className="con-lo-que">
                <Arma asalto={asalto} partes={['nombre', 'cifras']} />
                <BonoPuesto asalto={asalto} />
                {grito}
              </div>
              <Arma asalto={asalto} partes={['forma']} />
              {ajustes && (
                <div className="lugar">
                  <PorDonde asalto={asalto} />
                  <Situacion mesa={mesa} />
                </div>
              )}
              <div className="otras">
                <button
                  type="button"
                  className="accion resumen-ajustes"
                  aria-expanded={ajustes}
                  onClick={() => setAjustes(!ajustes)}
                >
                  <span>{resumenDe(asalto, loPuesto(mesa))}</span> <Icono nombre={ajustes ? 'abajo' : 'arriba'} />
                </button>
                <OtraAccion asalto={asalto} turno={turno} />
                {mas}
              </div>
            </>
          )}
          {masAbajo.length > 0 && <div className="esquina"><MasAbajo sitios={masAbajo} /></div>}
        </section>
        {cuaderno}
      </section>
    );
  }

  return (
    <section ref={caja} className={clase} data-modo={asalto.modo} aria-label={combate?.nombre ?? 'Combate'}>
      <div className="fila-tira">
        <div className="cartela">
          {pestanas}
          <p>{rotulos.asalto && <strong>{rotulos.asalto}. </strong>}{rotulos.nombre}</p>
        </div>
        {orden}
      </div>

      <div className="cruce">
        {mio}
        {suyo}
        <div className="globo">{grito}</div>
      </div>

      {mapa && <div className="vineta-mapa">{mapa}</div>}

      <aside className="lateral">
        <section className="mando mando-pelea" aria-label="Tus mandos">
          <Medidores mesa={mesa} />
          <Situacion mesa={mesa} />
          <div className="otras">
            <OtraAccion asalto={asalto} turno={turno} />
            {mas}
          </div>
          <MasAbajo sitios={masAbajo} />
        </section>
        {cuaderno}
      </aside>
    </section>
  );
}
