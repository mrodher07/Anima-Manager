import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Tirada } from '../almacen/almacen';
import { useDialogos } from './Dialogos';
import { Icono } from './Icono';
import type { Resultado } from './mesaPersonaje';
import { cuando, partirTirada } from './texto';

/**
 * La bandeja: a la derecha en el ordenador, un cajón que sube desde abajo en el móvil.
 *
 * La llevan la mesa del máster y el editor de la ficha: lo que hay que tener a la vista por
 * larga que sea la página. Quien juega tiene sus mandos en `Mando.tsx`.
 */
export function Bandeja({
  asa,
  etiqueta,
  novedad,
  children,
}: {
  /** Lo que se lee en el móvil con el cajón cerrado. */
  asa: ReactNode;
  etiqueta: string;
  /** Cuando cambia, el dado se asoma un momento aunque el cajón esté cerrado. */
  novedad?: number;
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  const [asoma, setAsoma] = useState(false);
  const primera = useRef(novedad);

  useEffect(() => {
    if (novedad === undefined || novedad === primera.current) return;
    setAsoma(true);
    const reloj = setTimeout(() => setAsoma(false), 6000);
    return () => clearTimeout(reloj);
  }, [novedad]);

  return (
    <aside
      className={`bandeja${abierta ? ' abierta' : asoma ? ' asoma' : ''}`}
      aria-label={etiqueta}
      onClick={(e) => {
        // El velo es del propio cajón: tocar fuera lo cierra.
        if (e.target === e.currentTarget) setAbierta(false);
      }}
      onKeyDown={(e) => e.key === 'Escape' && setAbierta(false)}
    >
      <button
        type="button"
        className="bandeja-asa"
        aria-expanded={abierta}
        aria-label={abierta ? `Cerrar ${etiqueta}` : `Abrir ${etiqueta}`}
        onClick={() => {
          setAbierta((a) => !a);
          setAsoma(false);
        }}
      >
        {asa}
        <Icono nombre={abierta ? 'abajo' : 'arriba'} />
      </button>
      {children}
    </aside>
  );
}

/** Lo último que ha salido, en grande. */
export function DadoGrande({ ultimo, vacio }: { ultimo: Resultado | null; vacio: ReactNode }) {
  return (
    <div className={`dado-bandeja${ultimo?.tono ? ` ${ultimo.tono}` : ''}`} role="status">
      <span className="cara-dado"><Icono nombre="dado" /></span>
      {ultimo ? (
        // La clave hace que cada tirada entre de nuevo, aunque salga lo mismo dos veces.
        <div key={ultimo.serie} className="caida">
          <span className="que">{ultimo.que}</span>
          <strong className="total cifra">{ultimo.total}</strong>
          <p className="cuenta">{ultimo.cuenta}</p>
          {ultimo.remate && <p className="llega">{ultimo.remate}</p>}
        </div>
      ) : (
        <p className="que vacia">{vacio}</p>
      )}
    </div>
  );
}

/** El registro de la partida: lo que ha tirado cada uno, lo último primero. */
export function Registro({
  tiradas,
  propias = tiradas.length,
  onVaciar,
}: {
  tiradas: Tirada[];
  /** Cuántas se pueden borrar desde aquí. Las de los demás de la mesa son suyas. */
  propias?: number;
  onVaciar: () => Promise<unknown>;
}) {
  const { confirmar, avisar } = useDialogos();
  return (
    <section className="registro" aria-label="Registro de la partida">
      <header>
        <h2>Registro</h2>
        {propias > 0 && (
          <button
            type="button"
            className="accion callada"
            onClick={async () => {
              const si = await confirmar({
                titulo: '¿Vaciar el registro?',
                texto:
                  `Se borra lo que se ha apuntado desde este aparato en esta campaña (${propias === 1 ? 'una tirada' : `${propias} tiradas`}) y no se puede recuperar.` +
                  (propias < tiradas.length ? ' Lo que han tirado los demás se queda: es suyo.' : ''),
                confirmar: 'Vaciar el registro',
                peligro: true,
              });
              if (!si) return;
              await onVaciar();
              avisar('Registro vaciado.');
            }}
          >
            Vaciar
          </button>
        )}
      </header>
      {tiradas.length === 0 ? (
        <p className="debil">Aquí queda apuntado lo que tire cada uno.</p>
      ) : (
        <ol>
          {tiradas.map((t) => {
            const { que, total } = partirTirada(t.texto);
            return (
              <li key={t.id} className={t.critico ? 'critico' : undefined}>
                <span className="texto">{que}</span>
                {total !== null && <span className="cifra">{total}</span>}
                <span className="detalle">{t.detalle}</span>
                <span className="quien">{t.autor}, {cuando(t.actualizadoEn)}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
