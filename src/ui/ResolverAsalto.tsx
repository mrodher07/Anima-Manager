import type { ReactNode } from 'react';
import { SITUACIONES, TIPOS_DANO, type TipoDano } from '../motor/combate';
import type { Reglamento } from '../motor/reglamento';
import { A_MANO, cuentaDe, useAsalto, type AsaltoEntero, type Contendiente } from './combate/asalto';
import { OpcionesDe, ORDINALES } from './combate/Elegir';
import { Dato } from './Dato';
import { Icono } from './Icono';
import { nombreDano } from './nombres';
import { CampoNumero, NumeroOpcional } from './Numero';
import { Segmentos } from './Segmentos';
import { conSigno, numero } from './texto';

function Elegir({
  id,
  etiqueta,
  quienes,
  valor,
  onElegir,
}: {
  id: string;
  etiqueta: string;
  quienes: Contendiente[];
  valor: string;
  onElegir: (id: string) => void;
}) {
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <select id={id} value={valor} onChange={(e) => onElegir(e.target.value)}>
        <OpcionesDe quienes={quienes} otro="Otro, con los números a mano" />
      </select>
    </div>
  );
}

/**
 * Quien ha tirado su dado de verdad canta el total y aquí no se tira por él. Es lo normal en
 * una mesa: el máster dice «te ataco con 165» y al jugador sólo le toca defenderse.
 */
export function TotalCantado({
  id,
  etiqueta = 'Total, si ya ha tirado',
  valor,
  onCambiar,
}: {
  id: string;
  etiqueta?: string;
  valor: number | undefined;
  onCambiar: (n: number | undefined) => void;
}) {
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <NumeroOpcional id={id} valor={valor} onCambiar={onCambiar} placeholder="lo tira la app" />
    </div>
  );
}

function Desenlace({
  hecho,
  onDeshacer,
  onContraatacar,
}: {
  hecho: AsaltoEntero;
  onDeshacer: () => void;
  onContraatacar: () => void;
}) {
  const { r, atacante, defensor, dano, tipo, habilidades, antes, puesto } = hecho;
  return (
    <div className={`desenlace${r.critico ? ' critico' : ''}`} role="status">
      <div className="duelo">
        <div>
          <span className="rotulo">{atacante.nombre} ataca</span>
          <span className="cifra">{numero(r.totalAtaque)}</span>
          <small>{cuentaDe(habilidades[0], r.totalAtaque, r.tiradaAtaque)}</small>
        </div>
        <span className="contra" aria-hidden="true">contra</span>
        <div>
          <span className="rotulo">{defensor.nombre} se defiende</span>
          <span className="cifra">{numero(r.totalDefensa)}</span>
          <small>{cuentaDe(habilidades[1], r.totalDefensa, r.tiradaDefensa)}</small>
        </div>
      </div>

      {r.danoInfligido > 0 ? (
        <>
          <p className="veredicto">
            <strong className="cifra vida">{r.danoInfligido}</strong> PV menos para {defensor.nombre}
          </p>
          <p className="tenue">
            Gana por {r.resultado}, la armadura absorbe {r.absorcion} y queda un margen de {r.margen}: el{' '}
            {r.porcentajeDano} % de {dano} ({nombreDano(tipo).toLowerCase()}).
          </p>
          {r.detalleCritico && (
            <p className="alerta">
              <strong>Crítico de nivel {r.detalleCritico.nivel}.</strong>{' '}
              {r.detalleCritico.totalRF !== undefined && `Su Resistencia Física llega a ${r.detalleCritico.totalRF}. `}
              {r.detalleCritico.efecto}
            </p>
          )}
          <p className="acciones">
            {puesto ? (
              <>
                <span className="tenue">
                  Le quedan {Math.max(0, antes - r.danoInfligido)} de {defensor.pvMax}.
                </span>
                <button type="button" className="accion callada" onClick={onDeshacer}>Deshacer</button>
              </>
            ) : (
              <span className="tenue">Los PV los apunta quien lleve a {defensor.nombre}.</span>
            )}
          </p>
        </>
      ) : (
        <>
          <p className="veredicto">
            {r.impacta ? 'La armadura lo para' : r.contraataque ? `${defensor.nombre} se defiende` : 'Empate'}
          </p>
          <p className="tenue">{r.descripcion}</p>
          {r.contraataque && (
            <p className="acciones">
              <button type="button" className="accion" onClick={onContraatacar}>
                <Icono nombre="girar" /> Contraatacar
                {r.bonoContraataque > 0 && ` con +${r.bonoContraataque}`}
              </button>
            </p>
          )}
        </>
      )}
    </div>
  );
}

