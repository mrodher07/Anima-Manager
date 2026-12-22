# Fórmulas verificadas contra el Excel

Estas fórmulas **no** están deducidas de los rótulos de la hoja: se han leído directamente
de las celdas del `.xlsm` (abriendo el libro sin evaluar, `data_only=False`) y verificadas
numéricamente contra el personaje de ejemplo, *Meirmeister*.

Notación: `Bono_X` = bono de la característica X según `tablasBase.bonoCaracteristica`.

**Contrastado además con el Core Exxet completo** (caps. 1–27, páginas 1–346) y con
**cuatro fichas reales**: Meirmeister (guerrero), Ryo (Ki), Christopher (psíquico, nivel 11)
y Mogunbun (mago con raza propia). Lo marcado con
📖 procede del manual; lo marcado con ✔ se verificó numéricamente contra Meirmeister.

---

## Características

```
totalX  = MIN(20, MAX(0, baseX + modificadorRaza + modificadorVentajas + temporal))
bonoX   = tablaBonoCaracteristica[totalX]
```

Celda `Principal!G11`, `Principal!AS11`, `Principal!AO11`.

> Las razas Nephilim combinan dos filas raciales: si los dos modificadores tienen **el
> mismo signo** se toma el de **mayor valor absoluto**; si tienen signo distinto, se
> **suman**. (`Principal!H58`.)

**Coste en Puntos de Creación**: `tablaBonoCaracteristica[valor].multiplicadorPV`
(3.ª columna) es en realidad el **coste en PCs**, no un multiplicador de PV
(`Principal!AJ27`).

## Puntos de Creación 📖

**PC = 3** al crear el personaje, y se gastan en **ventajas**. Se obtienen más adquiriendo
desventajas. No se usan para comprar características: los "60 pts" de la hoja son un
método alternativo de reparto de características.

## El ajuste de nivel NO da bonos ⚠️

```
nivel                = nivel real del personaje (suma de niveles por categoría)
nivelParaExperiencia = nivel + ajusteNivel racial
```

