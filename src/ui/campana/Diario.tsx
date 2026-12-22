import { useState } from 'react';
import type { Campana } from '../../almacen/almacen';
import { useDialogos } from '../Dialogos';
import { nuevoId } from '../estado';
import { Icono } from '../Icono';

type Nota = Campana['notasSesion'][number];

/** El diario: lo que pasó en cada sesión, lo último primero. */
export function Diario({ campana, onGuardar }: { campana: Campana; onGuardar: (c: Campana) => void }) {
  const { confirmar, avisar } = useDialogos();
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [editando, setEditando] = useState<Nota | null>(null);
  const notas = campana.notasSesion ?? [];
  const poner = (notasSesion: Nota[]) => onGuardar({ ...campana, notasSesion });

  const guardar = () => {
    poner([
      {
        id: nuevoId(),
        fecha: new Date().toISOString(),
        titulo: titulo.trim() || `Sesión ${notas.length + 1}`,
        texto: texto.trim(),
      },
      ...notas,
    ]);
    setTitulo('');
    setTexto('');
  };

  const borrar = async (n: Nota) => {
    const si = await confirmar({
      titulo: `¿Borrar «${n.titulo}»?`,
      texto: 'Lo que escribiste de esa sesión no se puede recuperar.',
      confirmar: 'Borrar la sesión',
      peligro: true,
    });
    if (!si) return;
    poner(notas.filter((x) => x.id !== n.id));
    avisar('Sesión borrada.');
  };

  return (
    <>
      <section className="panel">
        <h2>Apuntar una sesión</h2>
        <div className="campo">
          <label htmlFor="nota-titulo">Título</label>
          <input
            id="nota-titulo"
            value={titulo}
            placeholder={`Sesión ${notas.length + 1}`}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="nota-texto">Qué pasó</label>
          <textarea id="nota-texto" rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
        <div className="acciones">
          <button type="button" className="accion primaria" disabled={!texto.trim()} onClick={guardar}>
            Guardar sesión
          </button>
          <span className="menor debil">
            No sale en la pantalla de los jugadores, pero viaja con la campaña a sus aparatos.
          </span>
        </div>
      </section>

      {notas.length > 0 && (
        <section className="panel">
          <h2>Lo que lleváis</h2>
          <div className="diario">
            {notas.map((n) =>
              editando?.id === n.id ? (
                <form
                  key={n.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    poner(notas.map((x) => (x.id === n.id ? { ...editando, titulo: editando.titulo.trim() || n.titulo } : x)));
                    setEditando(null);
                  }}
                >
                  <div className="campo">
                    <label htmlFor="editar-titulo">Título</label>
                    <input id="editar-titulo" value={editando.titulo} onChange={(e) => setEditando({ ...editando, titulo: e.target.value })} />
                  </div>
                  <div className="campo">
                    <label htmlFor="editar-texto">Qué pasó</label>
                    <textarea id="editar-texto" rows={6} value={editando.texto} onChange={(e) => setEditando({ ...editando, texto: e.target.value })} />
                  </div>
                  <div className="acciones">
                    <button type="submit" className="accion primaria">Guardar</button>
                    <button type="button" className="accion" onClick={() => setEditando(null)}>Cancelar</button>
                  </div>
                </form>
              ) : (
                <article key={n.id}>
                  <header>
                    <h3>{n.titulo}</h3>
                    <time dateTime={n.fecha} className="menor debil">
                      {new Date(n.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </time>
                    <button type="button" className="accion callada solo-icono" aria-label={`Editar «${n.titulo}»`} onClick={() => setEditando(n)}>
                      <Icono nombre="editar" />
                    </button>
                    <button type="button" className="accion callada solo-icono" aria-label={`Borrar «${n.titulo}»`} onClick={() => void borrar(n)}>
                      <Icono nombre="borrar" />
                    </button>
                  </header>
                  <p className="prosa">{n.texto}</p>
                </article>
              ),
            )}
          </div>
        </section>
      )}
    </>
  );
}
