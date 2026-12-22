# Las reglas de la mesa, comprobadas

La hoja v8.7.0 cubre la **ficha**: con ella se comprobó cada número que sale de un personaje
(29 personajes y 871 combinaciones de arma, casilla a casilla). Lo que la hoja no hace es
**tirar los dados**: qué se abre, qué es una pifia, cuánto vale un contraataque o cuándo se
tira la iniciativa. Eso estaba programado sin haberlo contrastado, y buena parte estaba mal.

Esto es lo que se ha comprobado, con qué, y qué se ha corregido. Todas estas reglas son
fórmulas de `src/motor/reglamento.ts`: cada mesa puede cambiarlas o quitarlas en
**Campañas → Reglas**.

## De dónde sale cada cosa

| Marca | Qué significa |
|---|---|
| 📖 | Texto literal de los manuales, volcado en `data/` o apuntado en `FORMULAS-VERIFICADAS.md` |
| 📄 | Fe de erratas y preguntas frecuentes de la editorial (Complemento Web, vol. 1) |
| 🔎 | Extractos del Core Exxet y foros, leídos a través de un buscador. Coinciden entre sí, pero **no se han visto en el PDF**: si algo no cuadra con tu libro, manda tu libro |

## Lo que estaba mal

| Regla | Antes | Ahora | Fuente |
|---|---|---|---|
| Tirada abierta | Se abría con 90, 80, 70 o 60 según la habilidad | Con **90** para todos | 📖 Suzaku (Arcana Exxet, p. 69): con 5 puntos de ventaja se abre «con un resultado de 85 o más» |
| Tiradas encadenadas | Todas con el mismo número | **91**, 92, 93…; un 100 se abre siempre | 🔎 |
| Pifia con maestría | Con 1, 2 y 3 siempre | Con 200 o más de habilidad, sólo con **1 y 2** | 📖 Suzaku, Calamidad (p. 70): «pifiando de 1 a 5 si no es maestro o con 4 si posee maestría» |
| Nivel de pifia | Una escala inventada, y la mitad de las veces no era pifia | Un **d100**, +15 con un 1 y −15 con un 3 (con maestría, 0 y −15) | 📄 y 🔎 |
| Buena y Mala suerte | No hacían nada | −1 y +2 al rango de pifia, en todas las tiradas | 📖 el mismo texto de Suzaku; 🔎 |
| Iniciativa | Una vez por combate | **En cada asalto** | 🔎 «no es algo fijo, sino que varía en cada asalto gracias al azar» |
| Pifia en la iniciativa | Como cualquier otra | Se actúa el último, con −125, −100 o −75 al turno (con 1, 2 o 3) | 🔎 Tabla 52 |
| Contraataque | Se avisaba, sin bono | La mitad de la diferencia, de cinco en cinco, hasta **+150** | 📄 «un resultado de −76 es de +35»; 🔎 el tope |
| Empate justo | Contraataque | Ni daño ni contraataque | 📖 «si el Resultado es negativo → contraataque»; 📄 |
| Pifia al atacar | Se restaba y se comparaba | Falla sin mirar la defensa, y su nivel es el bono de quien contraataca | 🔎 |
| Defensas de más | No existían | −30, −50, −70 y −90 | 🔎 Tabla 44 |
| Crítico | Sólo ponía «¡CRÍTICO!» | Nivel (daño + d100), control de RF y lo que hace según por cuánto se falle | 🔎 |
| Crítico sobre PV máximos | La fórmula de la mesa recibía los actuales | Recibe los máximos | Era un fallo del programa |
| Endeble | La nota hablaba de críticos | −30 a toda acción con menos de un tercio de los PV | Hoja, `Principal!AY5` (el cálculo ya lo hacía bien) |
| Al límite | La nota hablaba de críticos | +20 a toda acción con un cuarto de los PV o menos | 🔎 Pantalla del Director. La hoja no la aplica: se recuerda y la suma la mesa |
| Invocación automática por Ki | No se tiraba nunca | Se tira para ver si pifia: vienen solas «salvo Pifia» | 📖 Dominus Exxet, cap. 8 |
| Control de característica | Las calculadoras de Nodos y de magia natural no contaban el dado, o lo contaban a secas | 1d10 + característica contra 10, y un **10 cuenta 13** y un **1 cuenta −2** | 🔎 |
| Sellos magistrales | Sólo salía la nota | Cuenta como **dos niveles más** en el Control de Invocación | La propia ventaja |
| Vida de los enemigos | Viajaba en el combate, que lee toda la mesa | Va con la ficha del enemigo, que sólo ve el máster | Era un fallo del programa |
| Restablecer una regla | Borraba además las cifras con las que empieza la mesa | Sólo toca esa regla | Era un fallo del programa |

