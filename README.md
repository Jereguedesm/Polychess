<img src="logo.svg" width="96" alt="Escudo de Polychess">

# Polychess

Ajedrez de varios jugadores, todos contra todos, en un solo archivo HTML. Se juega en el navegador, en celular o PC, con el dedo o con el mouse, sin instalar nada.

## Cómo jugar

- En línea: la versión publicada con GitHub Pages.
- Sin conexión: descargar `index.html` y abrirlo con cualquier navegador.

La partida se guarda sola en el navegador y se puede retomar desde el menú.

### En línea (v3)

Cuatro jugadores, cada uno desde su dispositivo, con el mismo link:

1. Uno toca **Jugar en línea → Crear sala** y comparte el código o el link.
2. Los demás entran con **Unirme** (o abriendo el link) y cada uno toca **Tomar** en un lugar. Un mismo dispositivo puede tomar más de un lugar.
3. Quien creó la sala toca **Empezar partida**. Esa persona valida las jugadas y reparte el estado, así que tiene que dejar la pestaña abierta.

Hay un chat en la sala y durante la partida: Enter manda al chat general. Ctrl+Enter (o el selector junto a la caja) queda reservado para el chat de equipo, que llega con el modo 2 contra 2.

Si alguien se desconecta, todos ven el aviso y puede volver a entrar con el mismo código desde el mismo dispositivo.

La conexión es directa entre navegadores (WebRTC) con la librería [PeerJS](https://peerjs.com/), que se descarga solo al entrar al modo en línea. Para que los navegadores se encuentren se usa el servidor público gratuito de PeerJS; las jugadas viajan directo entre los dispositivos. En algunas redes muy cerradas la conexión directa puede fallar.

Si no conecta, la pantalla de juego en línea tiene un **Diagnóstico de conexión**: muestra si se llegó al servidor de salas, el estado de la conexión directa (ICE) y qué candidatos se obtuvieron (`host` = red local, `srflx` = dirección pública por STUN, `relay` = relevo TURN). El botón **Probar conexión** lo revisa sin otro jugador. Se usan varios STUN públicos y el TURN de prueba de Open Relay; también se puede cargar un servidor TURN propio. En Brave, si falla, conviene desactivar los escudos (Shields) para el sitio.

## Modos

- **4 jugadores** (disponible): tablero en cruz de 14×14 sin las esquinas de 3×3.
- **3 jugadores** (próximamente): tablero hexagonal.

## Modos de juego

El inicio ofrece tres partidas rápidas (todos contra todos, 2 contra 2 Normal y 2 contra 2 Muerte súbita), cada una para jugar en este dispositivo o en línea, con posición clásica y opciones por defecto. Para todo lo demás está el asistente paso a paso: 1) cantidad de jugadores, 2) distribución de equipos, 3) modo y detalles (regla de equipo, posición inicial, niebla, aviso de rey atacado y pases), 4) ejércitos (colores y estilos) y 5) jugar en este dispositivo o crear la sala en línea.

- **Todos contra todos:** cada uno juega solo; gana el último rey en pie.
- **2 contra 2 (Normal o Muerte súbita):** abajo y derecha contra izquierda y arriba (con los colores por defecto, Blanco y Rojo contra Azul y Negro), para que cada equipo tenga a uno que abre su duelo y a otro que responde; el orden de turnos queda equipo 1, 2, 2, 1. Cada uno tiene a su rival enfrente y a su compañero al costado. No se captura al compañero; al otro rival se lo puede capturar, dar jaque y bloquear. Quien pierde el rey, se rinde o se queda sin tiempo cae. Dos reglas, a elección de quien crea la partida o la sala:
  - **Normal:** las piezas del que cae quedan grises, inmóviles y capturables por el otro equipo, y su compañero sigue solo. Se juega hasta que caigan los dos de un mismo equipo.
  - **Muerte súbita:** se juega hasta que caiga el primer rey; su equipo pierde.
  - Las tablas (dos pases seguidos, triple repetición, 30 jugadas, acuerdo) son empate para los dos equipos.
  - **Niebla de guerra** (opcional, solo en línea): cada equipo ve sus piezas y las casillas a las que pueden moverse o atacar; lo que descubre el compañero también lo ve uno. Cada dispositivo recibe solo lo que puede ver, así que no se puede espiar. Sin aviso de rey atacado.
