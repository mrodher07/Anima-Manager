import type { Campana } from '../../almacen/almacen';
import { Icono } from '../Icono';
import { Menu } from '../Menu';
import { ir } from '../ruta';
import { describirCampana } from './acuerdos';

/** Todas las campañas: las mías y aquellas en las que juego. */
export function ListaCampanas({
  campanas,
  ajenas,
  campanaId,
  onActivar,
  onBorrar,
  onSalir,
}: {
  campanas: Campana[];
  ajenas: Campana[];
  campanaId: string | null;
  onActivar: (id: string | null) => void;
  onBorrar: (c: Campana) => void;
  onSalir: (c: Campana) => void;
}) {
  const vacia = campanas.length + ajenas.length === 0;
  const unirse = () => ir(['ajustes', 'cuenta']);

  const fila = (c: Campana, mia: boolean) => (
    <li key={c.id}>
      <button
        type="button"
        className="fila"
        onClick={() => {
          onActivar(c.id);
          ir(['campanas']);
        }}
      >
        <strong>
          {c.nombre}
          {c.id === campanaId && <span className="marca-actual">la de ahora</span>}
        </strong>
        {c.descripcion && <span className="tenue">{c.descripcion}</span>}
        <span className="menor debil">{describirCampana(c)}</span>
      </button>
      <Menu
        etiqueta={`Más de ${c.nombre}`}
        clase="accion callada solo-icono"
        lado="derecha"
        boton={<Icono nombre="opciones" />}
        opciones={[
          ...(c.id === campanaId
            ? [{ texto: 'Dejar de jugar en ella ahora', descripcion: 'Se queda aquí, sin ser la activa', onElegir: () => onActivar(null) }]
            : []),
          mia
            ? { texto: 'Borrar la campaña', icono: 'borrar' as const, peligro: true, onElegir: () => onBorrar(c) }
            : { texto: 'Salir de esta mesa', icono: 'cerrar' as const, peligro: true, onElegir: () => onSalir(c) },
        ]}
      />
    </li>
  );

  return (
    <div className="pagina">
      <header className="cabecera-pagina">
        <div>
          <h1>Campañas</h1>
          <p>
            Cada una guarda lo que decide su mesa: los manuales, con qué se empieza, las reglas
            caseras y quién juega.
          </p>
        </div>
        {!vacia && (
          <div className="acciones">
            <button type="button" className="accion primaria" onClick={() => ir(['campanas', 'nueva'])}>
              <Icono nombre="mas" /> Nueva campaña
            </button>
            <button type="button" className="accion" onClick={unirse}>Tengo un código</button>
          </div>
        )}
      </header>

      {vacia ? (
        <div className="vacio">
          <h2>Todavía no hay ninguna</h2>
          <p>
            Crea la tuya si diriges, o únete a la de tu máster con el código que te pase. Para llevar
            una ficha suelta no hace falta campaña.
          </p>
          <div className="acciones">
            <button type="button" className="accion primaria" onClick={() => ir(['campanas', 'nueva'])}>Nueva campaña</button>
            <button type="button" className="accion" onClick={unirse}>Tengo un código</button>
          </div>
        </div>
      ) : (
        <>
          {campanas.length > 0 && (
            <section className="panel">
              <h2>{ajenas.length > 0 ? 'Las que diriges' : 'Las tuyas'}</h2>
              <ul className="filas">{campanas.map((c) => fila(c, true))}</ul>
            </section>
          )}
          {ajenas.length > 0 && (
            <section className="panel">
              <h2>En las que juegas</h2>
              <ul className="filas">{ajenas.map((c) => fila(c, false))}</ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
