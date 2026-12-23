import { useState } from 'react';
import type { ImagenInfo } from '../../almacen/imagenes';
import type { CosaMapa } from '../../datos/tipos';
import {
  COLORES_MARCA,
  COLUMNAS_MAXIMAS,
  COLUMNAS_MINIMAS,
  ELEMENTOS_DE_SIEMPRE,
  columnasValidas,
  fichaParaElMapa,
  type CosaParaPoner,
  type Mapa,
} from '../../motor/mapaBatalla';
import { useDialogos } from '../Dialogos';
import type { ImagenLista } from '../imagenes';
import { CampoNumero, NumeroOpcional } from '../Numero';
import { Segmentos } from '../Segmentos';
import { ObjetoMapa } from './ObjetoMapa';

/** Qué hace el dedo sobre el tablero. Sólo el máster tiene más de uno. */
export type Modo = 'mover' | 'niebla' | 'marcar' | 'cosas';

export interface Tamano {
  ancho: number;
  alto: number;
}

const NOTAS: Record<Modo, string> = {
  mover: 'Arrastra las fichas y las cosas. Toca una cosa para ver lo que es.',
  niebla: 'Arrastra para tapar lo que los jugadores no deben ver, y otra vez para destaparlo.',
  marcar: 'Arrastra para marcar casillas. Lo que signifique cada color lo decidís vosotros.',
  cosas: 'Toca una casilla para poner lo elegido, y encima de algo para quitarlo.',
};