/**
 * Resolver un ataque en la mesa del máster: los dos lados, uno al lado del otro. El combate de
 * un personaje usa la misma cuenta (`combate/asalto.ts`) con otra pantalla.
 */
export function ResolverAsalto({
  quienes,
  reglamento,
  onAnotar,
  leToca,
  aviso,
}: {
  quienes: Contendiente[];
  reglamento: Reglamento;
  onAnotar: (titulo: string, detalle: string, critico: boolean) => void;
  /** El que actúa ahora mismo en el combate: sale puesto como atacante. */
  leToca?: string;
  aviso?: ReactNode;
}) {
  const a = useAsalto({ quienes, reglamento, onAnotar, leToca });
  const { atacante, defensor, ataque, defensa, tipo, mano, cantado, sueltos } = a;
  const suMano = mano[A_MANO];
  const otros = a.lista.filter((q) => q.id !== A_MANO);

  return (
    <div className="resolver">
      {aviso}

      <div className="lados">
        <section aria-label="Quien ataca">
          <h3>Quien ataca</h3>
          <Elegir id="atacante" etiqueta="Quién" quienes={otros} valor={atacante.id} onElegir={(id) => a.elegir('atacante', id)} />
          {atacante.id === A_MANO ? (
            <div className="rejilla corta">
              <CampoNumero id="mano-ataque" etiqueta="Ataque" valor={suMano.ataque ?? 0} onCambiar={(n) => a.cambiarMano(A_MANO, { ataque: n })} />
              <CampoNumero id="mano-dano" etiqueta="Daño" min={0} valor={suMano.dano ?? 0} onCambiar={(n) => a.cambiarMano(A_MANO, { dano: n })} />
              <div className="campo">
                <label htmlFor="mano-tipo">Tipo de daño</label>
                <select id="mano-tipo" value={suMano.tipo} onChange={(e) => a.cambiarMano(A_MANO, { tipo: e.target.value })}>
                  {TIPOS_DANO.map((t) => <option key={t} value={t}>{nombreDano(t)}</option>)}
                </select>
              </div>
            </div>
          ) : !ataque ? (
            <p className="tenue">
              No lleva ningún arma que pueda usar. Se le pone en Editar, en Equipo.
            </p>
          ) : (
            <>
              {atacante.ataques.length > 1 && (
                <div className="campo">
                  <label htmlFor="arma">Arma</label>
                  <select id="arma" value={a.arma} onChange={(e) => a.setArma(Number(e.target.value))}>
                    {atacante.ataques.map((x, i) => <option key={i} value={i}>{x.nombre}</option>)}
                  </select>
                </div>
              )}
              <div className="fila-datos">
                <Dato nombre={atacante.ataques.length > 1 ? 'Ataque' : ataque.nombre} valor={numero(ataque.habilidad)} />
                <Dato nombre="Daño" valor={numero(ataque.dano)} nota={ataque.tipos.length === 1 ? nombreDano(tipo).toLowerCase() : undefined} />
              </div>
              {ataque.tipos.length > 1 && (
                <Segmentos
                  etiqueta="Tipo de daño"
                  opciones={ataque.tipos.map((t) => ({ valor: t, texto: nombreDano(t) }))}
                  valor={tipo}
                  onElegir={a.setTipo}
                />
              )}
            </>
          )}
          {ataque && (
            <div className="rejilla corta">
              <TotalCantado id="total-ataque" valor={cantado.ataque} onCambiar={(n) => a.setCantado((c) => ({ ...c, ataque: n }))} />
              <CampoNumero id="mod-ataque" etiqueta="Modificador" valor={sueltos.ataque} onCambiar={(n) => a.setSueltos((s) => ({ ...s, ataque: n }))} />
            </div>
          )}
          {a.contraataque > 0 && (
            <p className="aviso bien">
              Contraataca con {conSigno(a.contraataque)}.{' '}
              <button type="button" className="enlace" onClick={() => a.setContraataque(0)}>Quitarlo</button>
            </p>
          )}
        </section>

        <section aria-label="Quien se defiende">
          <h3>Quien se defiende</h3>
          <Elegir id="defensor" etiqueta="Quién" quienes={otros.filter((q) => q.id !== atacante.id)} valor={defensor.id} onElegir={(id) => a.elegir('defensor', id)} />
          {defensor.id === A_MANO ? (
            <div className="rejilla corta">
              <CampoNumero id="def" etiqueta="Defensa" valor={suMano.defensa ?? 0} onCambiar={(n) => a.cambiarMano(A_MANO, { defensa: n })} />
              <CampoNumero id="ta" etiqueta="TA" min={0} valor={suMano.TA ?? 0} onCambiar={(n) => a.cambiarMano(A_MANO, { TA: n })} />
              <CampoNumero id="pve" etiqueta="PV" min={0} valor={suMano.pv ?? 0} onCambiar={(n) => a.cambiarMano(A_MANO, { pv: n })} />
            </div>
          ) : (
            <>
              {defensor.defensas.length > 1 && (
                <div className="campo">
                  <label htmlFor="guardia">Cómo</label>
                  <select id="guardia" value={a.guardia} onChange={(e) => a.setGuardia(Number(e.target.value))}>
                    {defensor.defensas.map((d, i) => (
                      <option key={i} value={i}>{d.nombre}, {numero(d.habilidad)}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="fila-datos">
                <Dato nombre={defensor.defensas.length > 1 ? 'Defensa' : defensa.nombre} valor={numero(defensa.habilidad)} />
                <Dato nombre={`TA ${nombreDano(tipo).toLowerCase()}`} valor={defensor.TA[tipo as TipoDano] ?? 0} />
                <Dato nombre="PV" valor={<>{defensor.pv}<span className="de-tope"> / {defensor.pvMax}</span></>} />
              </div>
              {defensor.ponerPV && defensor.pv < defensor.pvMax && (
                <p>
                  <button type="button" className="enlace" onClick={() => defensor.ponerPV!(defensor.pvMax)}>
                    Curar del todo a {defensor.nombre}
                  </button>
                </p>
              )}
            </>
          )}
          <Segmentos
            etiqueta="Por dónde le llega"
            opciones={SITUACIONES.map((s) => ({
              valor: s.clave,
              texto: s.nombre,
              titulo: s.defensa
                ? `${numero(s.defensa)} a su defensa${s.ataque ? `, y ${numero(s.ataque)} si ataca estando así` : ''}`
                : 'Sin penalizador',
            }))}
            valor={a.situacion}
            onElegir={a.setSituacion}
          />
          <div className="rejilla corta">
            <div className="campo">
              <label htmlFor="vez">Defensa de este asalto</label>
              <select id="vez" value={a.vez} onChange={(e) => a.setVez(Number(e.target.value))}>
                {ORDINALES.map((o, i) => {
                  const p = a.penalizacion(i + 1);
                  return <option key={o} value={i + 1}>{o}{p !== 0 ? `, ${numero(p)}` : ''}</option>;
                })}
              </select>
            </div>
            <TotalCantado id="total-defensa" valor={cantado.defensa} onCambiar={(n) => a.setCantado((c) => ({ ...c, defensa: n }))} />
            <CampoNumero id="mod-defensa" etiqueta="Modificador" valor={sueltos.defensa} onCambiar={(n) => a.setSueltos((s) => ({ ...s, defensa: n }))} />
          </div>
        </section>
      </div>

      <p className="acciones">
        <button type="button" className="accion primaria" disabled={!a.puede} onClick={a.resolver}>
          <Icono nombre="espada" /> Resolver el ataque
        </button>
      </p>

      {a.hecho?.clase === 'entero' && (
        <Desenlace hecho={a.hecho} onDeshacer={a.deshacer} onContraatacar={a.contraatacar} />
      )}
    </div>
  );
}
