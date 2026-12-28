# Registro de decisiones

Cada entrada: fecha, qué se decidió, quién lo decidió y por qué. "Jere" = decisión del diseñador; "por defecto" = elección provisoria hasta que él la confirme.

## 2026-12-28

- **Menú por pasos** (Jere): primero cantidad de jugadores, después modo de juego, después opciones.
- **960 con dos variantes** (Jere): el mismo sorteo para los cuatro o uno distinto por jugador.
- **960 como posición inicial combinable con cualquier modo** (por defecto, pendiente de confirmar): se ofrece en el paso "Posición inicial", debajo del modo, en vez de como modo aparte. Motivo: así sirve también para 2 contra 2 y codo a codo sin duplicar modos.
- **960 "igual": mismo orden absoluto para los cuatro** (por defecto): cada pieza queda frente a su igual, como ya pasa en la posición clásica con damas frente a damas.
- **Enroque 960 con la regla estándar de Chess960** (por defecto): rey en el índice 6 y torre en el 5 hacia un lado, rey en 2 y torre en 3 hacia el otro; casillas recorridas libres; el rey no pasa ni llega a casillas atacadas (se mantiene la regla de Polychess de poder enrocar estando en jaque). En la posición clásica da exactamente el enroque de siempre.
- **En 960 se enroca tocando la propia torre** (por defecto): convención de lichess; evita la ambigüedad cuando el rey no se mueve o cae en una casilla de un solo paso.
- **Servidor en Cloudflare Workers + Durable Objects** (Jere aprobó Cloudflare el 2026-12-28; la propuesta es del 2026-12-28): reemplaza la conexión directa entre dispositivos (P2P), que falló en la prueba real del 2026-12-27.
- **Criterio de terminado del servidor** (acordado el 2026-12-28): 4 dispositivos en redes distintas juegan una partida completa.

## 2026-12-28 (v8.0: líneas rectas por el centro del hexágono y coordenadas)

- **Torre y dama siguen derecho por el centro del hexágono** (Jere: "torres y reina deberían poder moverse recto por todas las casillas que compartan una cara completa. Eso se contaría como paralelo"). Criterio, por defecto en el detalle:
  - Las 6 casillas que tocan el punto del medio forman un anillo (d4, e4 de Blanco; d8, e8 de Azul; d12, e12 de Negro). Cada una comparte un lado entero con sus dos vecinas del anillo.
  - Una línea recta que entra al anillo puede atravesar hasta **3 casillas del anillo** seguidas por sus lados enteros: eso es media vuelta alrededor del punto del medio, o sea, seguir derecho. La curva que ya existía (2 casillas del anillo) se mantiene.
  - Ejemplo de Jere (dama blanca en e2): curva e3, e4, d12, d11, d10, d9 (hacia el alfil); recta nueva e3, e4, d12, e12, f12, g12, h12 (hacia la torre negra de enfrente). Dibujo: [docs/hexagono-centro.svg](docs/hexagono-centro.svg).
  - No se permite una cuarta casilla del anillo (sería doblar para el otro lado). Pendiente de confirmar por Jere.
  - Una pieza en la primera casilla del anillo corta las dos ramas; una en la segunda corta solo la recta.
  - Cambia la torre, la parte recta de la dama y, por lo tanto, los ataques y el jaque. El rey ya llegaba a las 4 casillas con las que comparte lado. Alfil, caballo, rey y peón quedan exactamente igual que en v7.9 (comprobado casilla por casilla).
  - Alcance de la torre en el tablero vacío: 14 casillas lejos del centro, 18 si una de sus líneas pasa por el centro, 22 en las 6 casillas del centro.
- **Coordenadas en el borde de todos los tableros** (Jere: "Falta un sistema de numeración de casillas, en general"), por defecto: como en lichess, letras en la fila de abajo y números en la columna de la izquierda tal como se ve el tablero, dentro de las casillas y en el color contrario. Si el tablero gira, las coordenadas siguen al borde de abajo y de la izquierda. En la cruz y en codo a codo siguen el borde de los brazos. Se pueden apagar en "Más opciones"; vienen encendidas.
- **Nombres de casillas del hexágono** (por defecto): columnas a–h vistas desde el dueño de cada zona y filas numeradas seguidas: Blanco 1–4, Azul 5–8, Negro 9–12 (la primera fila de cada uno es la 1, la 5 y la 9). Cada casilla tiene un nombre único y el registro usa los mismos nombres que el borde: la jugada que antes se leía "RN·g1xN·g4" ahora es "Rg9xg12". Motivo: la inicial del color (B de Blanco, N de Negro) se confundía con las letras de las piezas (B alfil, N caballo).

