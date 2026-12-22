import type { ReactNode } from 'react';
import { usaCombate, usaMapa, type Campana, type Combate } from '../almacen/almacen';
import { PERSONALIZADOS_VACIOS, type Catalogo } from '../datos/paquetes';
import type { Personaje } from '../motor/personaje';
import type { Reglamento } from '../motor/reglamento';
import type { Cuenta } from '../nube/cuenta';
import { salirDeCampana } from '../nube/mesa';
import { cliente } from '../nube/supabase';
import { AjustesCampana } from './campana/AjustesCampana';
import { Diario } from './campana/Diario';
import { Jugadores } from './campana/Jugadores';
import { ListaCampanas } from './campana/ListaCampanas';
import { NuevaCampana } from './campana/NuevaCampana';
import { ResumenDeMesa } from './campana/acuerdos';
import { useDialogos } from './Dialogos';
import { Icono } from './Icono';
import { Menu } from './Menu';
import { Pestanas } from './Pestanas';
import { ir } from './ruta';
import { VistaCombate } from './VistaCombate';
import { VistaPersonalizado } from './VistaPersonalizado';
import { VistaReglas } from './VistaReglas';

interface Props {
  /** Lo que sigue a `campanas` en la dirección: la pestaña y, si acaso, la ficha que se mira. */
  ruta: string[];
  /** Las mías, las que puedo editar y borrar. */
  campanas: Campana[];
  /** Las de otros másters en las que juego. Sólo lectura. */
  ajenas: Campana[];
  campanaId: string | null;
  cuenta: Cuenta;
  onActivar: (id: string | null) => void;
  onGuardar: (c: Campana) => void;
  onCrear: (c: Omit<Campana, 'id' | 'propietario' | 'actualizadoEn'>) => Promise<Campana>;
  onBorrar: (id: string) => void;
  /** El reglamento vigente y cómo cambiarlo: las reglas caseras son de la campaña. */
  reglamento: Reglamento;
  onCambiarReglamento: (r: Reglamento) => void;
  /**
   * Todas las fichas guardadas en este aparato, **sin filtrar por cuenta**. En Personajes salen
   * sólo las tuyas, pero en un combate entra la mesa: si se filtraran, el máster no podría
   * meter a nadie más que a sí mismo.
   */
  fichasDelDispositivo: Personaje[];
  /** Las que son mías. */
  fichas: Personaje[];
  onGuardarFicha: (p: Personaje) => void;
  catalogo: Catalogo;
  /** El combate en marcha en la campaña activa. */
  combate: Combate | null;
}

type Pestana = 'jugadores' | 'combate' | 'diario' | 'reglas' | 'propio' | 'ajustes';

const PESTANAS: { id: Pestana; texto: string; deMaster?: boolean }[] = [
  { id: 'jugadores', texto: 'Jugadores' },
  { id: 'combate', texto: 'Combate' },
  { id: 'diario', texto: 'Diario', deMaster: true },
  { id: 'reglas', texto: 'Reglas' },
  { id: 'propio', texto: 'Contenido propio', deMaster: true },
  { id: 'ajustes', texto: 'Ajustes' },
];

/**
 * Las campañas. Con una activa se entra directamente en ella, que es a lo que se viene; la
 * lista entera está en `campanas/todas` y crear otra, en `campanas/nueva`.
 */