- **2 contra 2 en 8×8 (Dobles):** el tablero y las piezas de siempre, pero cada pareja comparte un ejército y se turna para mover (Blanco 1, Negro 1, Blanco 2, Negro 2). En lugar de la dama hay un segundo rey: el de e es del primero de la pareja y el de d, del segundo; las demás piezas las mueve cualquiera de los dos. Los dos reyes enrocan hacia cualquier lado con la regla de siempre, sin atravesarse. Solo reglas de Polychess, sin 960 ni niebla. Normal: si cae un rey, su compañero sigue con todas las piezas; Muerte súbita: gana quien hace caer el primero. En línea, las flechas y círculos de clic derecho los ve también el compañero, durante 3 segundos; no hay chat de equipo. Cada rey lleva una etiqueta con el nombre de su dueño, y la de quien tiene el turno se ilumina.
- **2 contra 2 codo a codo:** tablero rectangular de 16×14, como dos tableros lado a lado y más largos. Una pareja abajo y la otra arriba, cada ejército frente a su rival directo (dama frente a dama). Con los colores por defecto, Blanco (abajo a la izquierda) y Rojo (abajo a la derecha) contra Negro (arriba a la izquierda) y Azul (arriba a la derecha). Turnos 1-2-2-1: abajo a la izquierda, arriba a la derecha, arriba a la izquierda, abajo a la derecha. Cualquier pieza captura a cualquiera de los dos rivales, nunca al compañero. Victoria con la regla Normal o con Muerte súbita, como en el 2 contra 2 cruzado. El peón corona en el fondo de enfrente. La vista solo gira 180°.

## Reglas: clásicas o de Polychess

Se eligen en el paso 3 del asistente, en todos los modos. **Polychess** (por defecto en 4 jugadores): sin restricción de jaque, se pierde cuando te comen el rey, se puede enrocar estando en jaque y, si se permite, pasar el turno. **Clásicas** (por defecto en 2 jugadores): no se puede dejar el rey en jaque, no se enroca en jaque y el jaque mate gana (en 4 jugadores, elimina); en 2 jugadores, el ahogado, la triple repetición, la regla de 50 jugadas y el material insuficiente son tablas.

## Posición inicial

- **Clásica:** la de siempre.
- **960 igual:** se sortea el orden de la primera fila (alfiles en casillas de distinto color, rey entre las torres) y es el mismo para los cuatro ejércitos, así cada pieza queda frente a su igual.
- **960 distinta:** un sorteo aparte para cada jugador.
- En 960 se enroca tocando la propia torre con el rey elegido. Rey y torre terminan donde terminarían en un enroque normal (hacia un lado, rey en la g y torre en la f; hacia el otro, rey en la c y torre en la d), con las mismas condiciones: casillas libres y el rey sin pasar ni llegar a una casilla atacada. En línea, el sorteo lo hace quien crea la sala.

## Reglas del modo de 4

- Abajo contra arriba e izquierda contra derecha: dos partidas superpuestas y perpendiculares, con damas enfrentadas a damas y reyes a reyes. Colores por defecto: Blanco (abajo), Azul (izquierda), Negro (arriba) y Rojo (derecha); se pueden cambiar en el menú.
- Las piezas mueven como en el ajedrez de siempre y pueden capturar cualquier pieza rival.
- Turnos en sentido horario: abajo, izquierda, arriba, derecha.
- No hay restricción de jaque: se puede dejar el propio rey atacado y se pierde cuando un rival lo captura. Un rey atacado se marca en rojo como aviso.
- Si alguien no tiene ninguna jugada posible, pasa el turno.
- Enroque como en el ajedrez normal: el rey puede salir de una casilla atacada, pero no pasar por una ni terminar en una.
- Captura al paso: tras un avance doble, cualquier rival puede tomar ese peón al paso hasta que su dueño vuelva a mover.
- El peón corona al llegar a la primera fila del ejército de enfrente.
- Cuando a un jugador le capturan el rey, queda eliminado. Sus piezas quedan grises, inmóviles y capturables.
- Gana el último rey en pie.

## Opciones de la partida

Las elige quien configura la partida local o quien crea la sala:

- **Aviso de rey atacado:** marca en rojo un rey atacado (no bloquea jugadas).
- **Pasar el turno:** cantidad de pases por jugador en toda la partida (3 por defecto). Nadie puede pasar dos veces seguidas, y dos pases seguidos (de dos jugadores consecutivos) terminan la partida en empate; en 2 contra 2, los duelos que seguían quedan empatados.

Las reglas configurables están al principio del bloque `Engine` en `index.html` (`PROMO_PROGRESS`, `EP_WINDOW`, `CASTLE_IN_CHECK`, `KING_CAPTURE`).

## Versiones

`index.html` es siempre la última. Las anteriores quedan en `versiones/`.

