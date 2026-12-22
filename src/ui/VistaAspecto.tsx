import { Icono } from './Icono';
import { TEMAS } from './temas';

/**
 * Elegir el tema viéndolo. Cada muestra es un trozo de hoja pintado con su propio tema, así que
 * nunca se queda atrás respecto al de verdad.
 */
export function VistaAspecto({ tema, onTema }: { tema: string; onTema: (id: string) => void }) {
  return (
    <section className="panel">
      <h2>Tema</h2>
      <div className="temas" role="radiogroup" aria-label="Tema">
        {TEMAS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={t.id === tema}
            className="muestra-tema"
            onClick={() => onTema(t.id)}
          >
            <span className="muestra" data-tema={t.id} aria-hidden="true">
              <span className="titulo">Meirmeister</span>
              <span className="cifras">
                <span><b className="cifra">295</b>Ataque</span>
                <span><b className="cifra">260</b>Parada</span>
              </span>
              <span className="energias"><i /><i /><i /><i /><i /></span>
            </span>
            <span className="cual">
              <Icono nombre={t.icono} />
              <span><strong>{t.nombre}</strong><small>{t.descripcion}</small></span>
              {t.id === tema && <Icono nombre="bien" />}
            </span>
          </button>
        ))}
      </div>
      <p className="menor debil">Se recuerda en este aparato y, si has entrado con tu cuenta, en los demás.</p>
    </section>
  );
}
