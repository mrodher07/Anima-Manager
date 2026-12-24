import type { Personaje } from '../motor/personaje';
import type { Cuenta } from '../nube/cuenta';
import { Pestanas } from './Pestanas';
import { ir } from './ruta';
import { VistaAspecto } from './VistaAspecto';
import { VistaCopia } from './VistaCopia';
import { VistaCuenta } from './VistaCuenta';

const PESTANAS = [
  { id: 'cuenta', texto: 'Cuenta' },
  { id: 'aspecto', texto: 'Aspecto' },
  { id: 'copia', texto: 'Copia de seguridad' },
] as const;

interface Props {
  pestana?: string;
  cuenta: Cuenta;
  tema: string;
  onTema: (id: string) => void;
  onRecargar: () => void;
  onUnirse: (campanaId: string) => void;
  fichas: Personaje[];
  onGuardarFicha: (p: Personaje) => void;
}

/** Lo que se toca una vez y se olvida: la cuenta, el aspecto y la copia de seguridad. */
export function VistaAjustes({ pestana: pedida, tema, onTema, ...resto }: Props) {
  const pestana = PESTANAS.find((p) => p.id === pedida)?.id ?? 'cuenta';
  return (
    <div className="pagina">
      <header className="cabecera-pagina">
        <h1>Ajustes</h1>
      </header>
      <Pestanas
        etiqueta="Partes de los ajustes"
        pestanas={PESTANAS}
        actual={pestana}
        onElegir={(id) => ir(['ajustes', id === 'cuenta' ? null : id])}
      />
      {pestana === 'cuenta' && <VistaCuenta {...resto} />}
      {pestana === 'aspecto' && <VistaAspecto tema={tema} onTema={onTema} modelos={resto.fichas} />}
      {pestana === 'copia' && <VistaCopia onRecargar={resto.onRecargar} />}
    </div>
  );
}