El **ajuste de nivel** de una raza (Jayán +1, Duk'zarist +3…) **sólo encarece la
experiencia** necesaria para subir. **No** suma para los bonos de categoría.

En la ficha, `Nivel_Total` vale **1** en Meirmeister pese a mostrar «1 + 1», y sus PV son
135 (`120 + 15×1`), no 150. Todo lo que multiplique por nivel usa el nivel **real**.

## Confirmaciones de las otras tres fichas

| Ficha | Confirma |
|---|---|
| **Ryo**, Tecnicista nivel 1 | PV 115 (`20+80+10+5`), cansancio 8, presencia 30, RF 40, RM 45, RP 35, Zeón base 135 por POD 10 |
| **Christopher**, Mentalista **nivel 11** | **1600 PD** (`500 + 100×11`) y presencia **80** (1600÷20). Confirma que los PD no son 600 por nivel |
| **Mogunbun**, Hechicero raza **Moguri** | Características, PV 75 y cansancio 5 con una raza que **no existe en ningún manual** |

Las diferencias que quedan en Mogunbun se explican por ventajas: su RM es 75 y no 65 porque
tiene el **Don** (+10 RM), y su RF es 15 y no 30 por **Debilidad física** (a la mitad).

## Nivel 0

Es un nivel válido. `PDs!T7` devuelve **400 PD** cuando el nivel es 0, lo que da presencia 20.
Un personaje de nivel 0 no recibe los bonos por nivel de su categoría.

## Contenido propio de la mesa

La ficha tiene una hoja entera de **Personalización**: armas, armaduras, ventajas,
habilidades esenciales, poderes de criatura, técnicas de Ki, raíces culturales e idiomas
propios. Y las razas se añaden editando directamente la tabla oculta — así es como esa mesa
metió **Moguri, Bangaa, Viera, Nu Mou, Furia y Seeq**, razas de Final Fantasy Tactics.

En la aplicación, el contenido propio es **un paquete de contenido más**, con prioridad por
encima de los manuales para que pueda además corregirlos. Vive dentro de la campaña y se
exporta con ella.

**Se puede personalizar todo el catálogo**: las 14 colecciones (razas, categorías, ventajas
y desventajas, habilidades esenciales, poderes de criatura, armas, armaduras, yelmos, artes
marciales, Ars Magnus, conjuros, poderes psíquicos, disciplinas psíquicas y Elan).

El editor está **dirigido por esquema**: `src/datos/esquemas.ts` describe los campos de cada
colección y un único componente los pinta todos. Añadir una colección nueva es describirla,
no escribir otro formulario. Una prueba comprueba que **ninguna colección se queda sin
esquema** y que las claves coinciden con las del catálogo.

## Valores por defecto: los de la ficha

Regla del proyecto: **no inventar valores iniciales**. Una ficha nueva arranca como una
hoja en blanco del Excel.

| | Por defecto |
|---|---|
| Raza y categoría | sin elegir |
| Características | **0** (los bonos son 0 por debajo de 1, `Principal!H11`) |
| Nivel | 1, y cuenta aunque no haya categoría (`Nivel_Total = SUM(S7:S16)`) |
| Arma al equipar | **Desarmado**, que es la primera de la tabla del manual |
| Armadura al añadir | sin elegir |
| Enemigo nuevo | todo a **0** |

Con todo a 0 la ficha no se rompe: da PV 20 (`20 + 0 + 0`), cansancio 0, Zeón 0 y ACT 0,
exactamente como la hoja.

## Puntos de Vida

```
PV = 20 + (CON × 10) + Bono_CON + (PV_categoría × nivel)
```

Se usa **la fórmula aritmética de la ficha** (`PDs!U188`), no la Tabla 4 del manual.
Coinciden en todo el rango salvo en **CON 1**, donde la tabla dice 5 y la fórmula 0.

`PDs!Z188 = U188 + V188 + W188 + X188`, donde `U188 = 20 + CON*10 + Bono_Con`.

Verificación Meirmeister: `20 + 9×10 + 10 + 15×1 = 135` ✔ (la ficha muestra 135).
Nótese el `×1`: el ajuste de nivel +1 del Jayán **no** cuenta aquí.

📖 La *Tabla 4: Puntos de Vida Base* del manual coincide con `tablasBase.valoresBase` en
todo el rango salvo en **CON 1**. Se sigue la ficha; la tabla queda disponible como
variable `pvBasePorCON` por si una mesa prefiere usarla.

## Cansancio

```
Cansancio = CON + modificadorCansancioRaza
```

`Principal!AS22 → AQ22 → AO22 = CON + HLOOKUP("Cansancio", Bonos_Raza_Base)`.

Verificación: `9 + 3 (Jayán) = 12` ✔.

> **Corrección importante:** el cansancio **no** sale de la 3.ª columna de la tabla
> `valoresBase`, como supuse en el primer análisis. Sale directamente de CON.

## Regeneración ✔

```
Regeneración = MIN(20, tablaRegen[CON] + modificadorRaza + 2/4/6 por Regeneración (1/2/3))
```

`Principal!J11`, `AO19`, `AQ19`. La tabla (`Tabla_Regen`, `Tablas!C38:I65`) da además lo que
se recupera a cada nivel; Lenta curación lo deja a la mitad (`Tablas!E40`).

## Movimiento ✔

```
Tipo de Movimiento = ENTRE(1, 10, AGI + 2 × Desplazamiento rápido − restricción)
```

`Principal!AQ20`, `Tablas!U58`. La restricción es la de la armadura (la calidad la rebaja un
punto por cada +5), +2 si la carga pasa del peso natural y +3 más si pasa del máximo
(`Principal!L16`). Por encima de 10 sólo con Inhumanidad (13) o Zen (20).

## Tamaño

```
Tamaño = MIN(tope, CONbase + FUEbase − (1 si Sexo = Mujer) + modificadorRaza + Tamaño no natural)
```

Tamaño no natural: el mayor de los positivos más el menor de los negativos, entre −5 y +5
(`Tablas!K319`, `Principal!AQ21`).

Tope: 22 normal, 24 para Jayán (y Turak con "Descomunales"), 45 para Criatura.
`Principal!K6`, `AO21`.

La CON y la FUE son las **base**, sin el modificador de la raza, que ya lleva el suyo de
Tamaño: Meirmeister es `8 + 10 + 5 (Jayán) = 23`. Con las finales, 9 y 12, daría 26 y se
quedaría en el tope. Contrastado con la hoja v8.7.0 en 29 personajes de diez razas
(`hojaV870.test.ts`).

## Presencia 📖

```
Presencia = PD totales ÷ 20
```

600 PD en nivel 1 → 30. **No** es un valor fijo por nivel: depende de los PD, lo que
importa para criaturas y para PD adicionales.

## Resistencias

```
Resistencia = TRUNC( (Presencia + Bono_CaracterísticaAsociada + modRaza + especiales) × factor )
```

- Presencia = PD ÷ 20 (30 en nivel 1).
- Característica asociada: RF→CON, RE→CON, RV→CON, RM→POD, RP→VOL.
- `factor` = 0.5 si el personaje tiene la desventaja correspondiente.

`Principal!J58`.

Verificación RF: `30 + 10 (Bono_CON) + 20 (Jayán) = 60` ✔.

## Turno / Iniciativa

📖 Turno base **20** para cualquier persona normal. Ejemplo del manual (Celia, guerrero
acróbata): `20 + 10 (Bono_DES) + 15 (Bono_AGI) + 20 (desarmada) + 10 (categoría) = 75`.

```
turnoBase   = 20 + ajustes raciales + ventajas (Reflejos rápidos: +25 / +45 / +60)
turnoNatural = turnoBase + Bono_AGI + Bono_DES + bonoTurnoCategoría + penalizadorNatural
turnoSinArma = turnoNatural + 20
```

`Principal!D24`, `D25`, `D26`, `D27`, `D28`, `D31`. El penalizador natural viene de la
armadura (`Combate!E16`) más penalizadores por exceso de peso.

Ajustes raciales, contrastados con la v8.7.0 (escenarios `turak`, `turak-descomunales`):

- **Turak: −20** siempre.
- **−10 más si es «Grande»**: sólo un Jayán, o un Turak con el rasgo *Descomunales*, con
  Tamaño de más de 22 (`Principal!L6`). Son también los únicos que llegan a Tamaño 24; los
  demás se quedan en 22 (`K6`).
- La hoja escribe además «−10 al Nephilim Turak», pero mirando si la *raza* es «Nephilim
  Turak», cosa que no puede pasar: en la hoja un Nephilim es un Humano con la casilla
  Nephilim puesta. Así que la hoja no se lo aplica nunca, y la aplicación tampoco.

Los **+20 «Sin arma»** son una constante de la hoja (`D28`). Al coger un arma se quitan
(`Combate!AW40`): por eso «Desarmado» puesto en un hueco de arma da 20 menos que el Turno
sin arma. Lo ha confirmado la propia hoja.

**Acciones por turno**: `VLOOKUP(Bono_DES + Bono_AGI, Tabla_NumAcciones)` (`Principal!J32`).

## Habilidades secundarias 📖 ✔ (contrastado con la hoja v8.7.0)

```
coste  = entre 1 y 3: el menor del propio de la habilidad y el de su campo,
         − 1 por Apto en campo, − 1 / − 2 por Apto en una materia (1) / (2)     PDs!J129, AL129
base   = TRUNC(PD ÷ coste)                                                    PDs!T129
bono   = MIN(Bono_Car × (1 + Bonificadores Naturales) + 10 × Habilidad Natural
             + 10 si Conocimiento de todas las materias, 100)                 PDs!U129
cat.   = bono de categoría × niveles + (10/20/30 por Aprendizaje innato (1/2/3)
         en esa habilidad + 5/10 por Apr. innato (2)/(3) del campo) × nivel   PDs!V129, Tablas!X281
total  = base + bono + cat. + Esp. + bonos de ventaja (Sentidos agudos…)
         − 30 si base < 5 y no hay Conocimiento de todas las materias
         + Mod_ATA (+ Mod_Fisico en las siete Atléticas)                        PDs!AA129
         + penalizador de la armadura                                          Principal!O22:Q73
```

- **El −30 no es «sin PD», es «menos de 5 de base»**: 6 PD a coste 2 dan 3 y siguen
  llevando el −30.
- **Nueve habilidades no se pueden ni intentar sin formación**: Ciencia, Historia,
  Medicina, Tasación, Valoración Mágica, Venenos, Baile, Forja y Música. La hoja enseña
  «-» (`PDs!AA147`) y la aplicación «—».
- **Valoración Mágica es de POD**, no de INT (`PDs!H157`).
- La hoja trae **51 secundarias**: las 46 del Core Exxet más Ley, Caligrafía ritual,
  Orfebrería, Confección y Confección de marionetas.
- **Bonificadores Naturales**: uno físico y uno anímico **por nivel** (dos con Bono natural
  incrementado, ninguno con Sin bonificador natural; `PDs!AA185`). Cada uno suma otra vez el
  bono de la característica, y se pueden apilar en la misma habilidad.
- **Habilidades Naturales**: cinco por nivel (`PDs!AA186`), +10 cada una.
- **Armadura**: el penalizador natural cae sobre Acrobacias, Atletismo, Trepar, Saltar,
  Proezas de Fuerza, Ocultarse y Baile. Nadar lo recibe **sin** la compensación del exceso
  de Llevar Armadura (`Principal!O25`) y Sigilo sólo puede compensar hasta la mitad
  (`O58`). El yelmo no da penalizador natural sino a la **percepción**: Advertir y Buscar
  (`O36`, `O37`).

Verificación Trepar (Meirmeister): `0 (sin PD) + 15 (Bono_AGI) − 30 (sin desarrollar)
− 20 (pen. armadura) = −35` ✔.

Verificación Acrobacias: `15 (30 PD ÷ coste 2) + 15 (Bono_AGI) + 10 (habilidad natural)
= 40` ✔.

## Límites en el reparto de PD 📖

- Cada categoría limita el gasto en **cada** campo primario (combate / mística / psíquica)
  al **50 % o 60 %** de los PD → **300 o 360 PD** en nivel 1.
- **Las secundarias y las especiales no tienen límite.**
- **Límite adicional que faltaba:** la **Proyección Mágica** y la **Psíquica** no pueden
  llevarse más de **la mitad** del límite del campo correspondiente. Un hechicero (límite
  300) puede gastar como máximo **180 PD** en nivel 1 y **30 PD** por nivel adicional.

## Índices de subida especiales 📖

- **Zeón** sube en **grupos de 5**: con coste 2, cada 2 PD dan **+5 Zeón**.
- **ACT** (Acumulación mágica) y las de **Ki** no son lineales: otorgan capacidades que se
  desarrollan aparte.

---

## Combate: las armas ✔ (contrastado con la hoja v8.7.0)

`tools/oraculo-hoja.py --armas` empuña en la hoja **871 combinaciones** —cada arma del
catálogo a una y a dos manos, con calidad 0 y +5; las de proyectiles con cada una de sus
municiones; las del Zodiaco con y sin su Ars Magnus; las Armas naturales de cada raza;
armas Enormes y Gigantes; el Ki que suma al arma— y `src/motor/hojaV870Armas.test.ts`
compara turno, ataque, defensa (y si es Parada o Esquiva), daño, conocimiento, críticos,
entereza, rotura y presencia. **Cuadran las 871.**

### Turno (`Combate!AW40`)

```
turnoArma = turnoNatural (sin los +20 de ir desarmado)
          + 20 si es un Escudo
          + calidad + turno de la tabla
          + −40 si es Enorme/Gigante y el Tamaño no llega
```

Con dos armas (`AW41`): si la segunda es un Escudo se suman los turnos; si es otra arma,
el menor de los dos, y −10 (o −20 si el turno del arma es negativo) si son la misma o del
mismo tipo.

### Ataque y defensa (`Combate!AW42:AW44`, `J29`, `K29`)

```
ataque  = HA + conocimiento + calidad + MIN(0, 10 × (FUE − FUE requerida − extra Enorme))
          + −10 a la Lanza y la Vara a una mano
parada  = HP + calidad + bono de Parada del arma + conocimiento + falta de FUE
esquiva = HE + bono de Esquiva del arma
defensa = la Parada si es mayor que la Esquiva; si no, la Esquiva
```

- **Conocimiento**: Conocida 0, Similar −20, Mixta −40, Distinta −60 (`Tablas!T578`).
- Las armas de **Virgo** no suman la calidad ni al ataque, ni a la parada, ni al daño.
- **«-» en la FUE requerida** quiere decir que así no se puede empuñar (el Arco largo a una
  mano): la hoja deja ataque y defensa a 0, y la aplicación avisa.
- Una **fila de munición** no tiene casilla de conocimiento: la hoja no le saca ni ataque
  ni defensa. En la aplicación la munición no sale en la lista de armas: va dentro de su
  arma de proyectiles.
- El bono de categoría y el de las tablas de armas de las artes marciales van topados
  juntos en +50 (`MIN(50, …)`). Las tablas de armas de artes marciales no están aún.

### Daño (`Combate!AW46`)

```
sin munición: FLOOR(daño × multEnorme, 5) + bono × (2 a dos manos) + 2 × calidad + extras
con munición: FLOOR((daño + dañoMunición) × multEnorme, 5)
              + (Fuerza del arma ? bono(Fuerza del arma + calidad/5) : bono)
              + 2 × calidadMunición + extras
extras = +10 Daño incrementado (Ki) + 10 Extensión del aura al arma
```

- **El bono no siempre es el de FUE** (`Tablas!Y`): Umbra y Mundus suman el de POD;
  Capricornius y Piscis, el de DES; las ballestas, el arcabuz, la pistola y las armas de
  asedio, el de **su propia Fuerza**; la Cerbatana, las municiones y varias del Zodiaco,
  ninguno (`atributoDano` en `data/reglas/armas.json`).
- Algunos daños **dependen del que empuña** (`danoFormula`): Katana de doble hoja
  `55 − bono FUE`, Kusari-Gama `40 − bono FUE`, Lazo `5 − 2 × bono FUE`, Aries
  `100 − bono FUE`, Mundus `80 − bono POD`, Umbra la Presencia, el Arco de balas
  `bono(FUE + 2) − bono FUE`; el Atlatl tira con FUE + 2.
- La munición de cada arma sale de `Tablas!AC801:AV824`.

Verificación Meirmeister (Hacha a dos manos, Enorme, FUE 12 → bono 20):
`FLOOR(100 × 1.5, 5) + 20 × 2 = 190` ✔.

### Entereza, rotura y presencia (`Combate!E31:G31`)

```
entereza = MAX(0, entereza + 2 × calidad + extra Enorme + 10 con Extensión del aura)
rotura   = rotura + 2 × calidad / 5 + extra Enorme + bono de la Tabla de Fuerza (FUE)
           + 5 con Extensión del aura + 5 con Ojos de la Muerte
presencia = presencia + 10 × calidad (no en Virgo ni Umbra; Ophiucos nunca)
```

Umbra rompe con su POD; Virgo, Libra y Umbra tienen la Presencia del personaje, Ophiucos
el doble.

### Armas naturales (`Tablas!E639:N639`)

No son una fila fija: dependen de la raza (o del Legado de Sangre «Armas Naturales», que
manda) y del Tamaño (`tablasBase.armasNaturales` y `tablasBase.creacionSeres`):

| | Daño | Críticos | Entereza / Rotura |
|---|---|---|---|
| Ebudan | 60 | FIL | 20 / 5 |
| Tuan Dalyr, Turak | 40 | Turak FIL | por Tamaño |
| Daimah | 30 | FIL / PEN | por Tamaño |
| Nephilim Turak | 30 | — (la hoja tiene «Nehpilim» mal escrito y no le pone FIL) | por Tamaño |
| Jayán | por Tamaño (40 Medio, 60 Grande…) | FIL / PEN | por Tamaño |
| Legado «Armas Naturales» | 40 | los elige el jugador | por Tamaño |
| Las demás | 0 («Armas naturales no disponibles») | — | por Tamaño |

### Armas del Zodiaco

Sin su Ars Magnus son **Distintas** (`Tablas!L797…`), diga lo que diga el jugador. Leo,
Taurus, Scorpio y Ophiucos piden además conocer otras armas (una espada y la pistola…):
eso la aplicación no lo puede comprobar —el conocimiento de cada arma lo marca el
jugador—, así que lo avisa (`requiereArmas`).

---

## Lo que en la hoja depende del personaje, y ya no se guarda como número

Al extraer los datos de la v8.7.0 se ha mirado, columna a columna, qué casillas de las
tablas son **fórmulas** que miran al personaje cargado. Leer su valor metía en el catálogo
los números de quien estuviera rellenado. Ahora:

- **Armas**: la columna *Atr. Daño* (`=Bono_Fue`) era el bono de quien estuviera; ahora es
  `atributoDano`. *Conocida* era su conocimiento; se ha quitado (lo marca el jugador). Los
  daños, fuerzas, roturas y presencias que dependen del personaje van como fórmula. La
  fila «Desarmado» no tiene turno: los +20 son del Turno sin arma (antes había un `turno: 20`
  puesto a mano para que cuadrara, y se ha quitado).
- **Ars Magnus**: los requisitos eran «NO»/«-» (si el personaje los cumplía); ahora son el
  texto de la fórmula («Ataque 200, Inhumanidad, DES 11»). **Ophiucos Sigma cuesta 80 PD**
  (−10 por cada Tabla de tipología que se conozca, mínimo 10); **Cáncer** y **Cáncer
  Magister** cuestan 10 menos con *Virgo: Instrumentos de cuerda*; el **Maestro en Armas**
  paga la mitad de todos y el **Tao** la de Kiai (`PDs!L81`). La aplicación aplica estos
  dos últimos.
- **Artes marciales**: el daño base es una fórmula (`20 + bono FUE`, `20 + 2 × bono POD`…) y
  los requisitos, texto (habilidades, Ataque/Defensa, grados previos).
- **Sheele**: las mejoras dicen «RF [Presencia×2 + bono de POD]» en vez de «RF 70».
- **Elan**: las descripciones dicen «[Elan/2]» en vez del número del personaje, y el
  requisito es el nombre del poder que hace falta, no 0/1.
- **Poderes de criatura**: el coste normal y una nota con la excepción (10 más para un
  Elemental; la Forma espectral, 25 para un No muerto Espectro).
- **Razas** (`src/motor/razas.ts`, contrastado con 9 escenarios de la hoja): el Duk'zarist
  cambia RF y RM según el sexo; el Vetala gana con el Éxtasis sanguíneo, de noche y bien
  alimentado; el Ebudan con el Sue'Aman; el Tuan Dalyr transformado y según la fase lunar;
  el Turak con sus rasgos de Cercanía con El Dragón, y sus escamas son una capa de armadura
  natural (TA 2, 3 con Escamas de metal; Nephilim Turak 1). La Armadura de energía del Ki
  (2 contra Energía, 4 la arcana) es otra capa.

---

## Qué sigue sin verificar

De la **ficha**, nada de lo que calcula: los números se comparan casilla a casilla con la hoja
v8.7.0 (ver [`AUDITORIA-HOJA-v8.7.0.md`](AUDITORIA-HOJA-v8.7.0.md), donde está también lo que
la hoja tiene y la aplicación no). De lo que se **tira en la mesa** quedan unos cuantos números
que no se han podido leer en una página del manual: están al final de
[`REGLAS-DE-MESA.md`](REGLAS-DE-MESA.md).

---

## Resolución de combate 📖

Lo que usa la pantalla de **Combate**. Core Exxet, cap. 9.

### Secuencia

```
Resultado del Asalto = (HA atacante + d100 abierto) − (defensa + d100 abierto)
```

**Si el Resultado es positivo → el ataque impacta:**

```
margen = Resultado − Absorción del defensor

si margen < 10   → sin daño (el golpe no penetra)
si margen ≥ 10   → daño% = FLOOR(margen ÷ 10) × 10 %
                   PV perdidos = dañoFinalDelArma × daño%
```

El porcentaje se aplica **al daño final del arma**, no al margen. La *Tabla 42* del manual
es sólo la multiplicación ya calculada; no hace falta implementarla como tabla.

Ejemplos del manual: margen 27 → 20 % de daño; margen 185 → 180 %.

**Si el Resultado es negativo → contraataque.** El defensor recupera la iniciativa y puede
devolver el golpe de inmediato (**Acción Respuesta**), siempre que aún le queden acciones
activas: no vale si ya fue puesto a la defensiva, si gastó sus acciones o si agotó sus
ataques. Lo devuelve con un bono de **la mitad de la diferencia**, de cinco en cinco y hasta
+150. **Si es cero, no pasa nada**: ni daño ni contraataque.

**Impactar pone al defensor a la defensiva**: pierde su acción activa de ese turno.

### Absorción

```
Absorción = 20 + (10 × TA correspondiente al tipo de daño)
```

TA 1 → 30 de absorción; TA 6 → 80. El tipo de TA que se usa depende del tipo de ataque
(FIL, CON, PEN, CAL, ELE, FRI, ENE), de ahí que la armadura tenga siete valores.

### Críticos

Un **crítico** se produce cuando **un único impacto hace perder la mitad de los PV
actuales** del objetivo. Es acumulativo: alguien con 180 PV recibe crítico con 90 de daño;
ya en 90 PV, le basta con 45 para el siguiente. Cuanto más dañado está un personaje, más
fácil es criticarlo. Su **nivel** es el daño más un d100, y quien lo recibe tira RF contra él:
lo que le falte dice lo grave que es.

### Cansancio

Cada punto de Cansancio gastado antes de tirar da **+15** a una acción física, con un máximo
de dos por asalto. Con Cansancio 0 el personaje sufre **−120 a la acción**.

> ⚠️ Aquí ponía que en un control de característica «baja un punto lo que salga en el dado».
> No cuadra con la regla —hay que sacar alto, así que gastar Cansancio **perjudicaría**— y no se
> ha encontrado de dónde salió. La aplicación no lo aplica. Si lo tienes delante en tu manual,
> dilo y se añade.

### Controles de característica 🔎

```
Resultado = característica + 1d10      contra 10, si nadie dice otra cosa
```

Un **10 en el dado cuenta como 13** y un **1 como −2**. Es lo que se tira al tocar una
característica en la ficha, y es también el Control de Poder de los Nodos y de la magia
natural. Las dos cifras son reglas de la mesa (`dadoCaracteristica`,
`dificultadCaracteristica`).

> Cómo se tira, los contraataques, los críticos y la iniciativa están en
> [`REGLAS-DE-MESA.md`](REGLAS-DE-MESA.md).

---

## Magia 📖 ✔

### La tabla 55 se usa tres veces

`tablasBase.valoresBase` (Tabla 55 del manual) se consulta con **índices distintos**:

| Columna | Índice | Da |
|---|---|---|
| `PV` | CON | Puntos de Vida base |
| `PV` | **POD** | **Zeón base** |
| `ACT` | **POD** | **base de Acumulación (ACT)** |

> **Corrección de datos:** la 3.ª columna estaba etiquetada como `cansancio`. **No lo es**
> — el Cansancio sale de `CON + raza`. Es la base de ACT según POD. Ya renombrada a `ACT`.

### Zeón

```
Zeón base     = valoresBase[POD].PV          (misma tabla que los PV, pero con POD)
Zeón comprado = 5 × TRUNC(PD ÷ coste)
Zeón total    = base + comprado + bonoCategoría×nivel + especiales
```

`PDs!W93`, `PDs!V93`. Verificación Meirmeister (POD 3): `valoresBase[3].PV = 40` ✔
(la ficha muestra Zeón 40).

> ⚠️ **Errata del manual.** El cap. 1 dice que el Zeón sube "en grupos de cinco" (coste 2 →
> 2 PD dan +5). El cap. 11 pone un ejemplo incompatible: "coste 1, gasta 10 PD →
> incrementará su máximo en **100** puntos", cuando con la regla de los grupos de cinco
> serían **50**. **La ficha implementa `5 × TRUNC(PD ÷ coste)`**, es decir la regla del
> cap. 1. Se sigue esa.

### ACT (Acumulación por Turno)

```
ACT base  = valoresBase[POD].ACT
ACT total = ACT base + TRUNC(PD ÷ coste) × ACT base + especiales
```

`PDs!W94`, `PDs!V94`. Cada punto comprado suma otra vez la base según POD, así que el
ACT escala con el Poder del personaje.

Existe además `tablasBase.acumulacionPorPOD` (multiplicador 1–4 según POD), usada en
la acumulación de Ki.

### Nivel de Magia

```
Nivel de Magia = TRUNC(PD ÷ coste) × 5
```

`PDs!V97`.

### Reglas de mesa 📖

- **Regeneración**: se recupera el **ACT final en puntos de Zeón cada día**.
- **Acumular**: se acumula el ACT por asalto. Al terminar un asalto en el que se lanzó
  algún conjuro, **se pierde todo el Zeón acumulado sin gastar, y 10 puntos más**.
- **Conjuro preparado**: se puede sostener tantos asaltos como el valor de **POD**. Si al
  final no se lanza, se pierden **10 puntos de Zeón**.
- **Proyección Mágica** marca también el **alcance máximo** de los conjuros.
- **+40** a la habilidad si se lanza sobre alguien con quien se está en **contacto físico**.
- Recomendación del manual: tener **Zeón ≈ 10 × ACT**.

---

## Psíquica 📖 ✔

Core Exxet, cap. 13.

### Potencial Psíquico

```
Potencial = tablaPotencialPsiquico[VOL] + bonoPorCVgastados + otros
```

`tablasBase.potencialPsiquico` (Tabla 68 del manual) va por **VOL**: 4 o menos → +0,
5 → +10, 6 → +20 … 10 → +60, 15 → +120, 20 → +220.

Verificación Meirmeister (VOL 6): **+20** ✔ (la ficha muestra 20).
Celda `Psíquicos!H11`.

### Uso de un poder

```
d100 abierto + Potencial Psíquico  vs  dificultad del poder
```

Se admiten **tiradas abiertas y pifias**; en una pifia, el nivel de pifia se **resta** del
resultado. El grado de dificultad alcanzado determina qué efecto se consigue: cada poder
tiene una tabla de efectos por dificultad (RUT / FAC / MED / DIF / MDF / ABS / CIM / IMP /
INH / ZEN), que es justo lo que guarda `data/reglas/poderesPsiquicos.json`.

### CV (Cargas Vitales)

Los CV son el recurso del psíquico. Usos:

- **Dominar un poder**: cuesta **1 CV permanente**. Para dominar uno de nivel 2 hay que
  tener antes uno de nivel 1, y así sucesivamente.
- **Mejorar el potencial**: **+20 por CV libre**, máximo **5 CV** (+100), declarado antes
  de tirar.
- **Eliminar la fatiga**: **1 CV** declarado antes de tirar evita perder Cansancio ese
  asalto, sin importar el nivel de fracaso.
- **Adquirir innatos**: mantener un poder de forma pasiva, sin volver a tirar. El innato se
  mantiene a la dificultad **natural** del potencial (sin la tirada ni bonos temporales):
  con +60 se mantiene en Fácil; con +120, en Difícil.

`tablasBase.potencialPorCV` (Tabla 70) da el bono por CV **acumulados**: 1 CV → +10,
3 → +20, 6 → +30, 10 → +40, 15 → +50 … 55 → +100.

### Fatiga psíquica

Al fracasar (cuando el resultado cae en una casilla marcada *Fatiga N*), el personaje
pierde **N CV libres**. Si se queda sin CV libres, pasa a perder **Cansancio**, hasta caer
inconsciente o descansar. **Afecta incluso a seres infatigables.**

### Proyección Psíquica

Equivalente psíquico de la Proyección Mágica: mide el control sobre el poder, no la
puntería. Se usa para atacar y defender. Las disciplinas **Telepatía** y **Sentiente** no
la requieren, pero si no alcanzan ni el 10 %, el objetivo obtiene **+60 a su RP**.

`disciplinasPsiquicas.json` guarda los modificadores de entorno por disciplina
(Piroquinesis, Crioquinesis, Electromagnetismo, contacto físico…).

---

## Experiencia 📖

Cap. 15. El reparto de PX es **discrecional del Director de Juego**, no una fórmula:
se premian las acciones difíciles y relevantes con **1–5 puntos** según la dificultad
para *ese* personaje y la importancia de la escena. Una acción que el personaje supera sin
esfuerzo no da experiencia.

Implicación para la app: la gestión de campaña debe permitir **asignar PX a mano**, no
calcularlos.

---

## Lo que sigue pendiente

Ya no hay nada bloqueado por falta de manual. Del Core Exxet quedan sin volcar la **Creación de
Seres** (cap. 26) y el **bestiario** (cap. 27); las 90 criaturas que hay son de «Los que
Caminaron con Nosotros». Lo que la hoja de la comunidad tiene y la aplicación no —raíces
culturales, especialidades, lenguas, Tablas de armas…— está en
[`AUDITORIA-HOJA-v8.7.0.md`](AUDITORIA-HOJA-v8.7.0.md).

---

## Bonos especiales: entrada, no cálculo

La columna «Esp.» de la ficha original **no se deriva de ninguna regla**: son valores que
el jugador escribe a mano con lo que le dan raza, ventajas, Elan o poderes. Intentar
inferirlos del texto de las capacidades raciales sería adivinar.

Se modelan como `bonosEspeciales` del personaje, un campo editable por habilidad. Aplica
tanto a las secundarias como a las primarias de combate (por ejemplo, la ventaja «Uso de
armadura (1)» da +5 por nivel a Llevar Armadura: así se llega a los 50 de la ficha).

## Lo que la aplicación NO debe decidir

Requisito explícito del usuario, y coherente con el manual: en un juego de rol buena parte
de lo que ocurre se interpreta, no se calcula.

- **Experiencia**: el cap. 15 deja el reparto a criterio del Director. Se asigna a mano.
- **Trasfondo y personalidad**: texto libre, sin validación.
- **Notas de sesión**: diario de campaña, escrito por la mesa.
- **Mapas, PNJs y enemigos**: se guardan como imágenes en la galería, sin ficha obligatoria.
- **Todo valor derivado** admite sobrescritura manual conservando el calculado.
- **Los límites avisan**, nunca impiden.

## Efectos de ventajas y desventajas ✔

Los valores **no están inventados**. La ficha codifica cada ventaja como un coeficiente
multiplicado por su casilla de «adquirido», así que se han extraído barriendo las fórmulas
del libro en busca de referencias a `Tablas!G###` dentro del rango de la tabla de ventajas:

| Fórmula de la ficha | Se traduce en |
|---|---|
| `Principal!D24` contiene `25*G315` | Reflejos rápidos (1) = **+25 al turno** |
| `Principal!J58` contiene `G267*25` | Res. física excepcional (1) = **+25 a RF/RE/RV** |
| `PDs!V188` contiene `10*G356` | Difícil de matar (1) = **+10 PV por nivel** |
| `PDs!W28` contiene `5*G368` | Uso de armadura (1) = **+5 a Llevar Armadura por nivel** |
| `PDs!X25` contiene `5*Nivel*G364`, con `MIN(50,…)` | Sentido del combate: Ataque, **tope 50** |
| `Principal!J58` acaba en `*IF(G514>0,0.5,1)` | Debilidad física = **RF a la mitad** |

**109 ventajas** tienen efecto mecánico detectable en la hoja. Están implementadas en
`src/motor/efectos.ts` las que se pueden automatizar sin ambigüedad; el resto llevan una
**nota** que aparece en la ficha como recordatorio (por ejemplo, Al límite: «con un cuarto de
los PV o menos, +20 a toda acción»).

Las que no tienen efecto registrado siguen pudiendo elegirse, y la ficha **avisa** de que
esas hay que aplicarlas a mano.

## Multiclase ✔ ⚠️

### Los PD no son 600 por nivel

```
PD disponibles = 500 + 100 × nivel
```

`PDs!T7` de la ficha: `IF(S7>0, 500 + 100*S7, 400)`. Es decir **600 al crear el personaje
en nivel 1, y +100 por cada nivel** que suba.

> ⚠️ **Corrección.** El motor calculaba `nivel × 600`, que en nivel 2 daba 1200 en vez de
> 700. Encaja con el manual: un hechicero puede gastar 180 PD en Proyección en nivel 1
> (600 × 0,6 ÷ 2) y **30 más por nivel** (700 × 0,6 ÷ 2 = 210).

### Coste de cambiar de categoría

`PDs!Y7`. Se paga en PD y se descuenta de los disponibles:

| Situación | Coste |
|---|---|
| Alguna categoría es **Novel**, o comparten **arquetipo combinado** | **20 PD** |
| Comparten uno de sus **dos arquetipos** (dos «Sin» no cuentan) | **40 PD** |
| No tienen nada en común | **60 PD** |

La ventaja **Versátil** deja el coste **a la mitad**.

Además, `PDs!AI13` exige **al menos 2 niveles** en una categoría antes de volver a cambiar,
salvo con Versátil. Hasta cinco categorías por personaje.

Cada categoría aporta sus bonos **por los niveles hechos en ella**, y la categoría actual
—la última con niveles— es la que manda para costes y límites.

## Los Dominios del Ki

Base en el Core Exxet, capítulo 10; ampliación en **Dominus Exxet**. Todo lo de abajo está
contrastado con las fórmulas de la hoja `Ki` y de `PDs`, y con los ejemplos del manual.

### Puntos de Ki 📖 ✔

`PDs!W30`: `=AGI + IF(AGI-10>0, AGI-10, 0)`. Cada punto hasta 10 da **1** de Ki y cada
punto por encima de 10 da **2**. Sólo cuentan las seis características acumulables: **AGI,
CON, DES, FUE, POD y VOL** (fuera INT y PER).

Verificado con el ejemplo de Celia del Core: 5 + 9 + 10 + 5 + 6 + 4 = **39**. Y con el que
da el propio manual para el doble: DES 13 → **16**.

La **Reserva de Ki** es la suma. Con la ventaja **Poder innato** (Dominus Exxet) pasa a ser
seis veces el Ki del Poder más lo comprado con PD — `Ki!F24` —, y esa ventaja **exige** la
regla opcional de Unificación. Ryo tiene 51 por suma y **60** por Poder innato.

### Acumulación de Ki 📖 ✔

Tabla 53, indexada por el valor de **cualquiera** de las seis características (en el JSON
se llamaba `acumulacionPorPOD` por error; ahora es `acumulacionKi`):

| Característica | Acumulación base |
|---|---|
| 1 a 9 | 1 |
| 10 a 12 | 2 |
| 13 a 15 | 3 |
| 16 o más | 4 |

Una característica a **0 da 0**, no 1: `IF(AGI=0, 0, VLOOKUP(...))`.

`PDs!AA36` da el total: `MAX(0, base + comprada + especial + IF(Mod_ATA<0, MIN(0,
TRUNC(Mod_ATA/20,0)), 0))`. `Mod_ATA` (`Combate!AD15`) es el modificador **a toda acción**:
cansancio, Endeble y lo anotado a mano. **La armadura no cuenta**, ni el penalizador natural
ni el de no llegar al requerimiento (que es `Mod_Fisico`, otra casilla). Antes la aplicación
restaba este último: lo desmintió la v8.7.0 con un personaje de 35 por debajo del
requerimiento y la acumulación entera.

Si el personaje hace cualquier otra cosa durante el asalto, la Acumulación se reduce **a la
mitad redondeando hacia arriba** (`CEILING`, `Ki!E12`). La ventaja **Acumulación plena** lo
evita.

### Conocimiento Marcial 📖 ✔

`PDs!AA42` = CM de la categoría **× los niveles hechos en ella** + CM de las artes
marciales dominadas + Maestro marcial (40 / 80 / 120) + lo comprado con PD.

Comprarlo cuesta **5 PD por cada 5 CM**, sea cual sea la categoría, y no se puede meter en
CM más de **una décima parte** de los PD totales. Ese gasto entra además dentro del límite
de habilidades de combate.

Verificado: Christopher (Mentalista, nivel 11) tiene 10 × 11 = **110**; Ryo (Tecnicista,
nivel 1) tiene 50 + 10 de artes marciales = **60**.

### Detección y Ocultación del Ki 📖 ✔

Son habilidades secundarias especiales, y **sólo existen si se ha desarrollado la habilidad
del Ki correspondiente**.

- Detección = `truncar((CM total + Advertir) / 2)` + especiales + 10 × nivel con
  **Percepción del Ki**. Ejemplo de Celia: (120 + 60) / 2 = **90**.
- Ocultación = `truncar((CM total + Ocultarse) / 2)` + especiales + 10 × nivel con
  **Ki imperceptible** + **50 si es D'Anjayni** (30 si Nephilim D'Anjayni).

