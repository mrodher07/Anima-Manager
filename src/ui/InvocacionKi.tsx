import { useState } from 'react';
import type { Catalogo } from '../datos/paquetes';
import type { FichaCalculada, Personaje } from '../motor/personaje';
import type { Reglamento } from '../motor/reglamento';
import { describirTirada, tirarD100 } from '../motor/dados';
import {
  consecuenciaFracaso,
  controlDeInvocacion,
  costeEnKi,
  mantenimiento,
  nivelDeInvocador,
  type Ejecucion,
} from '../motor/sellos';
import { Dato } from './Dato';
import { useColeccion } from './estado';
import type { MesaPersonaje } from './mesaPersonaje';
import { CampoNumero } from './Numero';

/**
 * Invocación por Ki (Dominus Exxet, cap. 8): se eligen la criatura y los Sellos de refuerzo y
 * se tira el Control. La dificultad sube 10 por cada nivel en que la criatura te supere.
 */
export function InvocacionKi({
  personaje,
  ficha,
  catalogo,
  reglamento,
  mesa,
}: {
  personaje: Personaje;
  ficha: FichaCalculada;
  catalogo: Catalogo;
  reglamento: Reglamento;
  mesa: MesaPersonaje;
}) {
  const criaturas = useColeccion(catalogo, 'sellosCriatura');
  const [elegida, setElegida] = useState('');
  const [nivel, setNivel] = useState(1);
  const [menores, setMenores] = useState(0);
  const [mayores, setMayores] = useState(0);
  const [esPacto, setEsPacto] = useState(false);
  const criatura = criaturas.find((c) => c.criatura === elegida);

  const refuerzo: Ejecucion = [
    { sello: 'Aire', grado: 'Menor', cantidad: menores },
    { sello: 'Aire', grado: 'Mayor', cantidad: mayores },
  ];
  const nivelInvocador = nivelDeInvocador(ficha.nivel, personaje.ventajas);
  const control = controlDeInvocacion({
    nivelInvocador,
    nivelCriatura: nivel,
    refuerzo,
    esPacto,
  });
  const kiSellos = costeEnKi(refuerzo, esPacto);

  const invocar = () => {
    // Las de nivel igual o inferior vienen solas, salvo pifia: también hay que tirar.
    const t = tirarD100({ suerte: mesa.suerte, reglamento });
    const margen = control.automatica && !t.pifia ? 0 : t.total - control.objetivo;
    const exito = margen >= 0 && !t.pifia;
    const cuenta =
      `${describirTirada(t)}${control.automatica ? ', y bastaba con no pifiar' : ` contra ${control.objetivo}`}` +
      (kiSellos > 0 ? ` · ${kiSellos} de Ki en refuerzos` : '');
    const remate = exito
      ? `Acude. Mantenerla cuesta ${mantenimiento(nivel)} de Ki por asalto`
      : `Falla por ${Math.abs(margen)}. ${consecuenciaFracaso(margen).efecto}`;
    const que = `Control de Invocación${criatura ? `, ${criatura.criatura}` : ''}`;
    mesa.mostrar({ que, total: String(t.total), cuenta, remate, tono: exito ? undefined : 'mal' });
    mesa.anotar(`${que}: ${t.total}`, `${cuenta} · ${remate}`, { critico: !exito });
  };

  return (
    <section className="panel">
      <h2>Invocación por Ki</h2>
      <p className="tenue">
        Domina {(personaje.ki.sellos ?? []).join(', ')}.
        {nivelInvocador > ficha.nivel && ` Con Sellos magistrales cuenta como de nivel ${nivelInvocador}.`}
      </p>
      <div className="rejilla">
        <div className="campo">
          <label htmlFor="criatura-catalogo">Criatura</label>
          <select
            id="criatura-catalogo"
            value={elegida}
            onChange={(e) => {
              setElegida(e.target.value);
              const c = criaturas.find((x) => x.criatura === e.target.value);
              if (c) setNivel(c.nivel);
            }}
          >
            <option value="">Otra, con el nivel a mano</option>
            {criaturas.map((c) => (
              <option key={c.criatura} value={c.criatura}>{c.criatura}, nivel {c.nivel}</option>
            ))}
          </select>
        </div>
        <CampoNumero id="nivel-criatura" etiqueta="Nivel de la criatura" min={0} valor={nivel} onCambiar={setNivel} />
        <CampoNumero id="ref-menor" etiqueta="Sellos Menores de refuerzo" nota="+5 cada uno" min={0} valor={menores} onCambiar={setMenores} />
        <CampoNumero id="ref-mayor" etiqueta="Sellos Mayores de refuerzo" nota="+25 cada uno" min={0} valor={mayores} onCambiar={setMayores} />
      </div>
      {criatura && (
        <p className={criatura.invocable ? 'tenue' : 'aviso'}>
          {criatura.invocable
            ? `Pide ${criatura.sellos}. Gnosis ${criatura.gnosis}.`
            : `${criatura.criatura} no responde a los Sellos: es «${criatura.sellos}».`}
        </p>
      )}
      <label className="opcion">
        <input type="checkbox" checked={esPacto} onChange={(e) => setEsPacto(e.target.checked)} />
        <span>
          Es el Pacto de Sangre, la primera vez que la invoca
          <small>Sube 30 la dificultad y dobla el Ki de los Sellos.</small>
        </span>
      </label>
      <div className="fila-datos">
        <Dato nombre="Tiene que sacar" valor={control.automatica ? 'viene sola' : control.objetivo} />
        {control.bonoRefuerzo > 0 && <Dato nombre="Refuerzo" valor={`+${control.bonoRefuerzo}`} />}
        {kiSellos > 0 && <Dato nombre="Ki de los Sellos" valor={kiSellos} />}
      </div>
      <p className="acciones">
        <button className="accion primaria" onClick={invocar}>Tirar el Control de Invocación</button>
      </p>
    </section>
  );
}
