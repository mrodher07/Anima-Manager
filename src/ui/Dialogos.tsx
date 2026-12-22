import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { alCambiarLoQueFalta, loQueFalta } from '../datos/trozos';
import { Icono } from './Icono';

export interface Pregunta {
  titulo: string;
  /** Qué se pierde, con nombres y cifras: es lo que hace que la pregunta sirva para algo. */
  texto?: ReactNode;
  /** El verbo de lo que va a pasar: «Borrar la ficha», nunca «Aceptar». */
  confirmar: string;
  cancelar?: string;
  peligro?: boolean;
}

interface Recado {
  id: number;
  texto: string;
  tono: 'bien' | 'error';
  accion?: { texto: string; hacer: () => void };
}

interface Dialogos {
  /** Pregunta antes de hacer algo que no se puede deshacer. */
  confirmar: (p: Pregunta) => Promise<boolean>;
  /** Un recado corto abajo, que se va solo. Los errores se quedan hasta cerrarlos. */
  avisar: (texto: string, opciones?: { tono?: 'bien' | 'error'; accion?: Recado['accion'] }) => void;
}

const Contexto = createContext<Dialogos>({
  confirmar: async () => false,
  avisar: () => {},
});

export const useDialogos = () => useContext(Contexto);

/**
 * Las preguntas y los recados de toda la aplicación.
 *
 * Sustituyen a `window.confirm` y `window.alert`, que en el programa de escritorio salen con
 * el aspecto del sistema, en el móvil tapan la página entera y no dejan decir en el botón lo
 * que va a pasar.
 */
export function ProveedorDialogos({ children }: { children: ReactNode }) {
  const [pregunta, setPregunta] = useState<(Pregunta & { responder: (si: boolean) => void }) | null>(null);
  const [recados, setRecados] = useState<Recado[]>([]);
  const serie = useRef(0);

  const confirmar = useCallback(
    (p: Pregunta) =>
      new Promise<boolean>((responder) => {
        setPregunta({ ...p, responder });
      }),
    [],
  );

  const quitar = useCallback((id: number) => setRecados((r) => r.filter((x) => x.id !== id)), []);

  const avisar = useCallback<Dialogos['avisar']>(
    (texto, { tono = 'bien', accion } = {}) => {
      const id = ++serie.current;
      setRecados((r) => [...r.slice(-2), { id, texto, tono, accion }]);
      if (tono === 'bien') setTimeout(() => quitar(id), accion ? 9000 : 4500);
    },
    [quitar],
  );

  const valor = useMemo(() => ({ confirmar, avisar }), [confirmar, avisar]);

  return (
    <Contexto.Provider value={valor}>
      {children}
      {pregunta && (
        <Dialogo
          titulo={pregunta.titulo}
          onCerrar={() => {
            pregunta.responder(false);
            setPregunta(null);
          }}
        >
          {pregunta.texto && <div className="tenue">{pregunta.texto}</div>}
          <div className="acciones">
            <button
              className={`accion ${pregunta.peligro ? 'peligro' : 'primaria'}`}
              onClick={() => {
                pregunta.responder(true);
                setPregunta(null);
              }}
            >
              {pregunta.confirmar}
            </button>
            <button
              className="accion"
              autoFocus
              onClick={() => {
                pregunta.responder(false);
                setPregunta(null);
              }}
            >
              {pregunta.cancelar ?? 'Cancelar'}
            </button>
          </div>
        </Dialogo>
      )}
      <div className="recados" role="status" aria-live="polite">
        <RecadoDeCarga />
        {recados.map((r) => (
          <div key={r.id} className={`recado ${r.tono}`}>
            <Icono nombre={r.tono === 'error' ? 'aviso' : 'bien'} />
            <span>{r.texto}</span>
            {r.accion && (
              <button
                className="accion callada"
                onClick={() => {
                  r.accion!.hacer();
                  quitar(r.id);
                }}
              >
                {r.accion.texto}
              </button>
            )}
            <button className="accion callada solo-icono" aria-label="Cerrar el aviso" onClick={() => quitar(r.id)}>
              <Icono nombre="cerrar" />
            </button>
          </div>
        ))}
      </div>
    </Contexto.Provider>
  );
}

/** Falta una parte de la aplicación. No se cierra a mano: se va cuando llega lo que falta. */
function RecadoDeCarga() {
  const falta = useSyncExternalStore(alCambiarLoQueFalta, loQueFalta);
  if (!falta) return null;
  return (
    <div className="recado error">
      <Icono nombre={falta === 'sin-red' ? 'nube-no' : 'aviso'} />
      <span>
        {falta === 'sin-red'
          ? 'Sin conexión, y hay una parte que no se había cargado todavía. Se abrirá sola en cuanto vuelva.'
          : 'Falta una parte por cargar: seguramente ha salido una versión nueva. Recarga para seguir; tus fichas están guardadas.'}
      </span>
      {falta === 'recargar' && (
        <button className="accion callada" onClick={() => window.location.reload()}>
          Recargar
        </button>
      )}
    </div>
  );
}

/**
 * Una ventana encima de la página. Es el `<dialog>` del navegador: el foco no se escapa, se
 * cierra con Escape y lo de detrás queda inerte sin que haya que programarlo.
 */
export function Dialogo({
  titulo,
  onCerrar,
  ancho = false,
  children,
}: {
  titulo: string;
  onCerrar: () => void;
  ancho?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`dialogo${ancho ? ' ancho' : ''}`}
      aria-label={titulo}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => {
        // El velo es del propio <dialog>: un clic fuera de la hoja cae en él.
        if (e.target === ref.current) onCerrar();
      }}
    >
      <div className="dialogo-hoja">
        <header>
          <h2>{titulo}</h2>
          <button className="accion callada solo-icono" aria-label="Cerrar" onClick={onCerrar}>
            <Icono nombre="cerrar" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