## 2026-12-28 (v7.9: notación, rendirse y tablas)

- **Notación algebraica en inglés** (Jere: "Dale, notación algebraica en inglés (King, Queen, Bishop...)"): K, Q, R, B, N, con x, O-O, =Q, + y #. En 1 contra 1 con reglas clásicas el registro y el análisis usan notación algebraica (e4, Nf3, Qxf7#). En los demás tableros, pieza, origen y destino (Nd2-f4, Bc1xh6), con columnas a la izquierda y filas desde abajo tal como se ve el tablero sin girar; en el hexágono cada casilla lleva la inicial del dueño de la zona (NB·g1-B·h3). En multijugador se agrega a quién se capturó.
- **Rendirse** (Jere: "Faltan botones para rendirse y ofrecer tablas"), por defecto: con confirmación; en todos contra todos el jugador queda eliminado y sus piezas quedan en gris (como cuando le comen el rey), y si queda uno solo, gana; en 1 contra 1 gana el rival; en 2 contra 2 pierde su duelo. Se puede rendir fuera de turno. En una partida local se rinde quien tiene el turno; contra Stockfish, la persona.
- **Tablas de común acuerdo**, por defecto: las ofrece un jugador en juego y tienen que aceptarlas todos los demás que siguen en juego (en 2 contra 2, los otros tres); un rechazo anula la oferta y la oferta se cae con la próxima jugada o pase. En una partida local se confirma una vez por todos. Contra Stockfish no hay oferta de tablas. Funciona en línea con el servidor y entre pares.

## 2026-12-28 (v7.8: interfaz)

- **Crear partida en una sola pantalla** (Jere: "Está un poco apelotonado el menú y es tedioso tocar 5 botones para empezar una partida"): jugadores, modo y reglas a la vista; ejércitos, colores del tablero y opciones de juego plegados en "Más opciones"; "Jugar aquí" y "Crear sala en línea" fijos abajo, con un resumen de una línea. Se recuerda lo último elegido. Desde el inicio: 2 toques para empezar (Crear partida, Jugar aquí) y 1 toque contra Stockfish (con el nivel y el color recordados). En las tarjetas se ve la descripción solo de la opción elegida.
- **Opciones según las reglas** (Jere: "bajo reglas clásicas no tiene sentido que aparezcan las opciones de avisar rey atacado y permitir pasar turno"; "Tampoco la de girar el tablero si se juega de a 2"): con reglas clásicas no aparecen y el rey en jaque se marca siempre; de a 2 no aparece el giro automático. La tarjeta de reglas de Polychess contra Stockfish dice "No disponible contra Stockfish". "960 igual" dice "los dos", "los tres" o "los cuatro" según la cantidad. Contra Stockfish no aparece "Crear sala en línea".
- **Escudo y botón de inicio en todas las pantallas** (Jere): el escudo con "Polychess · Inicio" está arriba en crear partida, en línea, la sala y el panel de la partida. Salir de una partida en línea en curso, o de una sala, pide confirmación (el lugar queda vacío); una partida local se guarda sola y se sigue con "Continuar" (por defecto, sin confirmación).
- **Colores del tablero** (Jere: "me gusta el verde y blanco. Aunque azul y blanco, escala de grises y todos de madera también están buenos"): verde y blanco (por defecto), azul y blanco, grises, madera clara (la de antes) y nogal; se elige en "Más opciones" y vale para todos los tableros. Prueba automática de contraste: casillas claras contra oscuras al menos 1,8:1; última jugada y selección a una distancia de color de 35 o más; marca de jugada posible al menos 1,5:1.
- **Controles de la partida**: botones con texto ("⟲ Girar", "Dar vuelta", "Girar ⟳", "Giro automático"); "Menú" pasa a "Inicio".
- **prueba-pantalla.html**: abre el juego en 8 tamaños (de 1920×940 a 360×740) y comprueba que el inicio entra sin desplazamiento y que los tableros de 2, 3, 4 y codo a codo se ven completos. Necesita un navegador real: en este entorno no hay uno.
  - **Verificado por Jere** (28/12 16:54, Chrome 159 en Windows, sobre la v7.9): 40 de 40 en los 8 tamaños simulados (inicio, y tableros de 2, 3, 4 y codo a codo). También en su teléfono (Chrome 159 en Android 10, 16:54): 40 de 40.