/** Los mandos del máster sobre el mapa: qué hace el dedo, qué pone y de qué fondo parte. */
export function MandosMapa({
  mapa,
  filas,
  modo,
  onModo,
  color,
  onColor,
  cosa,
  onCosa,
  tamano,
  onTamano,
  imagenes,
  dibujos,
  cosasPropias,
  onCambiar,
  onQuitar,
}: {
  mapa: Mapa;
  filas: number;
  modo: Modo;
  onModo: (m: Modo) => void;
  color: string;
  onColor: (id: string) => void;
  cosa: CosaParaPoner;
  onCosa: (c: CosaParaPoner) => void;
  tamano: Tamano;
  onTamano: (t: Tamano) => void;
  /** Las de la galería de esta campaña. */
  imagenes: ImagenInfo[];
  dibujos: Map<string, ImagenLista | null>;
  cosasPropias: CosaMapa[];
  onCambiar: (cambios: Partial<Mapa>) => void;
  onQuitar: () => void;
}) {
  const { confirmar } = useDialogos();
  // Abierto sólo si está por elegir. Se decide una vez: elegir la imagen no debe cerrarlo,
  // que lo siguiente es ajustar las casillas.
  const [sinElegir] = useState(!mapa.imagenId);
  const fondo = imagenes.find((m) => m.id === mapa.imagenId);
  /** Primero las del tipo que se busca; las demás detrás, que un «otro» también sirve. */
  const deTipo = (tipo: ImagenInfo['tipo']) =>
    [...imagenes].sort((a, b) => Number(b.tipo === tipo) - Number(a.tipo === tipo));
  const opcion = (tipo: ImagenInfo['tipo']) => (m: ImagenInfo) => (
    <option key={m.id} value={m.id}>{m.nombre || 'Sin nombre'}{m.tipo !== tipo ? ` (${m.tipo})` : ''}</option>
  );

  return (
    <>
      <details className="fondo-mapa" open={sinElegir}>
        <summary>
          <span>Fondo y casillas</span>
          <span className="resumen">
            {fondo ? fondo.nombre || 'sin nombre' : mapa.imagenId ? 'una imagen de la mesa' : 'sólo cuadrícula'}, {mapa.columnas} × {filas}
          </span>
        </summary>
        <div className="rejilla">
          <div className="campo">
            <label htmlFor="mapa-imagen">Imagen</label>
            <select
              id="mapa-imagen"
              value={mapa.imagenId ?? ''}
              onChange={(e) => onCambiar({ imagenId: e.target.value || null, medidas: undefined })}
            >
              <option value="">Sólo cuadrícula</option>
              {deTipo('mapa').map(opcion('mapa'))}
            </select>
            {imagenes.length === 0 && <small>Los mapas se suben en Galería.</small>}
          </div>
          <CampoNumero
            id="mapa-columnas"
            etiqueta="Casillas de ancho"
            min={COLUMNAS_MINIMAS}
            max={COLUMNAS_MAXIMAS}
            valor={mapa.columnas}
            onCambiar={(n) => onCambiar({ columnas: columnasValidas(n) })}
          />
          <div className="campo">
            <label htmlFor="mapa-metros">Metros por casilla</label>
            <NumeroOpcional
              id="mapa-metros"
              min={0}
              step={0.5}
              placeholder="sin poner"
              valor={mapa.metrosPorCasilla}
              onCambiar={(n) => onCambiar({ metrosPorCasilla: n || undefined })}
            />
            <small>Ánima no usa cuadrícula: lo decidís vosotros. En blanco se cuenta en casillas.</small>
          </div>
        </div>
        <div className="acciones">
          <button
            type="button"
            className="accion callada"
            onClick={async () => {
              const si = await confirmar({
                titulo: '¿Quitar el mapa de este combate?',
                texto: 'Se pierde lo que has tapado, marcado y puesto en el suelo. La imagen se queda en Galería.',
                confirmar: 'Quitar el mapa',
                peligro: true,
              });
              if (si) onQuitar();
            }}
          >
            Quitar el mapa
          </button>
        </div>
      </details>

      <div className="modos-mapa">
        <Segmentos
          etiqueta="Qué hace el dedo sobre el mapa"
          opciones={[
            { valor: 'mover', texto: 'Mover' },
            { valor: 'niebla', texto: 'Tapar' },
            { valor: 'marcar', texto: 'Marcar' },
            { valor: 'cosas', texto: 'Cosas' },
          ]}
          valor={modo}
          onElegir={onModo}
        />
        {modo === 'marcar' && (
          <span className="colores">
            {COLORES_MARCA.map((c) => (
              <button
                key={c.id}
                type="button"
                style={{ background: c.css }}
                aria-label={c.nombre}
                aria-pressed={color === c.id}
                onClick={() => onColor(c.id)}
              />
            ))}
          </span>
        )}
        {modo === 'niebla' && (mapa.niebla ?? []).length > 0 && (
          <button type="button" className="accion callada" onClick={() => onCambiar({ niebla: [] })}>Destapar todo</button>
        )}
        {modo === 'marcar' && Object.keys(mapa.marcas ?? {}).length > 0 && (
          <button type="button" className="accion callada" onClick={() => onCambiar({ marcas: {} })}>Quitar marcas</button>
        )}
        {modo === 'cosas' && (mapa.elementos ?? []).length > 0 && (
          <button type="button" className="accion callada" onClick={() => onCambiar({ elementos: [] })}>Vaciar el suelo</button>
        )}
      </div>
      <p className="menor debil">{NOTAS[modo]}</p>

      {/* Sale sólo en su modo: tenerla siempre delante le quita sitio al mapa. */}
      {modo === 'cosas' && (
        <div className="paleta">
          {/* Las de la mesa primero: quien se ha hecho su barril quiere poner ése. */}
          {cosasPropias.length > 0 && (
            <div className="cacharros" role="group" aria-label="Cosas de tu mesa">
              {cosasPropias.map((c) => {
                const dibujo = c.imagenId ? dibujos.get(c.imagenId) : null;
                return (
                  <button
                    key={c.cosa}
                    type="button"
                    aria-pressed={cosa.plantilla === c.cosa}
                    onClick={() => {
                      onCosa({
                        nombre: c.cosa,
                        icono: c.icono || undefined,
                        imagenId: c.imagenId ?? null,
                        plantilla: c.cosa,
                        ficha: fichaParaElMapa(c),
                      });
                      // El tamaño es parte de lo que es.
                      onTamano({ ancho: Math.max(1, c.ancho || 1), alto: Math.max(1, c.alto || 1) });
                    }}
                  >
                    {dibujo ? <img src={dibujo.url} alt="" draggable={false} /> : <ObjetoMapa icono={c.icono || undefined} />}
                    <small>{c.cosa}</small>
                  </button>
                );
              })}
            </div>
          )}
          <div className="cacharros" role="group" aria-label="Las cosas de siempre">
            {ELEMENTOS_DE_SIEMPRE.map((c) => (
              <button
                key={c.nombre}
                type="button"
                aria-pressed={!cosa.imagenId && !cosa.plantilla && cosa.nombre === c.nombre}
                onClick={() => onCosa({ nombre: c.nombre, icono: c.icono })}
              >
                <ObjetoMapa icono={c.icono} />
                <small>{c.nombre}</small>
              </button>
            ))}
          </div>
          <div className="rejilla corta">
            <div className="campo ancho">
              <label htmlFor="cosa-imagen">O una imagen de la galería</label>
              <select
                id="cosa-imagen"
                value={cosa.plantilla ? '' : cosa.imagenId ?? ''}
                onChange={(e) => {
                  const elegida = imagenes.find((m) => m.id === e.target.value);
                  onCosa(elegida ? { nombre: elegida.nombre || 'Sin nombre', imagenId: elegida.id } : ELEMENTOS_DE_SIEMPRE[0]);
                }}
              >
                <option value="">Ninguna</option>
                {deTipo('objeto').map(opcion('objeto'))}
              </select>
            </div>
            <CampoNumero id="cosa-ancho" etiqueta="Ancho" min={1} max={8} valor={tamano.ancho} onCambiar={(ancho) => onTamano({ ...tamano, ancho })} />
            <CampoNumero id="cosa-alto" etiqueta="Alto" min={1} max={8} valor={tamano.alto} onCambiar={(alto) => onTamano({ ...tamano, alto })} />
          </div>
        </div>
      )}
    </>
  );
}
