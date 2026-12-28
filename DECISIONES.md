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

## 2026-12-27

- Reglas base, 2 contra 2, niebla, pases y parejas: ver la lista de versiones en el README y el historial de commits.