## 2026-12-28 (v7.7.1: tocar y tocar, inicio simple)

- **Error corregido: tocar y tocar no seleccionaba la pieza** (Jere: "El click and click parece haberse roto en todos los modos"). Venía de la v6.4 (arrastre de piezas): al tocar una pieza propia el tablero captura el puntero para poder arrastrarla, y en Chrome el "click" que sigue llega al tablero en lugar de a la casilla, así que la pieza no se seleccionaba salvo que se la arrastrara un poco. Las pruebas no lo vieron porque simulaban el click directo sobre la casilla. Ahora el toque se resuelve al soltar el dedo o el botón, y hay una prueba que reproduce la secuencia de Chrome en el tablero en cruz y en el hexágono.
- **Inicio** (Jere: "Quedó muy congestionado, simplifiquemos y dejemos los controles básicos: crear sala, unirse a partida, jugar contra bot"): tres botones (Crear partida, Unirse con código, Jugar contra Stockfish), "Continuar" si hay una partida guardada, y las reglas detrás del enlace "Reglas". Se quitan las partidas rápidas.
- **Título** (Jere): "Polychess" y debajo "Ajedrez sin límites."
- **Tablero**: piezas más grandes en el hexágono; el tablero deja 10 px de margen para no quedar cortado; en 1 contra 1 no se marca la franja de turno en la fila de fondo (con piezas negras parecía un borde cortado; el turno se ve en el panel); el recuadro del registro no aparece vacío.

## 2026-12-28 (ajedrez de 3 en hexágono, v7.7)

- **Tablero**: el de la foto que mandó Jere (27/12): hexágono de 96 casillas en 6 cuadriláteros de 4×4, dos por jugador, jugadores en lados alternos (abajo, arriba a la izquierda, arriba a la derecha) y los otros tres lados libres. Dibujado deformado como en la foto: cada cuadrilátero se reparte en partes iguales.
- **Carriles** (Jere: "Los peones se mueven todo derecho por su 'carril' y coronan al llegar al final"; "la mitad de sus peones coronan hacia la derecha y la mitad hacia la izquierda"): cada columna mide 8 casillas, 4 en la zona propia y 4 en la del vecino; las columnas a-d llevan al fondo del jugador de la izquierda y las e-h al del de la derecha. Las filas miden 8 casillas dentro de la zona propia.
- **Torres** (Jere: "se mueven siempre entre casillas que compartan un lado plano, no a través de esquinas"): siguen su fila o su columna; en un tablero vacío siempre tienen 14 casillas.
- **Centro**: se tocan 6 casillas. Alfil y dama (Jere: "Los alfiles se mantienen siempre en su color"): la diagonal que llega al centro sigue por las dos casillas del mismo color, nunca por la de enfrente. Mi criterio, por defecto (Jere: "Te dejo que lo resuelvas"): una diagonal es dos pasos rectos en cualquier orden, así que rey y peón usan las mismas diagonales (el rey en una casilla del centro llega a 9 casillas); el caballo cae en toda casilla a la que se llegue con dos pasos rectos y uno de costado en cualquier orden (en una casilla del centro, 10 saltos; en el resto, como siempre). Comprobado en pruebas: todos los movimientos son reversibles y el alfil nunca cambia de color.
- **Turnos** (Jere): en sentido horario (abajo, arriba a la izquierda, arriba a la derecha) y empieza uno al azar.
- **Fila de fondo** (por defecto): dama a la izquierda del rey, como en el tablero común.
- **Reglas**: las de Polychess por defecto (Jere); las clásicas se pueden elegir como en los demás modos. Sin modo por equipos. En línea con el mismo servidor.

