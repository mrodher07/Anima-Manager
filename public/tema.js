// Pone el tema guardado antes de que se pinte la página. Lo demás lo hace `src/ui/temas.ts`.
// Va en un archivo suyo porque la CSP del programa de escritorio no deja escribirlo en el HTML.
try {
  var tema = localStorage.getItem('anima-manager:tema');
  if (tema) {
    document.documentElement.dataset.tema = tema;
    // Estos dos traen su propia manera de colocar las pantallas; los demás comparten la primera.
    document.documentElement.dataset.estilo = tema === 'vinetas' || tema === 'vidriera' ? tema : 'campo';
  }
} catch (e) {
  // Sin acceso al almacén se queda el de por defecto.
}
