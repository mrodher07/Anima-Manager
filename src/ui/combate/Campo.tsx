import { useState } from 'react';
import { Cara } from '../escena/Retrato';
import { Icono } from '../Icono';
import { Cuaderno, Medidores, Situacion, loPuesto } from '../Mando';
import { Duelo } from './Duelo';
import { rotulosDe, type PropsEscenario } from './escenario';
import { Arma, BonoPuesto, Contra, Desenlace, Golpes, MasOpciones, Orden, PorDonde, resumenDe } from './piezas';

/**
 * El combate en «Campo de batalla»: el mapa llena la pantalla y todo lo que se toca va en una
 * placa abajo, siempre en el mismo sitio.
 */
export function Campo({
  yo, personajeId, mesa, combate, turno, asalto, lectura, lejos, pestanas, mapa, onIniciativa, masAbajo,
}: PropsEscenario) {
  const [registro, setRegistro] = useState(false);
  /** En el móvil, por dónde llega y los modificadores están plegados hasta que hacen falta. */
  const [ajustes, setAjustes] = useState(false);
  const { titulo, detalle, lugar } = rotulosDe({ combate, turno });
  const ataco = asalto.modo === 'atacar';

  return (
    <section className={`escenario${turno?.esMiTurno ? ' mi-turno' : ''}`} aria-label={combate?.nombre ?? 'Combate'}>
      <div className="suelo">
        {mapa ?? (
          <Duelo
            yo={yo}
            rival={asalto.rival}
            lejos={lejos}
            golpe={lectura?.quita && { id: lectura.quita.id, texto: `−${lectura.quita.cuantos}` }}
          />
        )}
      </div>

      <header className="cielo">
        <div className="de-quien" role="status">
          <h1 className={titulo.length > 14 ? 'largo' : undefined}>{titulo}</h1>
          <p>{detalle && <strong>{detalle}. </strong>}{lugar}</p>
        </div>
        {combate && (
          <Orden combate={combate} personajeId={personajeId} rivalId={asalto.rival.id} onElegir={asalto.elegirRival} />
        )}
        {pestanas}
      </header>

      <div className="esquina">
        {masAbajo.map((x) => (
          <button
            key={x.id}
            type="button"
            className="accion"
            onClick={() => document.getElementById(x.id)?.scrollIntoView({ behavior: 'smooth' })}
          >
            {x.texto} <Icono nombre="abajo" />
          </button>
        ))}
      </div>

      <Cuaderno mesa={mesa} abierto={registro} onCerrar={() => setRegistro(false)} />

      <section className={`mando mando-pelea${ajustes ? ' con-ajustes' : ''}`} aria-label="Tus mandos">
        <div className="celda yo">
          <Cara id={yo.retratoId} nombre={yo.nombre} proporcion={0.58} />
          <div>
            <strong className="nombre">{yo.nombre}</strong>
            <Medidores mesa={mesa} />
          </div>
        </div>

        {lectura ? <Desenlace asalto={asalto} lectura={lectura} /> : (
          <>
            <div className="celda rival">
              <Contra asalto={asalto} rotulo={ataco ? 'Contra' : 'Te ataca'} lejos={lejos} />
              <p className="pista">{mapa ? 'Toca a otro en el mapa para cambiar.' : 'Tócalo para elegir a otro.'}</p>
            </div>
            <div className="celda arma">
              <Arma asalto={asalto} />
              <BonoPuesto asalto={asalto} />
            </div>
            <button
              type="button"
              className="accion resumen-ajustes"
              aria-expanded={ajustes}
              onClick={() => setAjustes(!ajustes)}
            >
              <span>{resumenDe(asalto, loPuesto(mesa))}</span> <Icono nombre={ajustes ? 'arriba' : 'abajo'} />
            </button>
            <div className="celda lugar">
              <PorDonde asalto={asalto} />
              <Situacion mesa={mesa} />
            </div>
          </>
        )}

        <div className="celda de-golpes">
          <Golpes
            asalto={asalto}
            lectura={lectura}
            turno={turno}
            onIniciativa={onIniciativa}
            mas={<MasOpciones asalto={asalto} boton={<Icono nombre="ajustes" />} claseDelBoton="accion solo-icono" />}
          />
        </div>
      </section>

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
    </section>
  );
}