## 2026-12-28 (Stockfish, análisis y tablas en todos los modos)

- **Stockfish en el navegador** (Jere: "Esa estaría bueno que tenga stockfish y análisis posterior de partida, como lichess"): Stockfish 19 lite de un hilo (WASM, 1,87 MB), incluido en `vendor/stockfish/` porque un Web Worker tiene que venir del mismo sitio. Se descarga recién al jugar contra el motor o al analizar. Elegí la versión lite de un hilo porque funciona en GitHub Pages sin encabezados especiales (la de varios hilos los necesita) y pesa 50 veces menos que la completa (94 MB); es más débil que la completa pero muy superior a cualquier persona (por defecto).
- **Verificado en la PC de Jere** (28/12 16:19, Chrome 159 en Windows, 15 núcleos, prueba-motor.html): motor descargado e iniciado en 939 ms; profundidad 14 desde la posición inicial en 167 ms (578 mil posiciones por segundo); mate en 1 encontrado; 325 jugadas del motor legales en el juego; análisis correcto (8 posiciones en 182 ms).
- **Verificado en el teléfono de Jere** (28/12 16:20, Chrome 159 en Android 10, 7 núcleos): iniciado en 1.148 ms; profundidad 14 en 557 ms (174 mil posiciones por segundo, unas 3,3 veces más lento que la PC); mate en 1; 192 jugadas legales; análisis de 8 posiciones en 516 ms. Estimación: una partida de 80 jugadas tarda entre 5 y 15 s en el teléfono; el análisis muestra la barra de progreso y "Analizando posición N de M" mientras tanto.
- **Solo en 2 jugadores con reglas clásicas**: Stockfish no conoce las reglas de Polychess (captura del rey, enroque en jaque, pases) ni tableros de 3 o 4.
- **Contra Stockfish: 8 niveles** (por defecto, a confirmar): nivel de habilidad del motor 0, 3, 6, 9, 12, 15, 18 y 20, con profundidad 1, 2, 3, 5, 7, 9, 12 y 16, y como máximo 0,05 a 1,2 s por jugada. Nivel 3 por defecto. Solo en este dispositivo; deshacer vuelve hasta tu turno. Partida rápida "Contra Stockfish" en el inicio.
- **Análisis como lichess**: profundidad 13 (máximo 0,6 s) por posición (por defecto). Porcentaje de victoria = 50 + 50·(2/(1+e^(−0,00368208·cp)) − 1), con cp limitado a ±1000. Imprecisión / error / error grave cuando la jugada baja la probabilidad de ganar 5 / 10 / 15 puntos (lichess: 0,1 / 0,2 / 0,3 de "winning chances", leído en su código, modules/tree Advice.scala). Precisión por jugada con la fórmula de lichess (modules/analyse AccuracyPercent.scala); la precisión de la partida es el promedio simple (lichess usa una mezcla ponderada; simplificación). La constante 0,00368208 la tomé de memoria: no pude abrir el archivo de lichess que la define.
- **Licencia** (Jere: la elección queda a mi criterio; siempre código abierto): **GPL-3.0** para todo el repositorio (`LICENSE`). Es la licencia de Stockfish; así el proyecto y cualquier copia modificada quedan abiertos, y no hay que separar licencias. Stockfish va sin modificar, con su licencia y el enlace a su código fuente en `vendor/stockfish/README.md`.
- **Tablas en todos los modos** (Jere: "Sí sumá la regla de empate tras 50 movimientos vacíos o repetición de 3 veces la posición, para todos los modos"):
  - **30 jugadas** (Jere, 16:17: "Hagamoslo tras 30 jugadas vacías, así no se hace tan largo"; antes eran 50): 30 jugadas de cada jugador que sigue en juego, sin capturas ni movimientos de peón: 60 turnos entre 2, 90 entre 3, 120 entre 4. Un pase cuenta como turno. Cuento por jugador y no turnos sueltos porque con 4 jugadores 30 turnos serían 7 jugadas de cada uno. **Excepción (confirmada por Jere, 16:18: "Dejalo así"): 2 jugadores con reglas clásicas sigue en 50**, la regla del ajedrez de siempre y la que conoce Stockfish. Constantes `DRAW_MOVES` y `DRAW_MOVES_CLASSIC_DUO` en index.html.
  - **Misma posición**: mismas piezas en las mismas casillas, mismo jugador por mover, mismos derechos de enroque y de captura al paso, mismos jugadores en juego (las piezas grises cuentan como piezas), mismos pases usados y mismos duelos resueltos. Se guarda un resumen de 53 bits por posición, y se borran al haber una captura o un movimiento de peón (ninguna posición anterior puede volver).
  - **2 contra 2**: los duelos sin terminar quedan empatados; si un equipo ya había ganado su duelo, gana la partida (misma regla que ya tenía: "Si uno gana y el otro empata, es victoria para el equipo que ganó una partida").
  - Material insuficiente y ahogado siguen siendo solo de las reglas clásicas en 2 jugadores.
