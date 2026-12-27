# Polychess

Ajedrez de varios jugadores, todos contra todos, en un solo archivo HTML. Se juega en el navegador, en celular o PC, con el dedo o con el mouse, sin instalar nada.

## Cómo jugar

- En línea: la versión publicada con GitHub Pages.
- Sin conexión: descargar `index.html` y abrirlo con cualquier navegador.

La partida se guarda sola en el navegador y se puede retomar desde el menú.

## Modos

- **4 jugadores** (disponible): tablero en cruz de 14×14 sin las esquinas de 3×3.
- **3 jugadores** (próximamente): tablero hexagonal.

## Reglas del modo de 4

- Abajo contra arriba e izquierda contra derecha: dos partidas superpuestas y perpendiculares, con damas enfrentadas a damas y reyes a reyes. Colores por defecto: Blanco (abajo), Azul (izquierda), Negro (arriba) y Rojo (derecha); se pueden cambiar en el menú.
- Las piezas mueven como en el ajedrez de siempre y pueden capturar cualquier pieza rival.
- Turnos en sentido horario: abajo, izquierda, arriba, derecha.
- No se puede dejar el propio rey atacado por ningún rival.
- Enroque como en el ajedrez normal, pero se permite estando en jaque, siempre que el rey no pase por una casilla atacada ni termine en una.
- Captura al paso: tras un avance doble, cualquier rival puede tomar ese peón al paso hasta que su dueño vuelva a mover.
- El peón corona al llegar a la primera fila del ejército de enfrente.
- Un jugador sin jugadas legales al llegarle el turno queda eliminado (jaque mate o ahogado). Si le capturan el rey, también. Sus piezas quedan grises, inmóviles y capturables.
- Gana el último rey en pie.

Las reglas configurables están al principio del bloque `Engine` en `index.html` (`PROMO_PROGRESS`, `EP_WINDOW`, `CASTLE_IN_CHECK`).

## Versiones

`index.html` es siempre la última. Las anteriores quedan en `versiones/`.

- v1: menú, selector de modo y modo de 4 jugadores.
- v2: selector de colores y giro del tablero durante la partida.
- v2.1: enroque permitido estando en jaque.

## Pruebas

```
node tests/engine_test.js index.html
npm install jsdom && node tests/dom_test.js index.html
```
