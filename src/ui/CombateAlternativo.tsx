import { useState } from 'react';
import type { Enemigo } from '../almacen/almacen';
import { TIPOS_DANO, type TipoDano } from '../motor/combate';
import {
  NEUTRALIZAN_LA_DURACION,
  bonoPorCantidad,
  componentesRestantes,
  construirMasa,
  duracionAsalto,
  duracionLegible,
  efectoSobreMasa,
  multiplicadorDano,
  topeRecomendado,
} from '../motor/combateAlternativo';
import { Avisos } from './arcana/comun';
import { Dato } from './Dato';
import { CampoNumero } from './Numero';
import { Seccion } from './Seccion';
import { conSigno } from './texto';

/*
 * Los dos sistemas de combate opcionales de *Los que Caminaron con Nosotros* (cap. 4). El
 * dramático se elige por campaña y sólo cambia cuánto dura cada asalto; el de masas está
 * siempre a mano, porque sirve para una escena concreta y no es una forma de jugar.
 */

/** Cuánto dura el asalto en el que se está, y cuánto lleváis peleando. */
export function CombateDramatico({
  asalto: delCombate,
  habilidadMedia,
}: {
  /** El asalto por el que va el combate de la mesa. Sin combate, se cuentan aquí. */
  asalto?: number;
  /** Lo que saben pelear los que están, para el tope que recomienda el manual. */
  habilidadMedia?: number;
}) {
  const [aMano, setAMano] = useState(1);
  const asalto = delCombate || aMano;
  const duracion = duracionAsalto(asalto);
  const tope = habilidadMedia ? topeRecomendado(habilidadMedia) : null;
  let total = 0;
  for (let i = 1; i <= asalto; i++) total += duracionAsalto(i);

  return (
    <section className="panel">
      <h2>Combate Dramático</h2>
      <div className="fila-datos">
        <Dato nombre="Asalto" valor={asalto} />
        <Dato
          nombre="Dura"
          valor={duracionLegible(duracion)}
          nota={asalto === 1 ? 'la toma de contacto' : asalto >= 5 ? 'y ya no sube más' : 'el doble que el anterior'}
        />
        <Dato nombre="Lleváis" valor={duracionLegible(total)} />
      </div>
      {!delCombate && (
        <div className="acciones">
          <button type="button" className="accion primaria" onClick={() => setAMano((n) => n + 1)}>Siguiente asalto</button>
          <button type="button" className="accion" disabled={asalto === 1} onClick={() => setAMano((n) => n - 1)}>Atrás</button>
          <button type="button" className="accion callada" disabled={asalto === 1} onClick={() => setAMano(1)}>Volver a empezar</button>
        </div>
      )}
      {tope && duracion > tope.segundos && <p className="aviso">{tope.aviso}</p>}
      <p className="menor debil">
        Lo demás se juega igual que siempre. {NEUTRALIZAN_LA_DURACION}
      </p>
    </section>
  );
}

type Medias = { puntosVida: number; ataque: number; defensa: number; dano: number; TA: number; iniciativa: number };