## Cómo se tira

- **Tirada abierta**: 90 o más se repite y se suma. No se abren las Resistencias, el nivel
  de pifia ni el de un crítico 🔎.
- **Pifia**: 1, 2 o 3 (1 y 2 con maestría). La maestría la da la habilidad de la ficha: los
  modificadores del momento no cuentan.
- **Dificultades** 🔎: Rutinaria 20, Fácil 40, Media 80, Difícil 120, Muy difícil 140,
  Absurda 180, Casi imposible 240, Imposible 280, Inhumana 320, Zen 440. Son los mismos diez
  grados de los poderes psíquicos 📖.
- **Control de característica** 🔎: característica + 1d10 contra 10. Un 10 cuenta como 13 y un 1
  como −2.
- **Cansancio** 🔎: +15 a una acción física por punto, declarado antes de tirar y hasta dos
  puntos por asalto. También da +15 de ACT o +1 a las acumulaciones de Ki.

## Un ataque

```
Resultado = (Ataque + modificadores + d100) − (Defensa + modificadores + defensa adicional + d100)
```

1. Si el atacante **pifia**, falla. El nivel de su pifia es el bono de quien le contraataque,
   y si pasa de 80 el Director decide qué más ocurre.
2. **Negativo**: el defensor puede contraatacar con la mitad de la diferencia.
3. **Cero**: no pasa nada.
4. **Positivo**: se resta la absorción (20 + 10 × TA) y cada 10 puntos son un 10 % del daño.
5. Si quita la mitad de los PV que quedaban, es un **crítico**: daño más un d100 es su nivel
   (de lo que pase de 200 cuenta la mitad), y quien lo recibe tira RF contra él.

| Le falta… | Qué pasa |
|---|---|
| Nada | Sólo pierde los PV |
| 1–50 | Ese penalizador a toda acción, que baja 5 por asalto |
| 51–100 | Lo mismo, pero sólo baja hasta la mitad. Se mira dónde ha dado; en la cabeza, inconsciente |
| 101–150 | El miembro queda destrozado; en la cabeza o el corazón, muere |
| 151 o más | Además cae inconsciente y muere en tantos minutos como su Constitución |

**Sorpresa** 🔎: quien supera la iniciativa de otro por 150 lo coge por sorpresa, y ese otro
se defiende de él con −90. **De flanco**: −10 al ataque y −30 a la defensa. **Por la
espalda**: −30 y −80.

## Lo que conviene mirar en tu libro

Son los números que no se han podido leer en una página del manual:

1. La tabla de críticos (Core Exxet, cap. 9): el manual dice en un ejemplo que el penalizador
   es lo que falta para resistir y en la tabla que es el nivel del crítico. Se ha tomado lo
   del ejemplo, que es también como lo escribe el Arcana Exxet («un negativo a toda acción
   […] equivalente al nivel de fracaso», Raksasha, p. 61).
2. El tope de +150 del contraataque.
3. Si las Resistencias se pifian. Está confirmado que no se abren; de la pifia no hay nada
   escrito en lo que se ha encontrado, así que tampoco se pifian.
4. Qué hace gastar Cansancio en un **control de característica**. En estas notas ponía que baja
   un punto lo que salga en el dado, pero ahí hay que sacar alto y no tendría sentido. La
   aplicación no lo aplica.
5. *Calibre*: la hoja dice «+20 por CV en vez de +10, hasta +100 en vez de +50», y el capítulo
   13 da +20 por CV al **potencial** sin ventaja ninguna. Lo más probable es que Calibre sea
   para la **Proyección** psíquica.
