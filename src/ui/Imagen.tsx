import { useEffect, useRef } from 'react';
import { Icono } from './Icono';
import { useImagen } from './imagenes';

/** Una imagen de las guardadas, por su identificador. Si es de otro de la mesa, de la nube. */
export function Imagen({
  id,
  alt,
  className,
  onClick,
}: {
  id: string | null | undefined;
  alt: string;
  className?: string;
  onClick?: () => void;
}) {
  const imagen = useImagen(id);
  if (!id) return null;
  if (imagen === undefined) return <span className={`imagen-cargando ${className ?? ''}`} />;
  if (imagen === null) {
    return (
      <span className={`imagen-fallo ${className ?? ''}`} title="La imagen ya no está guardada">
        <Icono nombre="galeria" />
      </span>
    );
  }
  return (
    <img
      src={imagen.url}
      width={imagen.anchura || undefined}
      height={imagen.altura || undefined}
      alt={alt}
      className={className}
      onClick={onClick}
    />
  );
}

/** Visor a pantalla completa, para mirar un mapa con detalle. */
export function VisorImagen({ id, alt, onCerrar }: { id: string; alt: string; onCerrar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="visor"
      aria-label={alt}
      onClick={onCerrar}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
    >
      <button className="accion solo-icono visor-cerrar" onClick={onCerrar} aria-label="Cerrar">
        <Icono nombre="cerrar" />
      </button>
      <Imagen id={id} alt={alt} className="visor-imagen" />
      <p>{alt}</p>
    </dialog>
  );
}