- v1: menú, selector de modo y modo de 4 jugadores.
- v2: selector de colores y giro del tablero durante la partida.
- v2.1: enroque permitido estando en jaque.
- v3: juego en línea para 4, controles de vista (girar 90° a cada lado y media vuelta), giro automático como ícono y franja de turno en el tablero.
- v3.1: estadísticas por jugador al final de la partida (puesto, capturas y valor material, piezas perdidas, jaques dados y recibidos, coronaciones, jugadas).
- v3.2: estilo de piezas por jugador (clásico, contorno, fichas, letras), a elegir en el menú o en la sala en línea.
- v3.3: chat en línea en la sala y en la partida (Enter manda al general; el chat de equipo queda preparado para el modo 2 contra 2).
- v4: modo 2 contra 2 (Refuerzo o Bughouse), local y en línea, con chat de equipo y resultado de cada duelo en las estadísticas.
- v5: sin restricción de jaque; se gana capturando el rey y quien no puede mover pasa el turno.
- v5.1: opciones de sala para el aviso de rey atacado y para pasar el turno; chat de equipo solo una vez empezada la partida.
- v5.2: niebla de guerra opcional en 2 contra 2 en línea.
- v5.3: pasar el turno fijo en 3 veces por jugador, nunca dos seguidas.
- v5.4: dos pases seguidos terminan en empate; cantidad de pases por jugador editable (3 por defecto).
- v6: nueva pantalla de inicio (columnas en PC, compacta en celular) y logo propio, también como ícono de la pestaña.
- v6.1: escudo heráldico como logo, pantalla de inicio más grande en PC y sin textos encimados.
- v6.2: conexión en línea con más servidores STUN y relevo TURN, mensajes de error precisos, diagnóstico de conexión y aviso para Brave.
- v6.3: parejas del 2 contra 2 más parejas: Blanco y Rojo contra Azul y Negro.
- v6.4: arrastrar piezas con mouse o dedo (además de tocar y tocar); galería de estilos con las seis piezas de cada uno en el color del ejército; tres estilos nuevos dibujados en SVG (geométrico, insignias, píxel).
- v7.0: menú por pasos (jugadores, modo de juego, posición inicial); ajedrez 960 con el mismo sorteo para todos o uno distinto por jugador, con enroque 960.
- v7.1: servidor de salas propio (Cloudflare Workers + Durable Objects, carpeta `server/`): la partida vive en el servidor, que valida las jugadas y aplica la niebla; reconexión automática; quien crea la sala puede irse sin cortar la partida. La conexión directa (P2P) queda como respaldo hasta que el servidor esté desplegado.
- v7.2: inicio con tres partidas rápidas y asistente de partida en cinco pasos (jugadores, equipos, modo y detalles, ejércitos, jugar).
- v7.3: modo 2 contra 2 codo a codo en tablero de 16×14 (local y en línea, con Refuerzo, Bughouse, 960 y niebla); el motor admite más de un tablero.
- v7.4: la página usa el servidor desplegado (polychess.jereguedesm.workers.dev); `?servidor=` vacío vuelve a la conexión directa. Prueba automática del servidor en `prueba.html`.
- v7.5: 2 jugadores en 8×8 (local y en línea, con 960); reglas a elegir en todos los modos: clásicas (jaque mate y tablas) o de Polychess (captura del rey); resumen de reglas en el inicio.
- v7.6: Stockfish 19 en el navegador: partida contra el motor (8 niveles) y análisis posterior de partidas clásicas de 2 jugadores, como en lichess. Tablas por triple repetición y por 30 jugadas de cada uno sin capturas ni peones en todos los modos (50 en 2 jugadores con reglas clásicas). Licencia GPL-3.0.
- v7.7: ajedrez de 3 en un hexágono de 96 casillas (local y en línea), con carriles de peones que coronan a izquierda y derecha; tablas por 30 jugadas de cada uno (50 en 2 jugadores con reglas clásicas).
- v7.7.1: corrige tocar y tocar (roto desde la v6.4 en Chrome); inicio simple con tres botones y reglas aparte; título "Ajedrez sin límites."
- v7.8: crear partida en una sola pantalla (2 toques para empezar), escudo e Inicio en todas las pantallas, colores de tablero (verde y blanco por defecto), opciones según las reglas, controles con texto, prueba-pantalla.html.
- v7.9: notación algebraica en inglés; rendirse y ofrecer tablas, en el dispositivo y en línea.
- v8.0: en el hexágono, torre y dama también siguen derecho por el centro (además de la curva); coordenadas en el borde de todos los tableros (se pueden apagar); casillas del hexágono a–h con filas 1–12.
- v8.1: en teléfono vertical el tablero va arriba a todo el ancho y el panel es compacto; coordenadas legibles; la prueba de pantallas mide el tamaño del tablero; el servidor informa su versión; prueba de dos dispositivos con dos lugares cada uno.
- v8.2: ajedrez circular para 2, 3 y 4 jugadores (local y en línea), con los ejércitos envueltos en peones; análisis con Stockfish horizontal y con botones chicos; en 1 contra 1, "se rindió" en vez de "eliminado".
- v8.2.1: no se muestra ningún selector que tenga una sola opción posible.
- v8.2.2: aviso de versión nueva en el inicio (version.json), para no quedarse con una copia vieja de la página.
- v8.3: Crear partida en dos columnas sin desplazamiento en PC; vista previa de piezas y tablero al elegir colores.
- v8.3.1: Crear partida en tres columnas en PC; análisis a todo el ancho sin desplazamiento; circular de 4 completo en teléfonos de 360 px; prueba de pantallas en Chromium real (tests/pantalla_chromium_test.js).
- v8.4: cada nivel contra Stockfish muestra su Elo aproximado (4 a 8 con la calibración del motor, 1 a 3 medidos con tools/calibrar-niveles.js).
- v8.5: lista de jugadas "1. e4 e5"; sin carteles de turno; nombre de la apertura (datos de lichess, CC0); Pedir deshacer en línea (10 s); carteles que se cierran con clic afuera o Esc; Más opciones sin desplazamiento en PC.
- v8.6: flechas y círculos con clic derecho (se borran con clic izquierdo o al jugar); premove en línea y contra Stockfish.
- v8.7: partidas por tiempo (ritmos de lichess y personalizado) en el dispositivo, contra Stockfish y en línea.
- v8.7.1: cabezas de flecha un 12 % más chicas.
- v8.8: 2 contra 2 (cruzado y codo a codo) con regla Normal (se juega hasta que caigan los dos de un equipo) o Muerte súbita (termina con el primer rey); salen Refuerzo y Bughouse.
- v8.9: modo Dobles (2 contra 2 en 8×8 con piezas compartidas y dos reyes por bando); el servidor comprueba de quién es cada pieza.
- v8.9.1: en Dobles, cada rey lleva el nombre de su dueño y se ilumina el de quien juega; prueba de deshacer corregida.
- v9.4: Dice Chess: las formaciones al azar dejan cada pieza defendida.
- v9.3: botones con íconos en vez de texto; giro automático disponible en 1 contra 1 (apagado por defecto).
- v9.2: estética propia en madera clara (fondos e interfaz; tableros y piezas igual) y logo nuevo en vectores.
- v9.1: optimización (copia de estado 6x, dibujo solo de lo que cambia, mensajes en línea por partes); Dice Chess con 3 tiradas de un dado a mano, 10 s por dado y 40 s para ordenar; en línea, 30 s para la primera jugada.
- v9.0.1: prueba de que cada uno ve su formación tal cual la armó y de que girar el tablero no rompe nada en Dice Chess.
- v9.0: Dice Chess, 1 contra 1 con ejércitos comprados a dados (compra de 40 s con niebla, en este dispositivo, contra Stockfish y en línea).
- v8.9.3: tirada 2 de seguridad (ver SECURITY.md): revisión de todo estado que llega de afuera, topes por dirección IP en todo el servidor, cupos diarios por sala, nombres sin caracteres invisibles.
- v8.9.2: tirada 1 de seguridad (ver SECURITY.md): CSP, protección de marco, ?servidor= solo oficial o local, niebla sin fugas, límites contra abusos en el servidor, PeerJS en copia propia.