- **Ajedrez de 3 (hito 6, v7.7)**, respuestas de Jere: turnos en sentido horario con jugador inicial al azar; los alfiles siempre en su color (en el centro, la diagonal sigue por cualquiera de las dos casillas del mismo color); las torres solo entre casillas que comparten un lado; "Donde se juntan, se deforma a la vista, pero creo que funcionan igual las capturas y movimientos. Te dejo que lo resuelvas." Mi criterio (por defecto): el rey y el peón usan las mismas diagonales que el alfil; el caballo llega a toda casilla a la que se llega con dos pasos rectos y uno de costado, en cualquier orden. Dama a la izquierda del rey y tablero dibujado como el hexágono de la foto (por defecto).

## 2026-12-28 (2 jugadores y reglas)

- **2 jugadores en 8×8** (Jere): en este dispositivo y en línea, con 960 como opción y una partida rápida "Clásica · 1 contra 1". Usa los lugares 0 (abajo) y 2 (arriba); el 1 y el 3 no existen en esa partida.
- **Reglas como opción en todos los modos** (Jere: "Que sea también una opción, reglas de ajedrez clásico y reglas de Polychess"): clásicas = no se puede dejar el rey en jaque, no se enroca en jaque, el mate gana (en 4 jugadores, elimina, como en la v1), sin pases; en 2 jugadores además ahogado, triple repetición, 50 jugadas y material insuficiente son tablas. Polychess = captura del rey, enroque en jaque, pases opcionales.
- **Reglas por defecto: clásicas en 2 jugadores, Polychess en 4** (por defecto, a confirmar). Cada cantidad de jugadores recuerda la última elección.
- **Triple repetición simplificada** (por defecto): una captura al paso pendiente distingue la posición aunque no se pueda ejecutar; puede tardar una repetición más que el reglamento FIDE en casos raros.
- **Observación a decidir:** con reglas clásicas en 4 jugadores no hay regla de tablas, así que una partida puede no terminar nunca (en pruebas aleatorias de 1.500 jugadas ninguna terminó). Opciones: sumar la regla de 50 jugadas también en 4, o dejarlo así.
- **Resumen de reglas de Polychess en el inicio** (Jere): cinco líneas visibles en la segunda columna; el detalle completo sigue en "Reglas de esta versión".

## 2026-12-28 (tarde)

- **Todo gratuito, sin cobros ocultos** (Jere, imperativo: solo se paga algo si lo pide explícitamente y por triplicado). El servidor usa solo el plan Workers Free: Durable Objects con SQLite (el único tipo disponible en Free), sin registros del panel, sin otros productos. En Free, pasar un límite diario hace fallar los pedidos (error 1027 en Workers; "further operations may fail" en Durable Objects); no se factura. Cobrar requiere pasarse al plan Paid (mínimo 5 USD por mes), cosa que no se hace.
- **Pruebas automatizadas primero** (Jere: "Siempre automatizá los tests en medida de lo posible, primero con código y luego con vos"). La prueba del servidor desplegado corre sola en el navegador (prueba.html); a él solo le queda lo que no se puede automatizar (dispositivos y redes reales).
- **Las pruebas esperan por condición, no por tiempo fijo** (por defecto): la primera corrida contra el servidor real dio 5 fallas porque la prueba esperaba 100-150 ms y la latencia real es de ~200 ms. Se reproduce en local con `LAG=250 node tests/server_test.js`.