### Consecuencias de acumular

Dominus Exxet, cap. 1. Si el asalto acaba sin descargar la energía, se pierde Ki:

| Acumulado | Se pierde | Qué pasa |
|---|---|---|
| 20 | 1 | El aura se vuelve visible para todos |
| 40 | 5 | Temblores, piedras flotando, viento fuerte |
| 80 | 10 | Tormentas y rayos; la tierra se agrieta |
| 120+ | la mitad | Lo decide el Director |

Se recuperan **6 puntos por hora** (uno por característica), el doble meditando. La ventaja
**Recuperación de Ki** lo sube a 1 por minuto / 30 s / 6 s según su nivel. Con **10 o menos**
de Ki se pierde 1 de Cansancio cada cinco minutos; con **0**, cada cinco asaltos.

### Límites

Los siete del manual coinciden **exactamente** con los que ya venían del Excel (`Tablas!
C1065:M1071`). Sólo se puede tener uno, salvo con la ventaja **Límite dual**, y hacen falta
**Natura 10 o más**.

### Creación de Técnicas 📖 ✔

Dominus Exxet, cap. 5. Una Técnica es **un** Efecto Primario y los Secundarios que quepan.

| Nivel | CM mínimo | CM máximo | Máx. desventajas |
|---|---|---|---|
| 1 (Básica) | 20 | 50 | 1 |
| 2 (Mayor) | 40 | 100 | 2 |
| 3 (Arcana) | 60 | 200 | 3 |