export function VistaCampanas(props: Props) {
  const { ruta, campanas, ajenas, campanaId, cuenta, onActivar, onGuardar, onCrear, onBorrar } = props;
  const { confirmar, avisar } = useDialogos();
  const activa = [...campanas, ...ajenas].find((c) => c.id === campanaId) ?? null;

  const borrar = async (c: Campana) => {
    const si = await confirmar({
      titulo: `¿Borrar «${c.nombre}»?`,
      texto:
        'Se pierden sus reglas caseras, su contenido propio y el diario, aquí y en la nube, y tus ' +
        'jugadores dejan de verla. Las fichas de los personajes no se borran.',
      confirmar: 'Borrar la campaña',
      peligro: true,
    });
    if (!si) return;
    onBorrar(c.id);
    if (campanaId === c.id) onActivar(null);
    ir(['campanas']);
    avisar(`«${c.nombre}» se ha borrado.`);
  };

  const salir = async (c: Campana) => {
    const supa = cliente();
    const si = supa && cuenta.usuario && await confirmar({
      titulo: `¿Salir de «${c.nombre}»?`,
      texto: 'Tu máster dejará de ver tus fichas. Para volver a entrar hará falta otro código.',
      confirmar: 'Salir de la mesa',
      peligro: true,
    });
    if (!supa || !cuenta.usuario || !si) return;
    await salirDeCampana(supa, c.id, cuenta.usuario.id);
    if (campanaId === c.id) onActivar(null);
    await cuenta.sincronizarAhora();
    ir(['campanas']);
  };

  if (ruta[0] === 'nueva') return <NuevaCampana onCrear={onCrear} onActivar={onActivar} />;
  if (ruta[0] === 'todas' || !activa) {
    return (
      <ListaCampanas
        campanas={campanas}
        ajenas={ajenas}
        campanaId={campanaId}
        onActivar={onActivar}
        onBorrar={(c) => void borrar(c)}
        onSalir={(c) => void salir(c)}
      />
    );
  }

  const mia = campanas.some((c) => c.id === activa.id);
  // Lo que la mesa no usa no se enseña, y lo que sólo es del máster, a los jugadores tampoco.
  const visibles = PESTANAS.filter((p) => (p.id !== 'combate' || usaCombate(activa)) && (mia || !p.deMaster));
  const pestana = visibles.find((p) => p.id === ruta[0])?.id ?? 'jugadores';

  const cabecera = (
    <>
      <header className="cabecera-pagina">
        <div>
          <h1>{activa.nombre}</h1>
          {activa.descripcion && <p>{activa.descripcion}</p>}
          {!mia && <p className="menor debil">La lleva otro máster. Juegas en ella.</p>}
        </div>
        <Menu
          clase="accion callada"
          lado="derecha"
          boton={<>Otras campañas <Icono nombre="abajo" /></>}
          opciones={[
            { texto: 'Ver todas', icono: 'campanas', onElegir: () => ir(['campanas', 'todas']) },
            { texto: 'Nueva campaña', icono: 'mas', onElegir: () => ir(['campanas', 'nueva']) },
            ...(mia ? [] : [null, { texto: 'Salir de esta mesa', icono: 'cerrar' as const, peligro: true, onElegir: () => void salir(activa) }]),
          ]}
        />
      </header>
      <Pestanas
        etiqueta="Partes de la campaña"
        pestanas={visibles}
        actual={pestana}
        onElegir={(id) => ir(['campanas', id === 'jugadores' ? null : id])}
      />
    </>
  );

  if (pestana === 'combate') {
    return (
      <VistaCombate
        key={activa.id}
        campanaId={activa.id}
        cabecera={cabecera}
        soyElMaster={mia}
        conMapa={usaMapa(activa)}
        sistemaCombate={activa.sistemaCombate ?? 'normal'}
        personajes={props.fichasDelDispositivo}
        misFichas={props.fichas}
        onGuardarFicha={props.onGuardarFicha}
        catalogo={props.catalogo}
        reglamento={props.reglamento}
        combate={props.combate}
      />
    );
  }

  const contenido: Record<Exclude<Pestana, 'combate'>, () => ReactNode> = {
    jugadores: () => (
      <Jugadores
        campana={activa}
        soyElMaster={mia}
        cuenta={cuenta}
        catalogo={props.catalogo}
        reglamento={props.reglamento}
        fichas={props.fichas}
        mirandoId={ruta[1]}
      />
    ),
    diario: () => <Diario campana={activa} onGuardar={onGuardar} />,
    reglas: () => <VistaReglas reglamento={props.reglamento} onCambiar={mia ? props.onCambiarReglamento : undefined} />,
    propio: () => (
      <VistaPersonalizado
        campanaId={activa.id}
        personalizados={activa.personalizados ?? PERSONALIZADOS_VACIOS}
        onCambiar={(personalizados) => onGuardar({ ...activa, personalizados })}
      />
    ),
    ajustes: () =>
      mia
        ? <AjustesCampana campana={activa} onGuardar={onGuardar} onBorrar={() => void borrar(activa)} />
        : <ResumenDeMesa campana={activa} />,
  };

  return (
    <div className="pagina" key={activa.id}>
      {cabecera}
      {contenido[pestana]()}
    </div>
  );
}