## Decisiones

El registro de decisiones de diseño, con fecha y motivo, está en [DECISIONES.md](DECISIONES.md).

## Pruebas

```
node tests/engine_test.js index.html
npm install jsdom && node tests/dom_test.js index.html
node tests/online_test.js index.html
# Stockfish real (vendor/stockfish):
node tests/stockfish_test.js index.html
node tests/bot_dom_test.js index.html
node tests/prueba_motor_test.js .
node tests/tri_test.js index.html
# servidor (con `npx wrangler dev --port 8787` corriendo en server/):
node tests/server_test.js
node tests/online_server_test.js index.html
```

**Prueba del servidor desplegado, desde cualquier navegador:** abrir `prueba.html?servidor=<dirección del servidor>` (en Pages: https://jereguedesm.github.io/Polychess/prueba.html). Simula cuatro dispositivos, juega tres partidas completas y mide la latencia; la misma batería (`tests/server_suite.js`) corre en Node con `node tests/server_test.js <dirección>`.

**Prueba de Stockfish en un dispositivo:** abrir `prueba-motor.html` (en Pages: https://jereguedesm.github.io/Polychess/prueba-motor.html). Mide la carga y la velocidad del motor en ese navegador, y comprueba el mate en 1, la legalidad de sus jugadas y el análisis.

El motor del servidor (`server/src/engine.js`) se genera desde `index.html` con `node tools/build-engine.js`; `tests/server_test.js` falla si quedó desactualizado.

## Licencia

GPL-3.0 (ver `LICENSE`). Incluye Stockfish 19 sin modificar, también GPL-3.0: ver `vendor/stockfish/README.md`.