- El **Primario** siempre cuesta menos Ki que el mismo efecto como Secundario.
- Si los Efectos suman **menos** del mínimo del nivel, la Técnica **cuesta el mínimo**.
- Cada Efecto tiene una característica natural y otras opcionales con **recargo**: usar una
  opcional suma su recargo al coste en Ki del Efecto.
- **Árbol**: para una de nivel 2 hacen falta **dos** de nivel 1; para una Arcana, **dos** de
  nivel 2. La ventaja **Técnicas desvinculadas** se lo salta.
- **Mantenida**: +10 / +20 / +30 CM según el nivel, más el Ki de la columna `Mant.`, que
  hay que volver a pagar cada asalto.
- **Sostenida** (sólo niveles 2 y 3): Menor 5 asaltos, Mayor 20. Cuesta +40/+60 CM en
  nivel 2 y +60/+90 en nivel 3, y **sólo admite Efectos de nivel inferior al suyo**. No se
  mezcla con Mantenida.
- **Alterar el coste**: cada punto de Ki que se rebaje cuesta **10 CM** (máximo 5 puntos,
  nunca por debajo de la mitad del coste base redondeando hacia arriba, y hace falta que la
  Técnica se apoye en **tres características distintas**). Al revés, se descuentan hasta
  **20 CM** a razón de 2 puntos de Ki por cada 5.

