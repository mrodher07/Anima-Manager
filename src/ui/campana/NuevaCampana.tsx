import { useState } from 'react';
import type { Campana } from '../../almacen/almacen';
import { CORE_EXXET } from '../../datos/paquetes';
import type { SistemaCombate } from '../../motor/combateAlternativo';
import { CREACION_POR_DEFECTO } from '../../motor/reglamento';
import { ir } from '../ruta';
import { AjustesDeCreacion, Manuales, SistemaDeCombate } from './acuerdos';

/**
 * Crear una campaña. Se pregunta de una vez lo que se decide en una sesión cero, y todo viene
 * con lo que dice el manual: se puede poner el nombre y darle a crear.
 */
export function NuevaCampana({
  onCrear,
  onActivar,
}: {
  onCrear: (c: Omit<Campana, 'id' | 'propietario' | 'actualizadoEn'>) => Promise<Campana>;
  onActivar: (id: string) => void;
}) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [creacion, setCreacion] = useState({ ...CREACION_POR_DEFECTO });
  const [sistemaCombate, setSistemaCombate] = useState<SistemaCombate>('normal');
  const [paquetes, setPaquetes] = useState([CORE_EXXET.id]);

  const crear = async () => {
    const c = await onCrear({
      nombre: nombre.trim() || 'Campaña sin nombre',
      descripcion: descripcion.trim() || undefined,
      paquetes,
      sistemaCombate,
      ajustes: { creacion },
      notasSesion: [],
    });
    onActivar(c.id);
    ir(['campanas'], { reemplazar: true });
  };

  return (
    <form
      className="pagina estrecha"
      onSubmit={(e) => {
        e.preventDefault();
        void crear();
      }}
    >
      <header className="cabecera-pagina">
        <div>
          <h1>Nueva campaña</h1>
          <p>
            Viene puesto lo que dice el manual básico, así que con el nombre basta. Todo se puede
            cambiar después.
          </p>
        </div>
      </header>

      <section className="panel">
        <div className="campo">
          <label htmlFor="nueva-nombre">Nombre</label>
          <input
            id="nueva-nombre"
            autoFocus
            value={nombre}
            placeholder="La Cruzada de Lucrecio"
            onChange={(e) => setNombre(e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="nueva-desc">De qué va</label>
          <textarea
            id="nueva-desc"
            rows={2}
            value={descripcion}
            placeholder="El tono, la región, lo que vuestros personajes tienen en común…"
            onChange={(e) => setDescripcion(e.target.value)}
          />
        </div>
      </section>

      <section className="panel">
        <h2>Con qué se empieza</h2>
        <AjustesDeCreacion valores={creacion} onCambiar={setCreacion} />
      </section>

      <section className="panel">
        <h2>Cómo se pelea</h2>
        <SistemaDeCombate valor={sistemaCombate} onCambiar={setSistemaCombate} />
      </section>

      <section className="panel">
        <h2>Manuales</h2>
        <Manuales activos={paquetes} onCambiar={setPaquetes} />
      </section>

      <div className="acciones pie-formulario">
        <button className="accion primaria" type="submit">Crear campaña</button>
        <button className="accion" type="button" onClick={() => ir(['campanas'])}>Cancelar</button>
      </div>
    </form>
  );
}
