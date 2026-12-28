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
- **Servidor autoritativo** (por defecto): la sala vive en el Durable Object, que valida cada jugada con el mismo motor que la página (copiado de index.html por tools/build-engine.js) y manda a cada dispositivo solo lo que ve. Así la partida no depende de que quien creó la sala siga conectado, y la niebla no se puede espiar.
- **Guardado de la sala en cada cambio** (por defecto): una fila escrita por jugada o mensaje; con el tope gratuito de 100.000 filas por día alcanza para unas 500 partidas diarias. Si hiciera falta, se guarda cada varias jugadas.
- **La conexión directa (P2P) queda como respaldo** hasta que el servidor pase la prueba de 4 dispositivos; después se retira.

## 2026-12-27

- Reglas base, 2 contra 2, niebla, pases y parejas: ver la lista de versiones en el README y el historial de commits.