Verificado con el ejemplo paso a paso del manual: Habilidad de Ataque +125 (Primario) +
Ataque a Distancia 100 m + Apuntar −100 dan **70 CM**, y al pasar los 18 de Destreza a
Fuerza y Agilidad (+2 cada una) se convierten en 22, quedando **AGI 12, FUE 10, DES 9 y
POD 8**. Y con el de las Sostenidas: +100 al Daño en una Mayor sostenida 5 asaltos = 30 + 40
= **70 CM**.

> ⚠️ **Errata del manual.** El ejemplo de «Mantener las Técnicas» dice que un +50 al Daño
> cuesta *«5 puntos de Ki y 15 de CM»* y saca 7 tras sumar el mantenimiento. Pero la tabla
> de Aumento de Daño del mismo capítulo da **Primario 4**, Secundario 6, CM 15 y Mant. 2.
> Se sigue **la tabla**, que es además lo que implementa la ficha: el coste es 6, no 7. El
> CM sí coincide (15 + 10 = 25).

### Legados de Sangre

Dominus Exxet, cap. 6. Se compran con **Puntos de Creación**, como una ventaja, pero
además dan **+1 al ajuste de nivel** — uno solo, por muchos Legados que se tengan. No suben
los bonos: encarecen la experiencia, igual que el ajuste racial. No se pueden coger al subir
de nivel, ni con la regla opcional de Liberalización de Puntos de Creación.

Son 16, con coste 1 salvo Ojos de la Muerte, Ojos del Destino y Devorador de Existencia,
que valen 2, y Sangre de las Grandes Bestias, que admite 1, 2 o 3 (40, 80 o 120 PD de
Poderes de Criatura como si tuviera Gnosis 5). Cuando el coste es un rango la ficha cobra el
**mínimo** y el resto lo decide el jugador.

> `data/reglas/legadosSangre.json` está **escrito a mano**, no extraído. El capítulo va a
> dos columnas y el texto que sale del PDF las entrelaza: automatizarlo obligaba a inventar
> nombres y costes, que es justo lo que no se debe hacer.

### Sellos de Invocación 📖 ✔

Dominus Exxet, cap. 8. Convocar criaturas con Ki, sin tocar Convocar, Dominación, Atar ni
Desconvocar. Los cinco Sellos salen de los elementos del Samsara de Varja:

| Sello | Elemento | Atrae a |
|---|---|---|
| Aire | Aire | Seres muy veloces, criaturas voladoras, entes etéreos |
| Agua | Agua | Criaturas marinas, seres de gran fuerza, entidades muy hermosas |
| Fuego | Fuego y Luz | Entidades puras, criaturas violentas, seres de comportamiento extremo |
| Metal | Tierra | Lo sólido y lo material, todo lo ajeno al mundo místico |
| Madera | Oscuridad | Seres de la naturaleza, seres espirituales, entidades mágicas |

- **Dominarlos** cuesta **30 CM** el Menor y **60 CM** el Mayor. Para el Mayor de un
  elemento hace falta antes su Menor. *Verificado con el ejemplo de Takanosuke: Madera
  Menor + Madera Mayor + Fuego Menor = **120 CM**.*
- **Ejecutarlos** cuesta **5 puntos de Ki** el Menor y **15** el Mayor.
- Un Sello **Mayor vale por cinco Menores** de su elemento a la hora de llamar a un ser,
  pero sale más barato en Ki: la Asagiri pide 5 Menores de Madera (25 de Ki) o 1 Mayor (15).
- Sin poder gesticular con las manos, las Acumulaciones bajan **a la mitad** redondeando
  hacia arriba. La ventaja **Inutilidad Gestual** lo evita.