/** Un ejército convertido en un solo contrincante. */
export function CombateDeMasas({
  enemigos = [],
  onGuardar,
}: {
  /** El bestiario, para no copiar a mano los números de uno de ellos. */
  enemigos?: Enemigo[];
  /** Llevarse la masa al bestiario, y de ahí a un combate. */
  onGuardar?: (datos: Partial<Enemigo>) => void;
}) {
  const [baseId, setBaseId] = useState('');
  const [cantidad, setCantidad] = useState(20);
  const [medias, setMedias] = useState<Medias>({ puntosVida: 140, ataque: 100, defensa: 90, dano: 50, TA: 2, iniciativa: 50 });
  const [acumulacion, setAcumulacion] = useState(false);
  const [sobrenatural, setSobrenatural] = useState(false);
  const [adversarios, setAdversarios] = useState(1);
  const [queda, setQueda] = useState<number | null>(null);
  const [alcanzados, setAlcanzados] = useState(5);
  const [danoArea, setDanoArea] = useState(60);
  const [margen, setMargen] = useState(0);

  const base = enemigos.find((e) => e.id === baseId);
  const masa = construirMasa({ cantidad, ...medias, acumulacion, sobrenatural }, adversarios);
  const pv = queda ?? masa.puntosVida;
  const enPie = componentesRestantes(masa, pv);
  const multiplicador = multiplicadorDano(alcanzados, masa.cantidad);
  const efecto = efectoSobreMasa(margen);
  const poner = (cambio: Partial<Medias>) => setMedias((m) => ({ ...m, ...cambio }));

  const elegirBase = (id: string) => {
    setBaseId(id);
    setQueda(null);
    const e = enemigos.find((x) => x.id === id);
    if (e) poner({ puntosVida: e.puntosVida, ataque: e.ataque, defensa: e.defensa, dano: e.dano, iniciativa: e.turno });
  };

  return (
    <Seccion
      titulo="Combate de masas"
      resumen="un ejército en un solo contrincante"
      abierta={false}
      ayuda={
        <p>
          Se ponen los números de uno de ellos y cuántos son. La masa pelea como un único enemigo con
          acumulación de daño: no tira defensa, es inmune a los críticos y se debilita según caen.
        </p>
      }
    >
      <div className="rejilla corta">
        {enemigos.length > 0 && (
          <div className="campo ancho">
            <label htmlFor="masa-base">Cómo es uno de ellos</label>
            <select id="masa-base" value={baseId} onChange={(e) => elegirBase(e.target.value)}>
              <option value="">Lo pongo a mano</option>
              {enemigos.map((e) => <option key={e.id} value={e.id}>{e.nombre || 'Sin nombre'}</option>)}
            </select>
          </div>
        )}
        <CampoNumero id="masa-cantidad" etiqueta="Cuántos son" min={0} valor={cantidad} onCambiar={(n) => { setCantidad(n); setQueda(null); }} />
        <CampoNumero id="masa-adversarios" etiqueta="Contra cuántos" min={1} valor={adversarios} onCambiar={setAdversarios} />
        <CampoNumero id="masa-pv" etiqueta="Vida de cada uno" min={0} valor={medias.puntosVida} onCambiar={(puntosVida) => { poner({ puntosVida }); setQueda(null); }} />
        <CampoNumero id="masa-ataque" etiqueta="Ataque medio" valor={medias.ataque} onCambiar={(ataque) => poner({ ataque })} />
        <CampoNumero id="masa-defensa" etiqueta="Defensa media" valor={medias.defensa} onCambiar={(defensa) => poner({ defensa })} />
        <CampoNumero id="masa-dano" etiqueta="Daño medio" valor={medias.dano} onCambiar={(dano) => poner({ dano })} />
        <CampoNumero
          id="masa-ta"
          etiqueta="TA media"
          min={0}
          valor={medias.TA}
          onCambiar={(TA) => poner({ TA })}
          nota={base && `Uno tiene ${TIPOS_DANO.map((t) => `${t} ${base.TA[t] ?? 0}`).join(', ')}`}
        />
        <CampoNumero id="masa-ini" etiqueta="Iniciativa media" valor={medias.iniciativa} onCambiar={(iniciativa) => poner({ iniciativa })} />
      </div>
      <label className="opcion">
        <input type="checkbox" checked={acumulacion} onChange={() => { setAcumulacion((v) => !v); setQueda(null); }} />
        <span>Cada uno ya acumula daño<small>El aguante se calcula de otra manera.</small></span>
      </label>
      <label className="opcion">
        <input type="checkbox" checked={sobrenatural} onChange={() => setSobrenatural((v) => !v)} />
        <span>Atacan con conjuros o poderes<small>Doblan el daño, en vez de sumarle la mitad.</small></span>
      </label>

      <h3>La masa</h3>
      <div className="fila-datos grande">
        <Dato nombre="Aguante" valor={masa.puntosVida} nota={`${masa.porComponente} por cabeza`} />
        <Dato nombre="Ataque" valor={masa.ataque} nota={`${conSigno(masa.bonoAtaque)} por ser tantos`} />
        <Dato nombre="Defensa Final" valor={masa.defensa} nota="no tira" />
        <Dato nombre="Daño" valor={masa.dano} nota={sobrenatural ? 'doblado' : 'la mitad más'} />
        <Dato nombre="TA" valor={masa.TA} />
        <Dato nombre="Iniciativa" valor={masa.iniciativa} />
      </div>
      <Avisos avisos={masa.avisos} />
      {onGuardar && (
        <p>
          <button
            type="button"
            className="accion"
            onClick={() => onGuardar({
              nombre: `${masa.cantidad} × ${base?.nombre || 'enemigos'}`,
              tipo: 'Masa',
              puntosVida: masa.puntosVida,
              turno: masa.iniciativa,
              ataque: masa.ataque,
              defensa: masa.defensa,
              tipoDefensa: base?.tipoDefensa ?? 'Parada',
              dano: masa.dano,
              tipoDano: base?.tipoDano ?? 'FIL',
              TA: Object.fromEntries(TIPOS_DANO.map((t) => [t, masa.TA])) as Record<TipoDano, number>,
              imagenId: undefined,
              notas: [`${masa.porComponente} de aguante por cabeza.`, ...masa.avisos].join('\n'),
            })}
          >
            Llevarla al bestiario
          </button>
        </p>
      )}

      <h3>Cuántos siguen en pie</h3>
      <div className="fila-datos">
        <div className="medio">
          <CampoNumero id="masa-pvactual" etiqueta="Aguante que le queda" min={0} valor={pv} onCambiar={setQueda} />
        </div>
        <Dato nombre="En pie" valor={<>{enPie}<span className="de-tope"> / {masa.cantidad}</span></>} />
        <Dato nombre="Bono al ataque" valor={conSigno(bonoPorCantidad(Math.floor(enPie / Math.max(adversarios, 1))))} nota="baja según caen" />
      </div>

      <h3>Un ataque en área contra ella</h3>
      <div className="fila-datos">
        <CampoNumero id="masa-alcanzados" etiqueta="A cuántos alcanza" min={1} valor={alcanzados} onCambiar={setAlcanzados} />
        <CampoNumero id="masa-danoarea" etiqueta="Daño del ataque" min={0} valor={danoArea} onCambiar={setDanoArea} />
        <Dato nombre="Daño final" valor={danoArea * multiplicador} nota={`multiplicado por ${multiplicador}`} />
      </div>
      <p className="menor debil">
        Contra gente de tamaño humano, un arma Pequeña alcanza a dos o tres, una Media a tres o cuatro y
        una Grande a unos cinco. Un conjuro, entre 5 y 10 por cada 10 metros de radio.
      </p>

      <h3>Un efecto que se resiste</h3>
      <div className="medio">
        <CampoNumero
          id="masa-margen"
          etiqueta="Por cuánto supera la Resistencia media"
          valor={margen}
          onCambiar={setMargen}
          nota="En negativo, si la falla"
        />
      </div>
      <p><strong>{efecto.resultado}.</strong> Penalizadores: {efecto.negativos} {efecto.otrosEfectos}</p>
    </Seccion>
  );
}
