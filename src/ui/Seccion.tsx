import { useState, type ReactNode } from 'react';

/**
 * «1 elegido», «3 elegidos», «ninguno». El plural se hace bien porque estos resúmenes se
 * leen constantemente mientras se crea un personaje, y un «1 elegidos» canta.
 */
export function cuenta(n: number, singular: string, plural: string, vacio = 'ninguno'): string {
  if (n === 0) return vacio;
  return `${n} ${n === 1 ? singular : plural}`;
}

/**
 * La explicación de una sección, plegada.
 *
 * Los textos de este editor hacen falta —Anima tiene reglas que no se adivinan—, pero se leen
 * **una vez**. Puestos delante de los controles, a partir de la segunda visita son diez líneas
 * que hay que saltarse. Aquí ocupan una línea hasta que alguien pregunta.
 */
export function Ayuda({ children }: { children: ReactNode }) {
  return (
    <details className="ayuda">
      <summary>Cómo funciona</summary>
      <div>{children}</div>
    </details>
  );
}

/**
 * Una sección que se puede plegar, con un resumen que se lee sin abrirla.
 *
 * La regla para decidir qué se abre: **está abierto lo que el personaje usa**. Un mago ve
 * sus conjuros desplegados; alguien que no lanza magia ve una línea que dice «ninguno» y sigue
 * bajando. Nada se esconde —todo está a un toque— pero deja de estorbar.
 */
export function Seccion({
  titulo,
  resumen,
  abierta = true,
  ayuda,
  children,
}: {
  titulo: ReactNode;
  /** Lo que se lee sin abrir: «3 conjuros», «sin armadura». */
  resumen?: ReactNode;
  /** Cómo empieza. Después manda quien la abre y la cierra. */
  abierta?: boolean;
  /** La explicación larga. Va plegada, detrás de «Cómo funciona». */
  ayuda?: ReactNode;
  children: ReactNode;
}) {
  // Se decide una vez. Con `open={abierta}` a secas, quitar la última desventaja cerraba la
  // sección de golpe mientras se estaba eligiendo otra.
  const [inicial] = useState(abierta);
  return (
    <details className="panel plegable" open={inicial}>
      <summary>
        <h2>{titulo}</h2>
        {resumen !== undefined && <span className="resumen">{resumen}</span>}
      </summary>
      {ayuda && <Ayuda>{ayuda}</Ayuda>}
      {children}
    </details>
  );
}