**Control de Invocación**: D100 contra **10 por cada nivel** en que la criatura te supere.
Las de nivel igual o inferior vienen solas, salvo Pifia. Los Sellos de refuerzo suman **+5**
(Menor) y **+25** (Mayor). Admite Abiertos y Pifias.

*Verificado con el ejemplo del elemental oscuro: Sombra de nivel 3 contra criatura de nivel
7 → dificultad 40, menos 30 de refuerzo (un Menor y un Mayor) = hay que sacar **10**.*

Con la ventaja **Sellos magistrales** se cuenta como de **dos niveles más** para este control.

**Pacto de Sangre** (la invocación inicial): la dificultad sube **30** —como si la criatura
fuese tres niveles más— y el coste en Ki de los Sellos se **dobla**. *Verificado: nivel 2
contra demonio de nivel 6 → 70.*

**Tabla 25, fracaso al invocar:**

| Nivel de fracaso | Consecuencia |
|---|---|
| 0 a −20 | Falla y pierdes el Ki invertido |
| −21 a −50 | Además se rompe el Pacto de Sangre con esa criatura |
| −51 a −100 | Además pierdes el doble de Ki y la mitad de tu Cansancio total |
| −101 o peor | Pierdes la consciencia y todo tu Ki |

> El manual escribe los dos tramos centrales como «Entre -21 y -50» y «Entre -50 y -100»,
> de modo que el **−50 cae en los dos**. Aquí se cierra en −51 para que no haya ambigüedad.

**Mantener** a la criatura cuesta **1 punto de Ki por asalto**, o **2** si es de nivel 10 o
más. Es automático, sin acumular. **Retrasar** una invocación ya preparada cuesta tantos
puntos de Ki como Sellos lleve. Invocar tiene **Turno +20**, el mismo que atacar desarmado.

**Qué se puede invocar**: sólo Seres Entre Mundos y Espíritus. Ni Seres Naturales, ni
construidos (golems, marionetas tecnomágicas), ni no muertos. Las criaturas con **Gnosis 35
o más** son inmunes, salvo que quieran venir o que tu Gnosis sea mayor.

> Si la criatura **acepta** el Pacto no lo decide la aplicación. El manual dice que vale
> cualquier cosa, «desde llegar a un acuerdo con ella hasta forzarla violentamente».

## Los que Caminaron con Nosotros

El primer suplemento que llega **como paquete aparte**, en vez de venir ya mezclado en la
ficha de Excel. Vive en `data/los-que-caminaron/` y se activa por campaña desde la pestaña
de Campañas, donde ahora hay un interruptor por manual (antes la lista era sólo de lectura).
Es el que de verdad ejercita la combinación de paquetes que se diseñó desde el principio.

### Apéndice II: Sellos por criatura ✔

**99 criaturas** con su nivel, su Gnosis y los Sellos que piden. Completa los Sellos del
Dominus, que dicen **cómo** se invoca pero no **qué** pide cada ser. En la mesa se elige la
criatura de una lista y la calculadora rellena el nivel y avisa si no es invocable.

De las 99, **61 responden a los Sellos**. Las demás llevan el motivo donde irían: `Natural`
(14), `No Muerto` (8), `Creación Mágica` (6), `Creación` (5) y `NA` (5).

> El apéndice está maquetado **a dos columnas**. Sin `pdftotext -layout` los nombres, los
> niveles y los Sellos salen entrelazados y el resultado es inservible. `tools/extraer-sellos-criaturas.py`
> lo extrae y avisa de criaturas repetidas o de Sellos sospechosamente largos —fue ese
> aviso el que detectó que dos filas se estaban contando dos veces—. Sólo **una** fila se
> transcribe a mano: la de los Gusanos de las Profundidades, cuyo nombre ocupa dos líneas.

### El bestiario ✔

**90 criaturas** con su ficha completa, del Elemental Menor (nivel 0) a los tres seres de
nivel 16. Se cargan como colección `bestiario` del paquete, y desde la pestaña Bestiario se
trae cualquiera a la campaña con un desplegable.

La ficha del manual es **mucho más rica** que la ficha reducida de la mesa, así que la
traducción (`src/motor/bestiario.ts`) es deliberadamente conservadora:

| Campo de mesa | De dónde sale |
|---|---|
| PV, Turno, Ataque, Daño | **primer número** del campo del manual |
| Defensa | primer número, salvo si pone `Acumulación` → 0 |
| Tipo de defensa | `Esquiva` si el manual lo dice; si no, `Parada` |
| Tipo de daño | el crítico entre paréntesis: `130 Tentáculos (Con)` → CON |
| TA | `Natural 6` → 6 contra **todo**, Energía incluida |
| Tipo | `Nivel N · <clase>` |
| Notas | **todo lo demás, literal y sin resumir** |

El manual escribe estos campos en texto libre —«175 Tentáculos (Especial), 200 Vaciar
mente», «3.000 (Especial)»— y el número suelto pierde información siempre. Por eso las notas
recogen los campos **enteros**, incluidos ataque, defensa, daño y TA ya resumidos arriba: la
ficha sirve para tirar rápido y las notas para no perder nada. Los miles con punto se leen
como tales (`3.000` → 3000, no 3).

De las 90, **74** traen características y resistencias completas; el resto son criaturas que
el manual describe sin ellas (elementales, creaciones). Ninguna se queda sin nombre ni sin
nivel, no hay repetidos, y las 90 se traducen a ficha de mesa sin romperse.

> El bestiario ocupa cuatro capítulos maquetados a una columna, así que aquí toca
> `pdftotext` en orden de flujo, **no** `-layout`. El extractor tuvo que aprender a
> distinguir el nombre de una criatura de una línea de estadísticas: dos reglas —una línea
> con muchas palabras de una sola letra es texto espaciado del maquetador, y un nombre nunca
> empieza en minúscula— pasaron de dejar 3 criaturas a dejar 90 cuando se corrigieron. La
> primera versión de esas reglas era demasiado agresiva (`(?:\S\s){4,}` casa con casi
> cualquier línea) y la segunda estaba dentro de una expresión con `re.I`, que anula un
> `[a-z]`. Las técnicas propias de cada criatura se detectan por su cabecera `Nivel:` + `CM:`
> y no se confunden con criaturas nuevas.

### Poderes de criatura nuevos ✔

Capítulo 3. **85 opciones** repartidas en 26 poderes, cada opción como entrada propia de la
colección `poderesCriatura` —«Escudo (Rodela)», «Escudo (Escudo Místico Irrompible)»—, que
es como ya estaban las del Core.

Seis nombres coinciden con poderes del Core: **Carga Natural, Crítico Automático, Estilo
Defensivo, Impactos de Fuerza, Inmunidad Crítica y Mente Sistemática**. Son repeticiones
literales —mismo coste y mismo Gnosis—, así que la fusión de paquetes sustituye una entrada
por otra idéntica y no se pierde nada. Hay una prueba que lo comprueba en vez de darlo por
hecho: si un suplemento futuro repitiera un nombre con valores distintos, se enteraría.

> El capítulo va **a dos columnas**, y ahí `pdftotext -layout` no vale: mezcla las filas de
> una tabla con la prosa de al lado. `tools/extraer-poderes-lqc.py` recorta cada columna por
> separado con `-x/-W`. Aun así el recorte deja pasar restos de la columna vecina al
> principio de la línea, y esos restos rompieron la primera versión: un título precedido de
> un resto ya no parecía ir «después de una línea en blanco», y sus opciones se colgaban del
> poder anterior —«Escudo» llegó a tener 13 opciones en vez de 8—. La detección se cambió a
> la firma propia del encabezado: **un título corto seguido de un párrafo sangrado y largo**.
> El extractor contrasta tres recuentos contra el manual y avisa si vuelven a descuadrar.

### Las Razas Perdidas 📖

Capítulo 2. Transcritas a mano, como los Legados. Sólo se cargan en la ficha los
modificadores **permanentes**; los condicionales se describen para aplicarlos en mesa,
porque dependen de la situación.

| Raza | Permanentes | Natura | Aj. nivel |
|---|---|---|---|
| **Devah** | INT/VOL/POD +1, FUE −1, CON −2, Tamaño +2, RF/RE −10 | 5 | +2 |
| **Vetala** | ninguno: todos sus bonos son condicionales | 5 | +2 |
| **Tuan Dalyr** | PER +1 | 0 | +2 |
| **Nephilim Devah** | — | ⚠ | ⚠ |
| **Nephilim Vetala** | RE −20 | ⚠ | ⚠ |

> ⚠ El manual **no repite** la Natura Base ni el Modificador de Nivel en las secciones
> Nephilim, así que no se ponen: inventarlos sería justo lo que no toca. Quien los tenga
> puede rellenarlos desde Contenido propio.

Ejemplos de bonos condicionales que quedan descritos pero no se aplican solos: el Vetala
suma +1 a FUE y POD **de noche** y +10 a Toda Acción tras beber sangre; el Tuan Dalyr aplica
−2 a INT y VOL **mientras está transformado**, y en su noche de ocaso pierde todas sus
ventajas raciales.

## Arcana Exxet

**Los conjuros y los poderes psíquicos del Arcana ya venían en el Excel.** Las 14 sub-vías
del capítulo 4 (Caos, Guerra, Literae, Muerte, Musical, Nobleza, Paz, Pecado, Conocimiento,
Sangre, Sueños, Tiempo, Umbral y Vacío) están entre los 640 conjuros, y las cinco
disciplinas psíquicas nuevas del capítulo 8 (Causalidad, Electromagnetismo, Teletransporte,
Luz e Hipersensibilidad) entre las trece extraídas.

