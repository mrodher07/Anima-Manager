/**
 * Los iconos, dibujados a línea sobre una cuadrícula de 24.
 *
 * Van aquí y no en una librería porque son treinta: así pesan dos kilobytes, siguen el color
 * del texto y se pueden dibujar cosas de este juego, como la cara de un dado de diez.
 */
const TRAZOS = {
  personajes:
    'M12 3C8 3 5.5 6 5.5 10.5c0 5 3 8.8 6.5 10.5 3.5-1.7 6.5-5.5 6.5-10.5C18.5 6 16 3 12 3zM8.5 11.2l2.7 1.2M15.5 11.2l-2.7 1.2M10.2 16.3h3.6',
  campanas: 'M6 21V3M6 4h12.5l-3 4 3 4H6',
  bestiario:
    'M4 3.5c0 4 1.6 6.3 4 7.5M20 3.5c0 4-1.6 6.3-4 7.5M8 11l4-2.2L16 11l-1 6-3 4-3-4zM10.3 13.8l1 .5M13.7 13.8l-1 .5',
  galeria: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 16',
  arcana:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 6.5q.6 5 5.5 5.5-4.9.5-5.5 5.5-.6-5-5.5-5.5 4.9-.5 5.5-5.5z',
  ajustes: 'M4 7h8M16 7h4M14 4.7v4.6M4 17h3M11 17h9M9 14.7v4.6',
  dado: 'M12 2.5l8.5 9L12 21.5 3.5 11.5zM12 2.5L8 13l4 8.5L16 13zM3.5 11.5L8 13h8l4.5-1.5',
  mas: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
  cerrar: 'M6 6l12 12M18 6L6 18',
  abajo: 'M6 9l6 6 6-6',
  arriba: 'M6 15l6-6 6 6',
  derecha: 'M9 6l6 6-6 6',
  izquierda: 'M15 6l-6 6 6 6',
  opciones:
    'M12 4.6a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2zM12 11.4a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2zM12 18.2a.6.6 0 1 0 0 1.2.6.6 0 0 0 0-1.2z',
  buscar: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20',
  ampliar: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  editar: 'M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z',
  borrar: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  exportar: 'M12 15V4M8 8l4-4 4 4M5 14v6h14v-6',
  importar: 'M12 4v11M8 11l4 4 4-4M5 14v6h14v-6',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
  bien: 'M5 12.5l4.5 4.5L19 7',
  aviso: 'M12 4L2.8 20h18.4zM12 10v5M12 17.5v.01',
  nube: 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11.1 3.5 3.5 0 0 0 7 18z',
  'nube-no': 'M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11.1 3.5 3.5 0 0 0 7 18zM4 4l16 16',
  girar: 'M19 12a7 7 0 1 1-2-4.9M19 4v4h-4',
  luna: 'M19 14.5A8 8 0 1 1 10 4.5a6.5 6.5 0 0 0 9 10z',
  sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4',
  engranaje:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10.5 3h3l.5 2.6 1.9 1.1 2.5-.9 1.5 2.6-2 1.7v2.2l2 1.7-1.5 2.6-2.5-.9-1.9 1.1-.5 2.6h-3l-.5-2.6-1.9-1.1-2.5.9-1.5-2.6 2-1.7v-2.2l-2-1.7 1.5-2.6 2.5.9L10 5.6z',
  pluma: 'M4.5 19.5C6 11 11 5 19.5 4.5 19 13 13 18 4.5 19.5zM4.5 19.5l9-9',
  espada: 'M4.5 19.5l3-3M4 15.5l4.5 4.5M7 17L18.5 5.5V4H17L5.5 15.5',
  escudo: 'M12 3l7 2.5v6c0 4.5-3 7.5-7 9.5-4-2-7-5-7-9.5v-6z',
  corazon: 'M12 20s-7.5-4.5-7.5-10.2A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.5 2.4C19.5 15.5 12 20 12 20z',
  reloj: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2',
  mapa: 'M4 6l5.5-2 5 2L20 4v14l-5.5 2-5-2L4 20zM9.5 4v14M14.5 6v14',
  libro: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  ojo: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  gente: 'M9 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3.5 19c0-3.5 2.5-5.5 5.5-5.5s5.5 2 5.5 5.5M15.5 5.5a2.8 2.8 0 0 1 0 5.2M17 13.8c2.2.6 3.5 2.5 3.5 5.2',
  bocadillo: 'M4 5h16v11h-8l-5 4.5V16H4zM8 9h8M8 12h5',
  roseton:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM12 3v6.2M12 14.8V21M3 12h6.2M14.8 12H21M5.6 5.6l4.4 4.4M14 14l4.4 4.4M18.4 5.6L14 10M10 14l-4.4 4.4',
  blanco: 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM12 3v5M12 16v5M3 12h5M16 12h5',
  llama: 'M12 21c-4 0-6.5-2.6-6.5-6 0-4 3.5-5.5 4-10.5 3 1.5 4.5 4 4.5 6.5 1-.5 1.5-1.5 1.5-2.5 2 1.7 3 4 3 6.5 0 3.4-2.5 6-6.5 6z',
} as const;

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre, titulo }: { nombre: NombreIcono; titulo?: string }) {
  return (
    <svg
      className="ico"
      viewBox="0 0 24 24"
      role={titulo ? 'img' : undefined}
      aria-hidden={titulo ? undefined : true}
      aria-label={titulo}
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
