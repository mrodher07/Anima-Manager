import { Component, type ErrorInfo, type ReactNode } from 'react';
import { exportarTodo } from '../almacen/almacen';
import { guardarArchivo } from '../escritorio/escritorio';

interface Props {
  /** Al cambiar, se vuelve a intentar: un fallo en una pantalla no arrastra a las demás. */
  clave: string;
  children: ReactNode;
}

/**
 * Lo que se ve si una pantalla revienta.
 *
 * Sin esto, un error al pintar deja la página en blanco, y en mitad de una partida eso
 * parece que se ha perdido todo. No se ha perdido nada: las fichas están guardadas, y aquí
 * se dice y se ofrece llevárselas.
 */
export class LimiteError extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  componentDidUpdate(antes: Props) {
    if (antes.clave !== this.props.clave && this.state.error) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="pagina vacio" role="alert">
        <h1>Esta pantalla ha fallado</h1>
        <p>
          Tus fichas están guardadas: el fallo es de lo que se ve, no de los datos. Prueba a
          recargar o a entrar en otra sección.
        </p>
        <p className="menor debil">
          <code>{error.message}</code>
        </p>
        <div className="acciones">
          <button className="accion primaria" onClick={() => window.location.reload()}>
            Recargar
          </button>
          <button
            className="accion"
            onClick={async () => {
              const todo = new Blob([JSON.stringify(await exportarTodo())], { type: 'application/json' });
              await guardarArchivo('anima-manager.json', todo);
            }}
          >
            Guardar una copia de todo
          </button>
        </div>
      </div>
    );
  }
}