### Nivel de Magia 📖 ✔

Cuesta **5 PD**, iguales para todas las categorías: la tabla de categorías no trae columna
para él y `PDs!L97:T97` vale 5 en las cinco columnas. Lo comprado es
`truncar(pd / 5) × 5` (`PDs!V97`).

> ⚠️ La ficha suma además un Nivel de Magia **innato** (`PDs!W97`, un `VLOOKUP` sobre
> `Principal!AQ15`) que Mogunbun tiene en 50 y Christopher en 40 sin haber invertido un solo
> PD, más el que da una ventaja por nivel (`PDs!X97`). Eso **todavía no se deriva**: quien lo
> tenga, que sobrescriba el valor a mano, como cualquier otro derivado.

### Metamagia: el Arcana Shepirah 📖 ✔

Arcana Exxet, cap. 3. El árbol tiene **68 esferas**. Cada una lleva dos números, y en el
manual se dibujan distintos:

- El **rojo, encima** de la esfera: el **nivel de personaje** que hace falta. Lo confirma la
  fórmula del rótulo, `=IF(AND($T$12, PDs!$R$17 >= Metamagia!E28), "", "Nv " & E28)`, donde
  `PDs!R17 = SUM(S7:S16)` es el nivel total.
- El **de dentro** de la esfera: lo que cuesta en puntos de **Nivel de Magia**.

El Requerimiento de Nivel **no se salta** aunque sobren puntos de Nivel de Magia.

La misma habilidad aparece en varias posiciones del árbol con requisitos y costes distintos
—«Precisión mística» está en nivel 2 por 5 y en nivel 6 por 10—, así que lo que identifica
una esfera es su **posición**, no su nombre.

> Lo que **no** se ha podido sacar son las **líneas que unen unas esferas con otras**. La
> hoja las dibuja como bordes, no como datos. La regla de empezar en una esfera sin
> requisito y moverse sólo a las conectadas se queda para la mesa; la ficha comprueba el
> nivel y el gasto, que es lo que sí puede verificar.

### Sheele: Espíritus del Alma

Arcana Exxet, cap. 7. Extraídos del Excel: los **ocho tipos** (Aire/Haley, Agua/Corale,
Fuego/Faren, Tierra/Emerald, Luz/Shina, Oscuridad/Xianne, Naturaleza/Quinn, Ilusión/Mesmeria)
con sus características y habilidades de partida, las **95 mejoras** —las de Esotéricas,
Forma de Alma, Magia y Potenciación valen para cualquiera; las demás sólo para su elemento—
y la tabla de **Potenciación Mística** (Controlar 0-400 → Zeón máximo 20-100).

Por ahora son datos consultables y personalizables; falta el editor de Sheele en la ficha.

### Invocaciones ✔

Capítulo 5. **69 entradas**: 29 seres —Aeones y Grandes Bestias— de los que 15 tienen
varios poderes que se invocan por separado, y esos poderes son entradas propias colgadas de
su madre por un campo `parteDe`. Repartidas en Poderes Menores (11), Poderes Intermedios
(16), Grandes Potencias (6), la Trinidad de las Bestias (9) y las Bestias Cardinales (27).

Cada una lleva los siete campos que el propio manual promete en su introducción —Pacto,
Dificultad, Coste, H. Ataque, H. Defensa, Efecto, Duración y Apariencia habitual— más la
Acción (Activa/Pasiva), que el manual usa en todas las fichas aunque no la anuncie.

Los valores van como **texto, no como número**, y a propósito: la Habilidad de Ataque de la
Naaga es `160+` —el `+` significa que crece con el poder del invocador— y la dificultad de
un ser con varios poderes es `280 (invocación inicial)`. Convertirlos a número perdería
justo lo que hace falta saber en mesa.

> Los seres con varios poderes tienen entrada madre aunque por sí sola no haga nada: es
> donde viven el pacto, la apariencia y el coste de establecer el vínculo, que son comunes.

También se recoge la **Tabla 11 (Pandora)**, de estados aleatorios.

> ⚠ **Errata del manual**: la Tabla 11 imprime `36-30` en la sexta fila. Es un evidente
> `26-30`, porque `36-40` aparece dos filas más abajo. Se corrige y queda anotado en el
> propio JSON.

> ⚠ **Defecto del escaneo**: la página 68 está cortada por el margen derecho y se pierden
> las últimas letras de cada línea de la columna derecha (Genbu). Todos los **valores
> numéricos están completos**; la prosa se ha reconstruido sólo donde la palabra cortada no
> admitía otra lectura, y queda avisado en el campo `notas` de la propia entrada.

### Encarnaciones ✔

Capítulo 6. **Las 15** del manual, cada una con sus tres grados de afinidad —Menor,
Intermedia y Real— y su tabla de Modificadores de Invocación.

Es lo único de estos dos capítulos que de verdad **se calcula**, así que tiene motor y
calculadora. La dificultad del Control de Invocación sale de sumar:

| Término | De dónde |
|---|---|
| Dificultad base | del grado de afinidad que se pretende |
| Rasgos del invocador | tabla de Modificadores de esa encarnación |
| Tiempo de sincronización | **Tabla 12** (5 asaltos −50 … una hora +120) |
| +50 si no la conoce bien | regla del capítulo, casilla que marca el Director |

El **signo de los rasgos está invertido** respecto a como los imprime el manual, y conviene
saberlo: el manual escribe «Ser mujer +10» y «Oprimir a la gente −100», y dice que *cuantos
más rasgos tengan en común, más fácil le resultará entrar en sincronización*. Los rasgos
afines son los de signo positivo, luego un `+10` **resta** 10 a la dificultad. El manual no
lo explicita; esta es la lectura que hace la aplicación, y está aislada en una función con
su propio comentario para que una mesa que lo lea de otro modo pueda cambiarlo.

El **requisito de nivel avisa pero no bloquea**, igual que el resto de límites. La prueba
reproduce el ejemplo del propio manual: *«Evangeline, invocadora de nivel 4, podría tratar
de invocar a Linx Kazte Hex en afinidad menor, ya que el nivel requerido de esta es 4, pero
no en grado intermedio o real, ya que requiere 8 y 12»*.

### Teoremas de Magia ✔

Capítulo 2. Un Teorema es una forma alternativa de formular la magia, y la regla que lo
ordena todo es que **un personaje sólo puede usar uno**: puede conocer los demás, pero no
beneficiarse de sus reglas especiales. Por eso en la ficha es un campo, no una lista.

El sistema del manual básico **es** uno de los cinco, no «lo normal» frente al resto: el
manual dice literalmente que *«el propio sistema básico no es sino el teorema más extendido
y usado, pero no por ello el único»*.

| Teorema | Qué gana | Qué pierde |
|---|---|---|
| **Onmyodo** | Los Ofuda aportan su Zeon y saltan el límite de ACT; los mantenidos cuestan la mitad | Sin Ofuda, sólo Grado Base y al doble de coste |
| **Vodoun** | Los Vínculos suben la RM del conjuro, o le alcanzan sin Proyección Mágica | Los conjuros de Ataque hacen **la mitad de daño** |
| **Shamanica** | En zonas ricas, mitad de Zeon y +30 al ACT y a la Proyección | En zona Débil sólo Grado Base; en zona Vacía, nada |
| **Magia natural** | No hace falta aprender conjuros: basta el Don | Caótica, mucho menos potente y con fracasos graves |

Los cuatro traen tablas, y las cuatro están implementadas con calculadora. Las pruebas
reproducen **los ejemplos del propio manual**:

- **Onmyodo**: Descarga Oscura de coste base 50 mete 25 en el Ofuda; Impacto de Agua de
  coste base 40 cuesta 80 sin Ofuda; un Ofuda de Control sobre los Líquidos (Agua 22) sirve
  para Impacto de Agua (Agua 20), pero no al revés.
- **Shamanica**: un chamán en Zona Débil gasta 200 Zeon para subirla a Normal y ahí se
  acaba, *porque sigue siendo originalmente Débil*; con espíritus afines, un conjuro de
  grado base en una zona débil sale en grado intermedio.
- **Magia natural**: el ejemplo de Alice, punto por punto — efecto de nivel 2 → dificultad
  18, +1 por Proyectado +0 → 19; con Poder 8 y 150 de Zeon el control es 12; con un 8 en el
  dado, 20; margen +1, que en la Tabla 9 es «1+».

> ⚠ **Redondeo del Ofuda.** El manual dice que dentro va «la mitad del valor del sortilegio
> en Grado Base» y que **no es posible introducir más** de esa cantidad, o el Ofuda se quema.
> Con un coste impar se redondea **hacia abajo**, porque redondear arriba sería meter más de
> la mitad.

> ⚠ **El vínculo que se gasta.** En el Ritual de Vinculación, el vínculo consumido para
> enlazar el hechizo **no aporta su bono**: sólo sirve para alcanzar al blanco. La
> calculadora gasta el de menor bono, que es lo que le conviene al brujo; el manual no dice
> cuál se gasta, así que esa elección es de la aplicación.

Lo que **no** decide la aplicación: el nivel de un efecto natural (el manual dice
explícitamente que el jugador explica lo que pretende y el Director le pone un 1-5) y si los
espíritus de un sitio son afines al personaje. Ambos se preguntan.

### Rituales y Grimorios ✔

Capítulo 9. **17 rituales** y **18 grimorios**, con el esquema que usa el propio manual.

