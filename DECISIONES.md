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