- **Subdominio del servidor: jereguedesm** (Jere, 15:25): el anterior derivaba de su mail; el nuevo es su usuario de GitHub, ya público.
- **Prueba automática contra el servidor desplegado: 33 de 33** (2026-12-28 15:31, Chrome 159 en Windows): latencia por jugada mediana 208 ms y p95 330 ms (282 jugadas), 9 a 11 pedidos facturables por partida completa. Falta solo la partida con 4 dispositivos reales en redes distintas para cerrar el hito del servidor.

## 2026-12-28 (respuestas de Jere, 14:14)

- **960 combinable con cualquier modo** (Jere): confirma lo provisorio.
- **Inicio con selección rápida y asistente de sala** (Jere): la pantalla de inicio ofrece 2 o 3 modos de los más jugados; crear sala lleva paso a paso: cantidad de jugadores → distribución de equipos → modo y sus detalles → jugar. Hito propio, después del servidor.
- **Empate por dos pases seguidos vale siempre** (Jere), también en todos contra todos.
- **Codo a codo: tablero de 16×14** (Jere, revisable), con lugar para que se muevan los alfiles.
- **Codo a codo: cualquier pieza captura a cualquier rival, siempre** (Jere).
- **Codo a codo: victoria con las reglas de Refuerzo o Bughouse**, elegidas en el menú (Jere).
- **Codo a codo: turnos 1-2-2-1** (Jere): un blanco, las dos negras y el otro blanco, como en el 2 contra 2, para que sea parejo.
- **Partidas rápidas del inicio** (por defecto, sin datos de uso todavía): todos contra todos, 2 contra 2 Refuerzo y 2 contra 2 Bughouse. Usan posición clásica y opciones por defecto (aviso sí, sin pases, sin niebla), con los colores y estilos guardados; no cambian lo elegido en el asistente.
- **Asistente en cinco pasos** (por defecto, a partir de lo pedido por Jere): jugadores → equipos → modo y detalles → ejércitos → jugar (en este dispositivo o crear sala). La niebla se ofrece en el paso 3 marcada "solo en línea" y no se aplica en una partida local.
- **Codo a codo: ubicación de los ejércitos** (por defecto, siguiendo los turnos 1-2-2-1 de Jere): 0 abajo a la izquierda, 1 arriba a la derecha, 2 arriba a la izquierda, 3 abajo a la derecha. Así se reutilizan los equipos (0+3 contra 1+2) y los duelos (0 con 2, 1 con 3) del 2 contra 2 cruzado, y cada uno tiene a su rival directo enfrente.
- **Codo a codo: orden de las piezas** (por defecto): cada ejército con la torre-caballo-alfil-dama-rey de siempre leída de izquierda a derecha, así la dama queda frente a la dama rival; la casilla de abajo a la izquierda de cada ejército es oscura, como en el ajedrez.
- **Codo a codo: la vista solo gira 180°** (por defecto): girar 90° un tablero rectangular lo deja fuera de la pantalla; cada dispositivo ve a su ejército abajo.
- **Codo a codo es solo por equipos** (por defecto): se elige en el paso "Equipos" del asistente.
- **Servidor autoritativo** (por defecto): la sala vive en el Durable Object, que valida cada jugada con el mismo motor que la página (copiado de index.html por tools/build-engine.js) y manda a cada dispositivo solo lo que ve. Así la partida no depende de que quien creó la sala siga conectado, y la niebla no se puede espiar.
- **Guardado de la sala en cada cambio** (por defecto): una fila escrita por jugada o mensaje; con el tope gratuito de 100.000 filas por día alcanza para unas 500 partidas diarias. Si hiciera falta, se guarda cada varias jugadas.
- **La conexión directa (P2P) queda como respaldo** hasta que el servidor pase la prueba de 4 dispositivos; después se retira.

## 2026-12-27

- Reglas base, 2 contra 2, niebla, pases y parejas: ver la lista de versiones en el README y el historial de commits.