Lo que hace a los rituales distintos de todo lo demás: **no hace falta el Don**. Son
fórmulas prehechas que basta con conocer y cuyos requisitos son habilidades secundarias
—Ocultismo, Arte, Memorizar, Arquitectura…—, así que un personaje sin una gota de magia
puede ejecutarlos. El coste en Zeon se puede repartir entre todos los ritualistas: lo único
que importa es que la suma alcance.

Cada ritual lleva sus siete campos: Realización, Efecto, Integrantes Necesarios, Tiempo de
Realización, In Momentum, Requerimientos y Coste. Los Integrantes y el Coste van como texto
porque el manual no siempre da un número: son «1 por cada nivel que tenga el brujo a
maldecir» y «300 por kilómetro cuadrado».

De los grimorios se recoge lo que el manual enumera —idioma, conjuros, rituales, criaturas,
invocaciones, teoría mágica, conocimiento y especial—, también como texto: un grimorio da
«todos los conjuros de la Vía de Tierra hasta nivel 50 lanzados en grado intermedio», y eso
no cabe en una lista de nombres de conjuro.

> El manual dice explícitamente que cualquier Director puede inventarse sus propios
> rituales, así que ambas colecciones se pueden ampliar desde Contenido propio.

### Nodos y Sanctum Sanctorum ✔

Capítulo 10, reglas **opcionales**. Sólo hay siete Nodos en toda Gaïa, y sincronizarse con
uno da poderes casi divinos a cambio de un riesgo brutal.

La mecánica es una suma limpia: un **Control de Poder** —Poder + 1d10, con el 1 y el 10 de
cualquier control de característica— **contra 10** más el modificador de cada
beneficio elegido (Tablas 18, 20 y 22, según se intente magia, poderes psíquicos o Ki), más
el estado del nodo (Tabla 24: +1 a +5 corrompido, −1 a −3 controlado) y +1 la primera vez.
La prueba reproduce el ejemplo del manual: doblar el ACT (+5) y gastar la mitad de Zeon
(+2) dan **dificultad 17**.

Tres reglas que la calculadora aplica sola:

- **No se puede elegir dos veces el mismo tipo de ventaja.** Está modelado como grupos: dos
  beneficios del mismo grupo no conviven, y se queda el de más modificador.
- **El bono al ACT no se combina con el que lo multiplica.** Es un caso aparte porque son
  dos filas distintas de la tabla.
- **Un Nodo ignora cualquier modificador innatural al Poder**: el Control se hace con el
  atributo desnudo. Eso no es una cuenta, es un aviso, y como tal sale.

Fallar tiene tres tramos —Shock, Consunción Espiritual y Descreación— y **los tramos cambian
según el dominio**: con magia se llega a Descreación fallando por 7, con Ki hace falta 9. La
Consunción Espiritual con magia quita el Don para siempre; la Descreación borra al personaje
sin posible salvación.

El **Sanctum Sanctorum** no se tira: se paga. Cada Efecto Menor cuesta 50 puntos de Zeon
**máximo** y cada Efecto Mayor un punto del atributo de Poder, y ambos son permanentes. La
prueba reproduce el otro ejemplo del manual: un Santuario de grado 2 con cinco Efectos
Menores y uno Mayor sacrifica **250 de Zeon máximo y 1 de Poder**. Nada obliga a elegir el
máximo: se puede hacer uno de grado 3 con ocho Menores y ningún Mayor, y el manual lo dice.

> ⚠ **Errata del manual**: el texto remite a la «Tabla 24» para la presencia base requerida,
> pero esa es la de Otros Modificadores. La presencia está en la **Tabla 25**.

### Sistemas de combate alternativos ✔

Capítulo 4 de *Los que Caminaron con Nosotros*. Son dos cosas muy distintas, y por eso se
tratan distinto:

**Combate Dramático.** No cambia **ninguna** regla: sólo estira cuánto dura cada asalto para
que un duelo entre leyendas se sienta épico. Se elige **por campaña**, porque el manual pide
que todos lo sepan desde el principio del combate. El primer asalto dura tres segundos —la
toma de contacto— y a partir de ahí se dobla: 6, 12, 24, y desde el quinto un minuto fijo.
El manual recomienda no pasar de doce segundos con habilidad media de 150 o menos, ni de un
minuto con 200 o menos; eso sale como aviso, no como límite. Y un asalto vuelve a durar tres
segundos mientras alguien está apresado o paralizado.

**Combate de Masas.** Está siempre disponible, sin activar nada: es una herramienta para
resolver una escena, no una forma de jugar. Convierte un ejército en un solo contrincante
con acumulación de daño. Las pruebas reproducen **los seis ejemplos del manual**:

| Ejemplo | Resultado |
|---|---|
| 10 soldados de 140 PV | 1.000 de aguante |
| 25 pretorianos de 210 PV | 5.000 |
| 1.200 soldados de 120 PV | 21.000 (10.000 por los cien primeros + 11.000 por el resto) |
| 10 cadáveres animados de 345 PV, con acumulación | 1.650 (300 del primero + 1.350 de los otros nueve) |
| 15 drones a 900 de aguante | han caído 6 |
| 20 guardias contra 4 personajes | +50 al ataque, no +90 |

Dos reglas que es fácil pasar por alto y que la calculadora aplica sola: el bono de la Tabla
1 se calcula **repartiendo** los enemigos entre los personajes, porque no pueden luchar
todos contra el mismo; y el multiplicador al daño de un ataque en área **nunca puede pasar
de lo que permite el tamaño de la masa**, así que un conjuro de medio kilómetro contra ocho
adversarios se queda en ×4.

### Sheele: el editor ✔

Arcana Exxet, cap. 7. Lo que hace especial a una Sheele es que **no se calcula como una
criatura normal**: no tiene PD, no desarrolla habilidades, y casi todos sus valores salen de
su señor. Por eso vive en `src/motor/sheele.ts` y no como un caso más de `personaje.ts` —
aplicarle la ficha normal daría números equivocados en casi todas las casillas.

| Valor | De dónde sale |
|---|---|
| Puntos de Vida | **el doble de la presencia del señor** — no de su Constitución |
| Turno | el del señor **sin armas** |
| Resistencias | las mismas que las del señor |
| Proyección Mágica | el doble de la presencia **base**, y **sin** sumar el bono de Destreza |
| Características | las de su elemento, +1 por **cada** nivel del señor (no uno cada dos) |
| Habilidades | las de su elemento, +10 a cinco distintas por nivel del señor |

Y un techo que se avisa: *«ninguna de ellas puede tener jamás una habilidad basada en el
conocimiento superior al valor que posee su señor en esa misma habilidad»*.

La **Potenciación Mística** reproduce el ejemplo del manual: con Controlar 120 el tope son
40 puntos de Zeon, que dan +40 a una acción de la Sheele, y sólo +20 si está en Forma de
Alma. Ese medio no es la mitad exacta sino *«redondeado en grupos de 5 hacia abajo»*, así
que 55 en Forma de Alma siguen dando +25. **Ceder ACT** también sale del manual: un
hechicero con ACT 60 que cede 20 se queda con 40 y su Sheele acumula 20.

> ⚠ **Errata del manual**: la Tabla 13 imprime «31-40» en la fila de Naturaleza y **vuelve a
> imprimir 31-40** en la de Tierra, dejando 21-30 sin asignar. Se corrige a 21-30, que es lo
> único que encaja para que el d100 quede cubierto sin huecos.

## Copia de seguridad

No es una regla del juego, pero es la decisión de diseño con más consecuencias para quien la
usa: **todo vive en el navegador de un dispositivo**. Si se borran los datos de navegación,
se va todo.

Por eso hay dos cosas distintas y no una:

| | Para qué | Qué lleva |
|---|---|---|
| **Exportar ficha** (JSON o Excel) | compartir | una ficha y su retrato |
| **Copia de seguridad** | no perder nada | absolutamente todo lo del dispositivo |

La copia se lleva fichas, campañas —con sus reglas caseras, su contenido propio, su diario y
su sistema de combate—, enemigos, **la galería entera con los bytes de cada imagen** y las
preferencias que viven en `localStorage` y no en la base de datos, como el tema.

Tres decisiones que conviene conocer:

- **Analizar y restaurar son dos pasos.** Primero se lee el archivo y se enseña qué trae,
  sin tocar nada; sólo después se escribe. Reemplazar borra cosas, y eso no se hace sin
  enseñar antes qué hay.
- **Sólo se restauran las preferencias que la aplicación conoce.** Un archivo manipulado no
  debería poder escribir lo que le apetezca en el `localStorage` de quien lo abre.
- **Un fallo suelto no aborta la restauración.** Si una imagen viene dañada se anota y se
  sigue: perder un mapa no es motivo para dejar las fichas a medio restaurar.

> El módulo usa `arrayBuffer()` en vez de `FileReader`, que sólo existe en el navegador. Así
> el código que **no puede fallar** se prueba de verdad en Node —incluido el viaje completo:
> copiar, borrarlo todo y comprobar que se vuelve al mismo estado— en vez de a través de un
> simulacro. En el navegador está comprobado además que una imagen restaurada **se ve**, no
> sólo que vuelve a estar en la base de datos.

## Pendiente de modelar
- **Dominus Exxet**: completo.
- **Arcana Exxet**: completo.
- **Los que Caminaron con Nosotros**: completo. Los tres PDF son
  **escaneos sin capa de texto**, así que todo esto se ha leído a ojo página a página.
- **Core Exxet**: la creación de seres y su bestiario.
