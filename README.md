# Anima Manager

Aplicación para llevar el control de partidas del juego de rol
**Anima: Beyond Fantasy**: creación de personajes, fichas y gestión de campañas.

Funciona igual en ordenador y en móvil, y la ficha y el combate se ven como prefieras, siempre
con vuestros retratos y vuestros mapas: **Campo de batalla** (con cuatro temas: oscuro, que es
el de por defecto, claro, steampunk y medieval), **Viñetas** o **Vidriera**.

## Instalación

Sólo hace falta **Node.js 20 o superior** ([nodejs.org](https://nodejs.org), la versión LTS
sirve). No hay base de datos, ni servidor, ni cuenta que crear: todo vive en el navegador.
(Si quieres cuentas y sincronizar entre dispositivos, eso se añade aparte y es opcional:
[Cuentas y nube](#cuentas-y-nube-opcional).)

```bash
git clone https://github.com/mrodher07/Anima-Manager.git
cd Anima-Manager
npm install
npm run dev
```

`npm run dev` imprime una dirección (`http://localhost:5173`). Ábrela en el navegador y ya
está.

### Para usarla también desde el móvil

En la misma red (tu wifi de casa), arranca con `--host` para que el servidor acepte
conexiones desde otros equipos:

```bash
npm run dev -- --host
```

Ahora imprime **dos** direcciones; la de `Network:` (algo como `http://192.168.1.40:5173`)
es la que se abre desde el móvil o desde el portátil de otro jugador.

### Para dejarla montada de forma estable

Compilar deja una web estática en `dist/`, que ya no necesita Node para funcionar:

```bash
npm run build
npm run preview -- --host    # para probarla
```

El contenido de `dist/` se puede servir con cualquier cosa —`python3 -m http.server`, nginx,
Netlify, GitHub Pages— o copiarse a un disco y abrirse desde ahí.

### Dónde se guardan tus datos

En el **IndexedDB del navegador**, en el dispositivo donde la abres. Eso significa:

- Funciona **sin internet** una vez cargada.
- Nadie más ve tus campañas: no salen del equipo.
- Pero **no se sincronizan solas** entre el PC y el móvil, y si borras los datos del
  navegador se van.

Por eso existe **Ajustes → Copia de seguridad**: guárdala de vez en cuando y no dependerás de
este equipo. Para mover una ficha suelta a otro sitio, expórtala e impórtala desde
**Personajes**, en JSON o en Excel.

Si además quieres **cuentas y sincronización** entre dispositivos, mira
[Cuentas y nube](#cuentas-y-nube-opcional). Es opcional: sin configurarla, todo lo de arriba
sigue igual.

### Otros comandos

```bash
npm test         # las pruebas del motor de reglas, la hoja de la comunidad, los temas y la sincronización
npm run build    # compilar (incluye la comprobación de tipos)
```

Y para probarla entera, con un navegador de verdad (hace falta Playwright, que no es
dependencia del proyecto: `npm i --no-save playwright`):

| | Qué hace |
|---|---|
| `tools/probar-web.mjs` | Una mesa de principio a fin: crear la campaña y la ficha, tirar, pelear, cambiar una regla, exportar, importar, restaurar y quedarse sin conexión. Con `--movil`, en un teléfono |
| `tools/probar-mesa.mjs` | Una máster en su ordenador y un jugador en su móvil, cada uno con su cuenta, jugando a la vez. Mira que lo que hace uno le llegue al otro y que **nadie vea ni toque lo que no es suyo** |
| `tools/nube-de-pega.mjs` | La nube de esa prueba: un Postgres vacío y local con `supabase/esquema.sql` tal cual, así que las políticas que se prueban son las de verdad. La base de datos de tu mesa no se toca |
| `tools/fotos.mjs` | Fotografía todas las pantallas con una partida de ejemplo, en el tema y el ancho que se le pida. Con `--revisar` busca además botones sin nombre, campos sin etiqueta, cifras que no caben en su casilla y botones demasiado pequeños para un dedo |

A las tres se les puede decir con qué aspecto: `--tema=vinetas`, `--tema=vidriera`…

## Programa de escritorio

La misma aplicación, en su propia ventana, para Windows, macOS y Linux. Está hecho con
[Tauri](https://tauri.app): el programa abre la web compilada (`dist/`) con el navegador
que ya trae el sistema, así que es el mismo código, las mismas pruebas y un instalador de
pocos megas (el `.AppImage` de Linux pesa unos 80 MB porque lleva WebKit dentro; el `.deb`,
3 MB). La web de Vercel sigue igual.

**Descargarlo**: en la pestaña *Releases* del repositorio, cuando se genere una versión (ver
abajo). Los instaladores no van firmados, así que la primera vez Windows avisa («Más
información» → «Ejecutar de todas formas») y macOS pide abrirlo con clic derecho → Abrir.

**Lo que cambia respecto a la web**:

- Al exportar una ficha a Excel, una copia o un JSON, pregunta **dónde guardarlo** con el
  diálogo del sistema, en vez de dejarlo en Descargas.
- Hace solo una **copia de seguridad al día** (la rehace cada hora mientras está abierto) en
  la carpeta de datos del programa, y guarda las de las dos últimas semanas. En *Ajustes →
  Copia de seguridad* se ve dónde están y hay un botón para abrir la carpeta.
- Las copias van a `io.github.mrodher07.animamanager/copias` dentro de la carpeta de datos
  del usuario: `%APPDATA%` en Windows, `~/Library/Application Support` en macOS y
  `~/.local/share` en Linux.
- Los datos son **del programa**, aparte de los del navegador: borrar el historial no los
  toca, pero tampoco aparecen solas en el programa las fichas que ya tengas en la web. Para
  pasarlas, descarga una copia de seguridad en la web y restáurala en el programa (o entra
  con tu cuenta en los dos).
- Con cuenta, se sincroniza con la mesa exactamente igual que la web.

**Compilarlo tú**: hace falta además [Rust](https://rustup.rs) y, en Linux, las librerías de
WebKit (`sudo apt install libwebkit2gtk-4.1-dev librsvg2-dev libxdo-dev`; en Windows y
macOS no hace falta nada más).

```bash
npm run escritorio               # abre la ventana, recargando al cambiar el código
npm run escritorio:compilar      # genera el instalador en src-tauri/target/release/bundle/
npm run escritorio:probar        # (Linux) lo maneja de verdad en una pantalla virtual
```

Para que el programa compilado pueda entrar con cuenta, define `VITE_SUPABASE_URL` y
`VITE_SUPABASE_ANON_KEY` en `.env.local` antes de compilar, igual que para la web, y
`VITE_URL_WEB` con la dirección de la web: es adonde lleva el correo de cambiar la
contraseña, porque la ventana del programa no se puede abrir desde un enlace.

**Generar los instaladores de las tres plataformas**: lo hace GitHub
(`.github/workflows/escritorio.yml`). Sube la versión en `package.json`, y luego:

```bash
git tag v0.2.0 && git push --tags
```

En unos veinte minutos aparece un **borrador** de Release con los instaladores de Windows,
macOS (Apple Silicon e Intel) y Linux; nadie lo ve hasta que lo publicas. También se puede
lanzar a mano desde la pestaña *Actions* → *Escritorio* → *Run workflow*. Para que vengan
con la cuenta activada, pon esas tres mismas variables en *Settings → Secrets and
variables → Actions → Variables*.

Por seguridad, la página dentro de la ventana no tiene acceso a los archivos del equipo:
sólo puede pedirle al programa las cuatro cosas de `src-tauri/src/lib.rs` (guardar un
archivo donde diga el usuario, hacer la copia del día, decir dónde está y abrir esa
carpeta), y una política de seguridad (CSP) le impide cargar nada que no sea suyo o de
Supabase.

## Qué hace

Seis secciones, y **no cambian nunca**: en el ordenador son un carril a la izquierda y en el
móvil una barra abajo, donde llega el pulgar. Lo que hay dentro de un personaje o de una
campaña cuelga de ellos, no del menú.

| Sección | Para qué |
|---|---|
| **Personajes** | La lista, con su retrato y los números que se consultan; crear, exportar e importar en JSON y en Excel |
| **Campañas** | Crear la mesa, configurarla y dirigir el combate |
| **Bestiario** | Fichas de enemigo con imagen; 90 criaturas importables de los manuales |
| **Galería** | Mapas, PNJs, enemigos y objetos en imágenes |
| **Arcana** | Invocaciones, Encarnaciones, Teoremas, Nodos, rituales y grimorios, con sus calculadoras |
| **Ajustes** | La cuenta, el aspecto y la copia de seguridad |

Al **abrir un personaje** entras en él, con tres vistas dentro:

| | Para qué |
|---|---|
| **Ficha** | Consulta y tiradas: características, resistencias, combate, las secundarias, conjuros, poderes y técnicas. Todo número con puntos debajo se toca y se tira |
| **Combate** | Jugar: tu iniciativa y tu turno, resolver un asalto, invocar y el mapa de batalla |
| **Editar** | Identidad, características, ventajas, habilidades, equipo, Ki, poderes y trasfondo, con lo que te queda por gastar siempre a la vista |

Y siempre en el mismo sitio, **los mandos**: la vida y el cansancio, y el Zeón o el Ki si los
usas, que se tocan para subirlos o bajarlos; el modificador, el dado y el registro de tiradas.
En el móvil van pegados abajo, y en tu turno «Atacar» está a la vista sin mover la página.

Una **campaña activa** tiene las suyas:

| | Para qué |
|---|---|
| **Jugadores** | Quién juega, cómo está cada uno e invitaciones por código |
| **Combate** | Iniciativas, turnos, la vida de los enemigos y el mapa de batalla. Si la mesa usa el combate de la aplicación |
| **Diario** | Lo que pasó en cada sesión, con vuestras palabras |
| **Reglas** | Reescribir o desactivar cualquier fórmula, y restablecerla |
| **Contenido propio** | Las 31 colecciones del catálogo, personalizables por tu mesa |
| **Ajustes** | Nivel de inicio, Puntos de Creación, sistema de combate y manuales |

Quien juega sin dirigir no ve ni el diario ni el contenido propio, que son del máster, y lo
demás lo lee sin poder cambiarlo.

Cada pantalla tiene su dirección (`#/personajes/…/combate`), así que el botón de atrás hace
lo que se espera, se puede guardar en favoritos y al recargar se sigue donde se estaba.

## Cómo está montado

```
data/reglas/     Catálogo del Core Exxet, el Dominus y el Arcana (~3.400 registros)
data/arcana/     Paquete aparte: Teoremas, Invocaciones, Encarnaciones, rituales y grimorios
data/los-que-caminaron/  Paquete aparte: razas, Sellos, bestiario y poderes de criatura
docs/            Análisis de la ficha original y fórmulas verificadas
src/motor/       Motor de reglas. Funciones puras, sin interfaz
  expresiones.ts   Evaluador acotado para las fórmulas (sin eval)
  reglamento.ts    Catálogo de reglas configurable por mesa
  personaje.ts     Modelo de ficha y derivación de valores
  combate.ts       Armadura, armas y resolución de asaltos
  combateAlternativo.ts  Combate Dramático y Combate de Masas
  sheele.ts        Espíritus del Alma: casi todo sale de su señor
  dados.ts         d100 con tiradas abiertas y pifias
src/datos/       Paquetes de contenido combinables (un manual = un paquete)
src/almacen/     Persistencia en IndexedDB, exportar e importar
  guardadoDiferido.ts  Guardar mientras se escribe, sin perder la última tecla
  xlsx.ts          Leer y escribir .xlsx sin dependencias
  fichaExcel.ts    Traducción entre la ficha y el libro de Excel
  copiaSeguridad.ts  Copia y restauración de todo el dispositivo
src/nube/        Sincronización con Supabase, toda opcional
  fusion.ts        Qué versión gana: funciones puras, sin red ni base de datos
  sincronizacion.ts  Llevar y traer entre IndexedDB y el servidor
  imagenesNube.ts  Imágenes: la fila a la tabla, el archivo a Storage
  mesa.ts          Perfiles, preferencias, invitaciones y campañas compartidas
  mesasGuardadas.ts  Copia de lectura de las campañas ajenas, para cuando no hay red
  cuenta.ts        Registro, sesión y sincronización periódica
src/ui/          Interfaz React: una `Vista…` por pantalla y las piezas que comparten
  campana/ arcana/ editor/ mapa/   Las pestañas de cada una
  combate/         El combate de quien juega: qué se puede hacer, y cómo lo dibuja cada estilo
  escena/          Los retratos y los mapas, a color, a tinta o en cristal; el rosetón y los paisajes
  ruta.ts          La dirección de cada pantalla
  temas.ts         Qué estilos hay, y qué temas tiene cada uno
  estilos/         El CSS, por piezas. Los colores y las letras, en temas.css; la disposición de
                   cada estilo, en campo.css, vinetas.css y vidriera.css
public/          Iconos, manifiesto y `tema.js`, que pone el tema antes de pintar nada
supabase/        El SQL que hay que ejecutar en el proyecto de Supabase
tools/           Extractores (el .xlsm original y los PDF de cada suplemento) y las pruebas
                 con navegador
```

### Las decisiones que conviene conocer

**El motor no sabe nada de la interfaz.** Todo el cálculo son funciones puras: mismos
datos, mismo resultado. Eso permite verificarlo contra la ficha original — las pruebas
reconstruyen a *Meirmeister* desde cero y comprueban que salen sus valores reales.

**Las reglas son datos, no código.** Cada regla vive en `reglamento.ts` con su fórmula, su
referencia al manual y sus variables documentadas. Una mesa puede reescribir cualquier
fórmula o desactivar las opcionales, y volver a los valores por defecto cuando quiera. Se
guarda **sólo lo que cambia**, así que las correcciones futuras del reglamento oficial
llegan solas a quien no lo haya tocado.

Las fórmulas se evalúan con un intérprete propio y acotado — **nunca con `eval`**. Ahora que
hay sincronización esto ha dejado de ser una precaución teórica: una fórmula escrita por un
jugador se ejecuta en el navegador del máster en cuanto abre su ficha.

**La nube es una copia, no el sitio donde viven los datos.** Guardar escribe en IndexedDB y
devuelve el control al instante; sincronizar viene después y por su cuenta. Y lo que decide
qué versión gana (`src/nube/fusion.ts`) son funciones puras sin red ni base de datos: la
parte de una sincronización que de verdad se puede equivocar merece probarse con casos
concretos, no comprobarse a ojo abriendo la aplicación en dos móviles.

**Una vez abierta, está entera.** Al entrar se baja sólo lo que se ve, y lo demás —las otras
pantallas y el catálogo de los manuales— se va trayendo en segundo plano: a partir de ahí un
corte de red no se nota. Si falta algo por llegar (`src/datos/trozos.ts`) se espera a la conexión
y se sigue donde estaba. Sólo se propone recargar si se ha publicado una versión nueva con la
aplicación abierta, porque los archivos de la anterior ya no están en el servidor.

**Un manual es un paquete de contenido.** El Core Exxet es sólo el primero. Al añadir un
suplemento basta con registrar su paquete y sus JSON: sus entradas se combinan con las del
básico y pueden corregirlas, y cada entrada recuerda de qué manual viene.

**El contenido propio de una mesa es otro paquete más**, con prioridad por encima de los
manuales. Se pueden crear entradas de cualquiera de las 31 colecciones, y el editor está
dirigido por esquema (`src/datos/esquemas.ts`): describir una colección basta para poder
editarla.

**La interfaz es una escena y unos mandos.** En la ficha y en el combate manda la imagen —el
retrato, el rival, el mapa—, y lo que se hace jugando está en una placa que no se mueve de donde
está se mire lo que se mire. Por eso restar vida, tirar o ver qué ha sacado alguien es siempre el
mismo gesto. En las pantallas de mirar y escribir, como la mesa del máster o el editor, ese
sitio es una bandeja al lado de la página.

**Un estilo es cómo se colocan la ficha y el combate**, y hay tres. Lo que se puede hacer es lo
mismo en los tres porque la lógica es una (`combate/asalto.ts`, `combate/turno.ts` y
`mesaPersonaje.ts`): cada estilo sólo decide dónde va cada cosa y cómo se dibuja.

| Estilo | La ficha | El combate |
|---|---|---|
| **Campo de batalla** | El retrato llena la pantalla y las cuentas van al lado | El mapa la llena, con los mandos encima; sin mapa, un paisaje con los dos que pelean |
| **Viñetas** | Una página de cómic, con el retrato a tinta | Tú y tu rival en dos viñetas cortadas en diagonal, y el resultado en un estallido |
| **Vidriera** | Las ocho características, en los pétalos de un rosetón | El orden de turnos en los pétalos, el aro es tu vida, y en el centro se ataca |

**Las imágenes son las de la mesa.** Los retratos, los enemigos y los mapas los sube cada uno, y
cada estilo los enseña con su técnica: a todo color, a tinta y trama, o en cristal emplomado. Se
hace en el navegador, sobre una copia y a ratos para no parar la pantalla
(`src/ui/escena/recetas.ts`: cuentas puras sobre píxeles, con sus pruebas); la guardada no se
toca. Valen verticales, cuadradas, apaisadas y pequeñas, y quien no tenga sale con su inicial.

**El color sólo significa una cosa: una energía.** La vida, el cansancio, el Zeón, el Ki y los
CV tienen cada uno el suyo, y significa lo mismo en todos los temas. Lo demás va en la tinta de
cada uno: hueso, azul, latón o el minio con que se rubricaban los códices. Fuera de ahí sólo hay
un color más, y es el de tu siguiente paso: «Atacar» cuando te toca.

**Los temas son datos.** Cada uno es un bloque de variables en `src/ui/estilos/temas.css` más
una entrada en `src/ui/temas.ts`; no hay condicionales por tema repartidos por el código.
Añadir otro a un estilo es escribir sus colores, sus letras y dos o tres detalles de forma. Una
prueba (`temas.test.ts`) comprueba que ninguno se deje variables sin definir, que ninguna hoja
de estilo use una que no existe y que **todo se lea en los seis**: 4,5 a 1 cualquier texto
sobre cualquier fondo, como pide la WCAG, y 3 a 1 el borde de un campo vacío.

| Tema | Cómo es | Titulares | Texto |
|---|---|---|---|
| **Oscuro** | De noche: verde de luna y brasas | El Messiri | Barlow Semi Condensed |
| **Claro** | A mediodía, para jugar a plena luz sin que deslumbre | El Messiri | Barlow Semi Condensed |
| **Steampunk** | Chapa esmaltada en verde de máquina, filetes de latón y letra de placa | Besley | Libre Franklin |
| **Medieval** | Pergamino, tinta de hierro, rúbricas en minio y botones en lapislázuli | Grenze Gotisch | Alegreya |
| **Viñetas** | Tinta y trama sobre papel; el rojo, sólo para la sangre | Reggae One | M PLUS 1 |
| **Vidriera** | Cristal de colores en un muro a oscuras, y losa clara para leer | Texturina | Alegreya Sans |

**Las letras van dentro de la aplicación.** Son libres (SIL Open Font License), se sirven desde
el mismo sitio que lo demás y el navegador sólo descarga las del tema puesto, entre 55 y 100 kB.
No se le pide un solo archivo a un servidor de tipografías: funciona igual sin conexión, se ve
igual en un Android que en un Mac y no se le cuenta a nadie qué fichas abres.

**Cumplir el contraste mínimo no basta: pasarse también cansa.** Los primeros temas claros nacieron
con la superficie más luminosa en blanco puro y texto casi negro encima, y deslumbraban, sobre
todo de noche. Ahora ninguna superficie pasa de L\*94 y el texto se queda alrededor de 10 a 1.
La prueba de los temas también vigila eso.

**En el móvil, lo que se arrastra es la tira, nunca la página.** Las pestañas y las tablas
anchas se desplazan dentro de sí mismas, con un difuminado en el borde que avisa de que hay
más; la página no se mueve a lo ancho en ningún tamaño, de 340 píxeles en adelante. Lo que se
toca mide lo que un dedo, y lo que se usa jugando —el dado, la vida, las secciones— queda abajo,
al alcance del pulgar.

**Los límites avisan, no bloquean.** Igual que la ficha de Excel: si te pasas de PD o de
Puntos de Creación sale un aviso, pero el cálculo sigue. Cualquier valor derivado se puede
sobrescribir a mano sin perder el calculado.

**La aplicación no juega la partida.** Esto es un juego de rol: la mitad de lo que pasa en
la mesa no es calculable, y la herramienta no debe fingir que sí. Por eso:

- La **experiencia se asigna a mano**: el manual dice explícitamente que el reparto es
  discrecional del Director (1–5 puntos según lo difícil que fuera *para ese personaje*).
- El **trasfondo** —apariencia, personalidad, motivación, historia, contactos— es texto
  libre. No se valida ni se puntúa.
- El **diario de campaña** guarda lo que pasó en cada sesión, con vuestras palabras.
- La **galería** guarda mapas, PNJs y enemigos como imágenes, sin obligar a fichar nada.
- Las tiradas se pueden hacer con la app o con dados de verdad y anotar el resultado: los
  recursos se ajustan a mano tocándolos.

## Copia de seguridad

Exportar una ficha sirve para **compartirla**. La copia de seguridad es otra cosa: sirve para
**no perder nada**. Se lleva todo lo que hay en el dispositivo —fichas, campañas con sus
reglas caseras, su contenido propio y su diario, enemigos, la galería entera con sus imágenes
dentro, y hasta el tema que tengas puesto— y lo devuelve tal cual estaba.

Al restaurar se enseña primero **qué trae el archivo** y se elige cómo entra:

- **Fusionar**: devuelve lo de la copia sin borrar nada de lo que ya tengas. Lo que coincida
  por id se sustituye por lo de la copia, que es lo que se espera de una restauración.
- **Reemplazar todo**: borra lo que hay y deja el dispositivo exactamente como estaba el día
  de la copia. Pide confirmación aparte y dice cuántas cosas va a borrar antes de hacerlo.

Si una imagen viniera dañada se anota y el resto se restaura igual: perder un mapa no es
motivo para dejar las fichas a medias.

## Cuentas y nube (opcional)

Con una cuenta puedes abrir tus fichas desde el móvil y desde el ordenador, y tu máster ve
las de su campaña. **Es opcional**: sin configurar nada, la aplicación funciona exactamente
igual que siempre, en local.

### Cómo está pensado

**Local-first.** Guardar una ficha escribe en IndexedDB y devuelve el control al instante;
la nube se entera después. Si no hay conexión, o el servidor está caído, o directamente no
hay cuenta, se sigue jugando igual. La nube es una copia, no el sitio donde viven los datos.

Se sincroniza sola al entrar, cada tres minutos, al volver la conexión y al volver a la
pestaña. Y hay un botón, por si tienes prisa.

Si se va la conexión a mitad de partida, lo dice y sigue: lo que hagas se queda en tu aparato
y se sube al volver. De la campaña de tu máster se guarda además **una copia de lectura**, para
que tu ficha se siga calculando con las reglas de tu mesa y no con las del manual.

**Quién ve qué:**

| | Lo ve | Lo edita |
|---|---|---|
| Tus fichas | tú y el máster de tu campaña | sólo tú |
| Tus campañas | tú y quienes juegan en ellas | sólo tú |
| Tu bestiario | sólo tú | sólo tú |
| Tus tiradas | toda la mesa de esa campaña | sólo tú |
| Imágenes de una campaña | toda esa mesa | sólo quien las subió |
| Imágenes sin campaña | sólo tú | sólo tú |
| Tu nombre visible | quien comparte mesa contigo | sólo tú |
| Tu correo | nadie más que tú | — |

Que el máster **no** pueda editar las fichas de sus jugadores es una decisión, no un
descuido: la ficha de un jugador es suya. Si tu mesa lo prefiere al revés, hay una línea
comentada en `supabase/esquema.sql` que lo cambia.

### Qué tablas hay

| Tabla | Qué guarda |
|---|---|
| `perfiles` | El nombre visible de cada usuario. Se crea solo al registrarse |
| `campanas` | La mesa entera: reglas caseras, manuales activos, diario y contenido propio |
| `miembros_campana` | Quién juega en cada campaña |
| `invitaciones_campana` | Los códigos para unirse a una mesa |
| `personajes` | Las fichas |
| `enemigos` | El bestiario del máster |
| `tiradas` | El registro de la partida. Lo ve toda la mesa; lo escribe quien tiró |
| `imagenes` | La ficha técnica de cada imagen; el archivo va al bucket `imagenes` |
| `preferencias` | El tema y lo que vaya haciendo falta, por usuario |
| `paquetes` | Los manuales y el paquete de contenido propio de cada mesa |
| `catalogo` | Cada entrada del catálogo: razas, ventajas, conjuros, armas, secundarias… |
| `manuales_campana` | Qué paquetes tiene activos una campaña |
| `ajustes_campana` | Nivel de inicio, Puntos de Creación y sistema de combate |
| `reglas_campana` | Cada fórmula reescrita o desactivada por la mesa |
| `diario_campana` | Las notas de sesión, una fila por sesión |

**Del login se encarga Supabase Auth**, en el esquema `auth`: correos, contraseñas cifradas
y sesiones. Escribir aquí nuestra propia tabla de usuarios con contraseñas sería rehacer
peor algo que ya está hecho y auditado, así que lo que hay en `public` es lo que rodea a la
cuenta y sí nos pertenece —el perfil visible, las preferencias y quién juega en qué mesa—,
todo colgando de `auth.users` con `on delete cascade`.

**El catálogo de los manuales también está en la base de datos**, y es de sólo lectura para
todo el mundo. Se siembra con `supabase/catalogo-oficial.sql` (4.184 entradas, generado por
`tools/sembrar-catalogo.py` a partir de los mismos JSON que sirve la aplicación; lo que
desaparece de los JSON se marca borrado al volver a sembrar), y las
políticas no dan a nadie permiso de update ni de delete sobre un paquete oficial: desde el
navegador, un `delete from catalogo` sin condiciones borra cero filas. Una mesa que quiera
cambiar una raza del manual no la toca: crea la suya con el mismo nombre en su paquete, que
es como ha funcionado siempre el sistema de paquetes.

Fichas, campañas y enemigos se guardan como **un jsonb entero**, no como columnas: el modelo
crece cada vez que llega un manual nuevo, y con columnas cada suplemento sería una migración.
Sólo se sacan a columna los campos por los que se consulta —dueño, campaña, fecha.

### Montar una campaña

Al crear una campaña se pregunta de una vez todo lo que se decide en una sesión cero, con
los valores del manual básico ya puestos —si tu mesa juega estándar, con el nombre basta:

| | Por defecto | Para qué |
|---|---|---|
| **Nivel de inicio** | 1 | Los PD de partida: 400 a nivel 0, 600 a nivel 1, +100 por nivel. Las fichas creadas en la campaña nacen con él |
| **Puntos de Creación** | 3 | Subirlos es lo que hace una campaña más heroica |
| **Tope por desventajas** | 3 | Evita cargarse de defectos para comprarlo todo |
| **Sistema de combate** | Normal | Normal o Dramático |
| **Manuales** | Core Exxet | Los paquetes de contenido activos |

Estas cifras **no son decorativas**: llegan a la ficha. Si tu mesa da 5 Puntos de Creación,
el contador de la pestaña Ventajas dice 5 y deja de avisar al cuarto.

### Unirse a una mesa

El máster genera un código en **Campañas → Jugadores** y se lo pasa a sus jugadores, que lo
canjean en **Ajustes → Cuenta → Unirte a una mesa**. Los códigos caducan a los 30 días y tienen un
número limitado de usos; si uno se escapa por un chat, se borra y se genera otro sin echar a
nadie.

Hace falta un código y no basta con el id de la campaña porque ese id **viaja dentro de cada
ficha exportada**: cualquiera que hubiera visto una ficha podría haberse metido en la mesa y
leído las del resto.

Al unirte recibes la campaña de tu máster en **sólo lectura**. No es un adorno: la campaña
lleva las reglas caseras y los manuales activos, y la misma ficha calculada con el reglamento
por defecto no da los mismos números.

### Montarlo

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. **SQL Editor → New query**, pega entero `supabase/esquema.sql` y ejecútalo. Crea las nueve
   tablas, el bucket de imágenes y —lo importante— las políticas de acceso.
3. **Project Settings → API**: copia la *Project URL* y la clave *anon public*.
4. `cp .env.example .env.local` y rellena esos dos valores.
5. `npm run dev`. La sesión se abre en **Ajustes → Cuenta**.

### Publicarlo en Vercel

El repositorio trae `vercel.json` con el comando de compilación, la carpeta de salida y
unas cabeceras razonables, así que no hay que configurar nada de eso a mano. Lo que sí hay
que hacer son dos cosas, y **si falta cualquiera de las dos la aplicación se abre pero las
cuentas no funcionan**:

1. **Las dos variables**, en **Settings → Environment Variables** del proyecto de Vercel:
   `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, los mismos valores del `.env.local`.
   Guardarlas no basta: **hay que volver a desplegar**, porque Vite las incrusta al
   compilar y no las lee al abrir la página. En *Deployments*, en el último despliegue,
   *Redeploy*.

2. **Decirle a Supabase cuál es la dirección del sitio**, en **Authentication → URL
   Configuration**: la *Site URL* es la de Vercel, y esa misma dirección va en *Redirect
   URLs*. Sin esto el correo de confirmación lleva a `localhost` y parece que el registro
   está roto cuando lo que pasa es que el enlace apunta al sitio equivocado.

La clave `anon` es pública por diseño —viaja dentro del JavaScript que se descarga
cualquiera—, así que no pasa nada porque se vea. Lo que nunca va aquí es la `service_role`.

### Que las tablas se actualicen solas

Para no tener que volver a pegar el esquema cada vez que cambia, hay un workflow que lo
aplica al fusionar a `main`: `.github/workflows/base-de-datos.yml`. Pide **un secreto**:

| | |
|---|---|
| Dónde | **Settings → Secrets and variables → Actions → New repository secret** |
| Nombre | `SUPABASE_DB_URL` |
| Valor | La cadena de conexión de Supabase con tu contraseña puesta: botón **Connect** del panel, o **Project Settings → Database** |

Usa la del **Session pooler** — host acabado en `pooler.supabase.com`, puerto **5432**. Las
otras dos no sirven aquí: la *Direct connection* sólo responde por IPv6 en los proyectos
nuevos y los runners de GitHub son IPv4, y el *Transaction pooler* (puerto 6543) no lleva
bien que el esquema se aplique entero dentro de una transacción.

Ese secreto lleva la contraseña de la base de datos. GitHub lo guarda cifrado y lo tapa en
los registros; si alguna vez se filtra, se cambia en **Project Settings → Database → Reset
database password** y se actualiza el secreto.

El workflow hace cuatro cosas, y las cuatro importan:

1. **Aplica `esquema.sql`** con `--single-transaction`: o entra todo o no entra nada, así
   que un fallo no te deja la base a medio migrar.
2. **Siembra el catálogo** sólo si `catalogo-oficial.sql` ha cambiado, o si se lo pides a
   mano desde la pestaña *Actions* — son 1,8 MB y sólo cambian al extraer un manual nuevo.
3. **Comprueba que ninguna tabla se ha quedado sin Row Level Security**, que es lo único
   que separa tus datos de los de otro usuario.
4. **Comprueba que el contenido de los manuales sigue siendo de sólo lectura**, por si
   alguna vez se cuela una política de escritura sobre el catálogo oficial.

Los cuatro pasos fallan ruidosamente en vez de seguir adelante.

Un detalle que conviene conocer: `create table if not exists` **no añade columnas nuevas**
a una tabla que ya existe —se ejecuta sin error y sin hacer nada. Por eso `esquema.sql`
tiene una sección **EVOLUCIÓN DEL ESQUEMA** donde cada columna añadida después de la
primera versión se repite con `add column if not exists`, y un guardián que aborta si
alguien añade una columna arriba y se olvida de repetirla ahí.

Por defecto Supabase pide confirmar el correo antes de dejar entrar. Para pruebas se puede
quitar en **Authentication → Providers → Email**.

### Lo que conviene saber antes de fiarte

- **La clave `anon` es pública.** Va dentro del JavaScript que se descarga cualquiera. Lo
  único que impide que un usuario lea los datos de otro son las políticas del paso 2. Si te
  saltas ese paso, la base de datos queda abierta. El propio archivo trae al final una
  consulta para comprobar que Row Level Security está activo en las nueve tablas.
- **Las imágenes ocupan.** El plan gratuito de Supabase da 1 GB de Storage. La aplicación ya
  reescala y convierte a WebP antes de subir (1600 px de lado para mapas, 640 para retratos),
  así que una imagen ronda las decenas de kilobytes y hacen falta muchas partidas para
  llenarlo — pero conviene saber que ese límite existe.
- **Gana la última versión guardada.** Si editas la misma ficha en dos dispositivos sin
  conexión, cuando ambos sincronicen se queda la que se guardó más tarde y la otra se pierde.
  Es la resolución de conflictos más simple que existe, y es suficiente porque cada ficha
  tiene un dueño que la edita. Fusionar campo a campo multiplicaría la complejidad para un
  problema que en una mesa de rol casi no aparece.
- **Borrar deja lápida.** Al borrar no se quita la fila, se marca. Sin eso, una ficha borrada
  en el móvil reaparecería en la siguiente sincronización desde el portátil, que todavía la
  tiene.
- **La copia de seguridad no sobra.** Sigue siendo lo único que te protege de borrar algo por
  error, porque el borrado sí se sincroniza. La nube te protege de perder el dispositivo; la
  copia, de equivocarte.

### Salir de la cuenta no borra nada

Lo que hay en el dispositivo se queda. La aplicación vuelve a ser lo que era antes de
registrarse.

## Sistemas de combate

Cada campaña elige el suyo al crearla, o después en **Campañas → Ajustes**:

- **Normal**: cada asalto dura tres segundos, como siempre.
- **Combate Dramático**: no cambia ninguna regla, sólo estira el asalto para que un duelo
  entre leyendas se sienta épico. El primero dura tres segundos y a partir de ahí se dobla —
  6, 12, 24— hasta quedarse en un minuto desde el quinto. Se elige aquí y no en mitad de la
  partida porque el manual pide que todos lo sepan desde el principio del combate.

El **Combate de Masas** no hace falta activarlo: está al pie de **Combate**, en la campaña o en
el personaje si juega por su cuenta. Convierte un ejército entero en un solo contrincante con
acumulación de daño, y calcula su aguante, su bono al ataque según cuántos son, cuántos van
cayendo, el multiplicador de un ataque en área y qué le hace un conjuro que cubra terreno.

## Excel

Cada ficha se puede bajar como **.xlsx** y volver a subir. El libro tiene dos naturalezas a
la vez, y es a propósito:

- Siete hojas **para leer** —identidad, características, combate, habilidades, ventajas y
  poderes, equipo y trasfondo— con los valores ya calculados. Es lo que se imprime o se
  manda por correo, y se puede editar a mano sin saber nada del formato.
- Una hoja llamada `anima-manager` con la ficha entera en JSON. Al reimportar se lee esa y
  **no se pierde nada**: ni los PD invertidos, ni los bonos especiales, ni las
  sobrescrituras manuales, ni el estado de juego. Si el libro no la trae, se reconstruye de
  las hojas legibles avisando de qué se ha quedado fuera.

También se puede importar **la hoja de cálculo que ya usa la comunidad** (Meirmeister y sus
derivadas). De ahí se traen:

- La identidad: nombre, raza, sexo, categoría y nivel.
- Las ocho características **compradas** (no las que ya llevan el modificador racial: ese lo
  aplica la aplicación).
- Los **PD invertidos** en cada habilidad de combate, secundaria, mística, de invocación y
  de Ki, sumando los tramos de nivel en que la hoja los reparte. El Ki tiene dos bloques con
  las mismas siglas —Puntos y Acumulación— que se distinguen por el rótulo de su grupo.

Todo se busca **por etiqueta**, nunca por dirección de celda, para que aguante las distintas
versiones que circulan: de las cuatro fichas reales con las que está probado, ninguna coloca
las tablas en las mismas filas y una ni siquiera tiene las mismas pestañas.

- Las **ventajas, desventajas y Legados de Sangre**, las **Habilidades Esenciales**, los
  **conjuros**, los **poderes psíquicos** y las **Habilidades del Ki**.
- El **equipo de combate**: cada arma con su empuñadura, conocimiento, tamaño y calidad, y
  la armadura por piezas, yelmo incluido.
- El **trasfondo entero** —historia, personalidad, sueños, apariencia, edad, contactos— y
  el **dinero**, que se reparte en monedas de oro, plata y cobre.

Todo eso se empareja **contra el catálogo**: si una celda dice exactamente «Obligación
somática» y eso es una desventaja del manual, es una desventaja del manual. Funciona porque
el catálogo salió de esa misma hoja, así que los nombres coinciden carácter a carácter. Lo
que no case se dice en un aviso en vez de descartarse en silencio, porque puede ser algo
que esa mesa se haya inventado; si es el caso, se añade en «Contenido propio» y se vuelve a
importar.

Y es seguro por un detalle que regala la propia hoja: cada pestaña marca en su primera fila
dónde empieza la «Zona de tablas auxiliares», que es donde viven las listas de consulta con
*todos* los conjuros y *todas* las ventajas. Sin ese corte, buscar por catálogo importaría
el manual entero en vez del personaje. Por lo mismo, las listas se leen de la pestaña
**Resumen** —que es el resumen impreso de ese personaje— y no de las demás: la pestaña de
Ki dibuja el árbol de habilidades completo tenga las que tenga, y el Grimorio de Vía lista
todos los conjuros de la vía. Cuando el resumen se queda corto —corta a las veinte con un
«+ …»— se completa con la tabla de selección de su pestaña: así la ficha de prueba con 27
poderes psíquicos trae los 27, no 20.

Si tu mesa usa **habilidades secundarias propias** —esa hoja trae unas cuantas de la casa,
como Perspicacia, Caza o Cocina— añádelas en «Contenido propio» y sus PD se importarán como
los de cualquier otra. Mientras no estén, se avisa de que se han quedado fuera en vez de
darlas por importadas.

Lo que **no** se trae, y hay que rehacer a mano: las **Técnicas de Ki**, la **Metamagia** y
el **Sheele**. Y las Habilidades del Ki sólo salen si la hoja las resume: el árbol de la
pestaña Ki marca las adquiridas **con formato**, no con un valor, y el formato no se lee.

Por eso **los valores finales no coinciden nada más importar**, y el aviso lo dice: la
columna «Total» de la hoja suma además la armadura que llevas, las ventajas, las Habilidades
Naturales y los bonos de tu raza. En cuanto se ponen esas cuatro cosas, los números cuadran.
Que la lectura de PD es exacta se comprueba solo: en dos de las cuatro fichas de prueba la
suma cae en 600 PD clavados, que es el presupuesto de nivel 1.

Leer y escribir .xlsx está hecho **sin dependencias**: un .xlsx es un ZIP con XML, y hacen
falta un CRC32, un ZIP sin comprimir y `DecompressionStream`, que ya traen el navegador y
Node. Es el mismo criterio que llevó a escribir el evaluador de fórmulas en lugar de usar
`eval`: el único código ajeno que lleva la aplicación es React, el cliente de Supabase —sólo
si se usa la nube— y el puente de Tauri en el escritorio, y no parecía buena idea que el
navegador del máster ejecutase miles de líneas de terceros para abrir una ficha.

## Imágenes

Se guardan en su propio almacén de IndexedDB, no dentro de la ficha, así que un personaje
sigue pesando unos kilobytes. Al subirlas se **reescalan y se convierten a WebP** (1600 px
de lado para mapas, 640 para retratos): una foto de móvil de 5 MB llenaría la cuota del
navegador en pocas subidas.

Al exportar una ficha, **su retrato viaja con ella** como data URI, para que llegue
completa a quien la reciba. Si el navegador se queda sin espacio, la aplicación lo dice en
lugar de fallar en silencio.

Con nube configurada también se sincronizan: la ficha técnica va a la tabla `imagenes` y el
archivo al bucket privado, en `{tu-id}/{id}.webp`. Esa ruta no es decoración — las políticas
de Storage miran la primera carpeta para saber de quién es el archivo, así que la estructura
**es** el permiso. Al subir se manda primero el archivo y después la fila, y al borrar
justo al revés: si algo se corta a medias, lo que queda es un archivo huérfano —basura
invisible— y nunca un mapa anunciado que ya no se puede descargar.

## Qué falta

Está anotado al final de `docs/FORMULAS-VERIFICADAS.md`. En resumen:

Los cuatro manuales están completos. Lo único que sigue sin automatizarse por decisión
propia: de las 284 ventajas y desventajas, 108 modifican la ficha solas y otras 77 muestran su
efecto como recordatorio, porque depende de lo que pase en la mesa; con el resto, que se eligen
igual, tampoco calcula nada la hoja de la comunidad.

De la nube no queda nada esencial pendiente: fichas, campañas, bestiario, imágenes,
preferencias y perfiles se sincronizan. Lo que sigue siendo un límite consciente es la
resolución de conflictos —gana el último que guardó— y que el diario de campaña viaja dentro
del documento de la campaña, así que dos ediciones simultáneas del máster desde dos
dispositivos sin conexión se pisarían.

## Manuales incorporados

| Manual | Qué aporta |
|---|---|
| **Core Exxet** | Todo el básico: razas, categorías, ventajas, habilidades, equipo, magia y psíquica |
| **Dominus Exxet** | Ki completo: puntos, acumulación, Habilidades, Límites, creador de Técnicas, Legados de Sangre y Sellos de Invocación |
| **Arcana Exxet** | Nivel de Magia, Metamagia, Sheele, Teoremas, Invocaciones, Encarnaciones, rituales, grimorios y Nodos |
| **Los que Caminaron con Nosotros** | Paquete activable por campaña: Razas Perdidas, Sellos de 99 criaturas, un bestiario de 90 y 85 poderes de criatura |

## Regenerar el catálogo

```bash
pip install openpyxl
cp Meirmeister.xlsm tools/ficha.xlsm
python3 tools/extraer-tablas.py
```

La tabla de precios del equipamiento no está en el Excel, sino en el capítulo VIII del
Core Exxet, así que sale de otro sitio:

```bash
python3 tools/extraer-equipamiento.py CORE_EXXET51100.pdf   # necesita pdftotext
```
