import { useEffect, useState } from 'react';
import type { CosaMapa } from '../../datos/tipos';
import { fichaParaElMapa, type ElementoMapa, type FichaDeCosa as Datos } from '../../motor/mapaBatalla';
import { Dato } from '../Dato';
import { Icono } from '../Icono';
import { ObjetoMapa } from './ObjetoMapa';

/**
 * La ficha de una cosa del suelo: lo que es y cómo está.
 *
 * Arriba lo de su tipo —Entereza, Presencia y lo que la mesa le haya puesto, que viene de
 * Contenido propio—; abajo lo de **ésta**: si está rota y lo que el máster le haya apuntado.
 * Nada se calcula: un golpe no la rompe sola, la rompe el máster cuando la mesa lo decide.
 *
 * Si la cosa es secreta, el jugador ve que está ahí y cómo se llama, pero no sus datos: una
 * trampa que enseña su ficha deja de ser una trampa.
 */
export function FichaDeCosa({
  elemento: e,
  plantilla,
  dibujo,
  editable,
  onCambiar,
  onQuitar,
  onCerrar,
}: {
  elemento: ElementoMapa;
  plantilla: CosaMapa | undefined;
  dibujo: string | undefined;
  editable: boolean;
  onCambiar: (c: Partial<Pick<ElementoMapa, 'roto' | 'notas'>>) => void;
  onQuitar: () => void;
  onCerrar: () => void;
}) {
  // El máster lee la plantilla viva y entera —también la de las secretas—; el jugador, la
  // copia que viaja en el combate, que de una secreta no trae nada.
  const ficha: Datos | undefined = editable && plantilla
    ? fichaParaElMapa({ ...plantilla, oculta: 'No' })
    : e.ficha;
  const secreta = plantilla ? plantilla.oculta === 'Sí' : Boolean(e.ficha?.secreta);
  const veDatos = editable || !secreta;
  const [notas, setNotas] = useState(e.notas ?? '');
  // Si llega una nota nueva desde otra pantalla, se enseña la nueva.
  useEffect(() => { setNotas(e.notas ?? ''); }, [e.id, e.notas]);
  const caracteristicas = ficha?.caracteristicas ?? [];

  return (
    <section className="cosa-ficha" aria-label={`Ficha de ${e.nombre}`}>
      <header>
        {dibujo ? <img src={dibujo} alt="" /> : <ObjetoMapa icono={e.icono} />}
        <div>
          <h3>{e.nombre}{e.roto && <span className="alerta"> (rota)</span>}</h3>
          <p className="menor tenue">
            {Math.max(1, e.ancho ?? 1)} × {Math.max(1, e.alto ?? 1)} casillas
            {editable && secreta && '. Sus datos no los ven los jugadores'}
          </p>
        </div>
        <button type="button" className="accion callada solo-icono" onClick={onCerrar} aria-label="Cerrar la ficha">
          <Icono nombre="cerrar" />
        </button>
      </header>

      {!veDatos ? (
        <p className="tenue">Sus características las lleva el máster.</p>
      ) : !ficha ? (
        <p className="tenue">
          {!editable
            ? 'No tiene ficha.'
            : e.plantilla
              ? `«${e.plantilla}» ya no está en el contenido propio de la mesa.`
              : 'Es de las de siempre y no tiene ficha. Para darle características, créala en Contenido propio, en Cosas del mapa.'}
        </p>
      ) : (
        <>
          {(Boolean(ficha.entereza) || Boolean(ficha.presencia) || caracteristicas.length > 0) && (
            <div className="fila-datos">
              {Boolean(ficha.entereza) && <Dato nombre="Entereza" valor={ficha.entereza} />}
              {Boolean(ficha.presencia) && <Dato nombre="Presencia" valor={ficha.presencia} />}
              {caracteristicas.map((c, i) => <Dato key={i} nombre={c.nombre} valor={c.valor} />)}
            </div>
          )}
          {ficha.descripcion && <p className="prosa">{ficha.descripcion}</p>}
        </>
      )}

      {editable ? (
        <>
          <label className="opcion">
            <input type="checkbox" checked={Boolean(e.roto)} onChange={(ev) => onCambiar({ roto: ev.target.checked })} />
            <span>Está rota</span>
          </label>
          <div className="campo">
            <label htmlFor={`notas-${e.id}`}>
              Notas de ésta{!secreta && ' (las ven los jugadores)'}
            </label>
            <textarea
              id={`notas-${e.id}`}
              rows={2}
              value={notas}
              placeholder="Ya está vacía, la abrió Zhaira…"
              onChange={(ev) => setNotas(ev.target.value)}
              onBlur={() => { if (notas !== (e.notas ?? '')) onCambiar({ notas }); }}
            />
          </div>
          <p className="acciones">
            <button type="button" className="accion peligro" onClick={onQuitar}>Quitar del mapa</button>
          </p>
        </>
      ) : (
        veDatos && e.notas && <p className="prosa">{e.notas}</p>
      )}
    </section>
  );
}
