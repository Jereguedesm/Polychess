# Seguridad de Polychess

Revisión de seguridad hecha el 30/12/2026 en dos tiradas, a pedido de Jere: "Probemos proteger primero Polychess", siguiendo la de Tesela v8.3. Tirada 1 en la v8.9.2; tirada 2, más intensa ("Intenten hackear las webs si hace falta"), en la v8.9.3.
Cada hallazgo tiene su prueba automática en `tests/security_test.js` y `tests/security2_test.js` (jsdom y servidor local) o `tests/security_chromium_test.js` (Chromium real: la CSP y los marcos no existen en jsdom).
Las pruebas de abuso (mensajes y conexiones en masa) se corren solo contra servidores locales (`wrangler dev`); contra el servidor real solo corre `prueba.html`, que no hace carga masiva.

**Marcas**: *verificado* = lo comprobé con una prueba o un ataque de prueba; *estimación* = razonamiento sin prueba directa.

## Cómo correr las pruebas

```
cd server
G="--var GATE_PER_MIN:100000 --var GATE_PER_DAY:1000000 --var GATE_CREATES:100000"
npx wrangler dev --port 8787 --var IP_MAX:1000 $G
npx wrangler dev --port 8788 --var IP_MAX:5 $G --persist-to /tmp/wr2 --inspector-port 9230
npx wrangler dev --port 8789 --var IP_MAX:1000 --var GATE_PER_MIN:5 --var GATE_CREATES:3 --var ROOM_MSGS:60 --var ROOM_WRITES:15 --var CONN_MAX:40 --persist-to /tmp/wr3 --inspector-port 9231
cd ..
python3 -m http.server 8099
JSDOM_PATH=... node tests/security_test.js index.html
JSDOM_PATH=... node tests/security2_test.js index.html
PLAYWRIGHT_PATH=... CHROMIUM_PATH=... node tests/security_chromium_test.js http://127.0.0.1:8099
```

Después de cambiar el script de `index.html`: `node tools/csp.js` (actualiza el resumen sha256 de la CSP; la prueba avisa si quedó viejo).

## Hallazgos de la tirada 1

| # | Gravedad | Dónde | Hallazgo | Estado |
|---|---|---|---|---|
| 1 | Alta | Servidor y conexión directa | Hasta la v8.8, quien tenía el turno podía mover una pieza ajena mandando el mensaje a mano: el servidor no comprobaba de quién era la pieza. | Corregido en la v8.9 (*verificado*: "el servidor rechaza mover una pieza del rival en tu turno"). |
| 2 | Media | Cliente | `?servidor=` aceptaba cualquier dirección. Un link armado (`…?sala=X&servidor=https://otro-sitio`) mandaba a ese sitio la credencial del dispositivo, con la que después podía ocupar sus lugares en las salas del servidor real, y le dejaba mandar textos hechos a medida. | Corregido: solo el servidor oficial o uno en la propia computadora (localhost, para probar); cualquier otro se reemplaza por el oficial (*verificado*). |
| 3 | Media | Niebla de guerra | El estado que manda el servidor a cada equipo llevaba `reps`, los resúmenes de cada posición de la partida con todas las piezas. Probando las jugadas posibles del rival contra esos resúmenes se deducía su jugada tapada. También llevaba el fondo 960 de cada ejército (`setup`) y el contador de jugadas sin captura ni peón (`halfmove`, que avisa si el rival movió un peón). | Corregido: la vista con niebla no lleva esos datos y la última jugada no dice de qué casilla tapada salió la pieza (*verificado*: la prueba arma el ataque, que funciona con los datos completos y falla con la vista nueva). |
| 4 | Media | Servidor (cupo diario) | No había límites: una conexión podía mandar mensajes sin fin, una sala aceptaba conexiones sin fin y cada "hola" escribía en el almacenamiento. El plan gratuito de Cloudflare tiene un tope diario de pedidos compartido con Cuerda. | Mitigado: cada conexión puede mandar 60 mensajes seguidos y después 4 por segundo, y si se pasa se corta; hasta 12 conexiones por sala; hasta 60 conexiones nuevas por minuto y dirección IP; "hola" escribe solo si algo cambió (*verificado*). Ver riesgo residual R1. |
| 5 | Baja | Cliente | La credencial del dispositivo se hacía con `Math.random` (unos 50 bits, no criptográficos). | Corregido: 128 bits de `crypto.getRandomValues`. Las viejas siguen valiendo para no perder lugares en salas abiertas; con 50 bits al azar no se pueden adivinar por la red (*estimación*). El servidor rechaza credenciales de menos de 16 caracteres (*verificado*). |
| 6 | Baja | Cliente | Sin política de seguridad del contenido (CSP). Si alguna vez se colaba HTML ajeno, podía correr código. | Agregada: solo corre el script de la página (por su resumen sha256) y lo del propio sitio; conexiones solo al servidor de salas, a PeerJS y a localhost (*verificado* en Chromium: Stockfish y PeerJS andan, un manejador `onerror` inyectado no corre, un script de otro sitio no carga). |
| 7 | Baja | Cliente | Clickjacking: otra página podía meter el juego en un marco y poner botones encima. GitHub Pages no deja mandar la cabecera que lo impide. | Corregido con código: dentro de una página de otro sitio el juego no arranca y ofrece abrirse en su pestaña; dentro del mismo sitio (las pruebas de pantalla) sí (*verificado* en Chromium). |
| 8 | Baja | Dependencias | PeerJS se cargaba de cdn.jsdelivr.net: si ese sitio servía otro archivo, corría en la página. | Corregido: copia propia en `vendor/peerjs/` (1.5.5, MIT), bajada del registro de npm, que verifica su firma sha512 (*verificado*). |
| 9 | Baja | Servidor | Validaciones flojas: los colores de la sala no se comparaban con los conocidos; quien solo mira podía escribir en el chat con la partida empezada. | Corregido (*verificado*). |

### Revisado sin hallazgos (*verificado*)

- **XSS con datos de otros jugadores**: nombres de la sala y de los jugadores, chat general y de equipo, etiquetas de los reyes en Dobles, registro, panel, estadísticas y resultado se muestran como texto. La prueba crea salas con nombres y chats con HTML en 2 contra 2 con niebla y en Dobles, juega hasta el final y comprueba que no aparece ningún elemento inyectado en las cuatro pantallas.
- **Mensajes rotos, enormes o con tipos raros** (texto que no es JSON, listas, `null`, `__proto__`, más de 4096 caracteres): se ignoran y el servidor sigue andando.
- **Suplantación**: a cada dispositivo le llega solo su propia credencial; quien no tiene lugar no puede jugar, rendirse, ofrecer tablas, deshacer, cantar caída ni sacar un lugar; solo quien creó la sala la empieza.
- **Enlaces**: la página no abre enlaces a otros sitios; el código de sala se limpia a letras y números.
- **Secretos en el historial de git** (55 commits, todas las ramas): sin claves, tokens, contraseñas ni archivos `.env`; los commits no llevan datos personales.
- **Dependencias**: Stockfish 19 lite (GPLv3, en `vendor/`), PeerJS 1.5.5 (MIT, en `vendor/`, última versión publicada) y wrangler, que solo se usa para probar y desplegar. El servidor no tiene dependencias en producción.

## Hallazgos de la tirada 2

Ataques probados: anfitrión modificado en la conexión directa que manda datos armados; almacenamiento del navegador envenenado por otra página del sitio; nombres con caracteres invisibles; agotar el cupo gratuito con una sola dirección, con muchas conexiones y con muchas salas; pasar la cuenta por día esperando a que se reinicie el contador.

| # | Gravedad | Dónde | Hallazgo | Estado |
|---|---|---|---|---|
| 10 | Media | Cliente, conexión directa | El motivo de eliminación de cada jugador (`out`) entraba al panel como HTML. Un anfitrión modificado, o una partida guardada envenenada por otra página del sitio (R2), podía meter elementos en la página. La CSP impedía que corriera código (*verificado* en la tirada 1), pero sí se podían agregar imágenes o textos falsos. | Corregido: se muestra como texto (*verificado*). Además, todo estado que llega de afuera (conexión directa, servidor, partida guardada) pasa por `cleanState`, que revisa tablero, piezas, colores, estilos, nombres, registro y largos, y descarta lo que no tiene forma de partida (*verificado*: 5 ataques con estados armados o rotos, sin elementos agregados ni errores). |
| 11 | Media | Servidor (cupo diario) | Una sola dirección podía gastar buena parte del cupo gratuito del día: el límite de la tirada 1 era por instancia del Worker (Cloudflare reparte las conexiones entre muchas) y no había tope de salas ni de escrituras. Cuenta (*estimación*): una conexión a 4 mensajes por segundo durante un día son unas 345.000 escrituras, más que el tope gratuito, que creo que ronda las 100.000 filas escritas por día. | Corregido: contador por dirección en todo Cloudflare (un Durable Object "Gate" por dirección): 20 conexiones por minuto, 150 por día y 10 salas nuevas por día. Por sala y por día: 1.500 escrituras y 20.000 mensajes; por conexión, 4.000 mensajes en toda su vida (*verificado* con topes chicos en el servidor local; también que el conteo de salas del día sobrevive a reiniciar el servidor). Lo que puede gastar una dirección en un día (*estimación*): 10 salas × 1.500 escrituras = 15.000 escrituras, y unas 10.000 cuentas de pedidos por los mensajes (Cloudflare cuenta 20 mensajes como un pedido). Una partida larga de 4 usa unas 500 escrituras y 1.500 mensajes, así que los topes no la tocan. |
| 12 | Baja | Servidor y conexión directa | Los nombres y el chat aceptaban caracteres invisibles y los que dan vuelta el texto (U+202E), con los que se puede imitar el nombre de otro jugador. | Corregido: se sacan los caracteres de control y de formato (*verificado*). Las palabras muy largas del chat se cortan para no romper la columna. |
| 13 | Baja | Cliente | Las preferencias guardadas se usaban sin revisar el tipo (una lista o un nombre que no es texto rompían el arranque). | Corregido: se descartan (*verificado*: 3 almacenamientos envenenados, la página arranca sin errores). |

### Aceptado en la tirada 2

- **Niebla de guerra y jugadas inválidas** (*estimación*): si se intenta una jugada por una casilla tapada y una pieza oculta la bloquea, el servidor la rechaza, y eso revela que hay algo ahí. Pasa en toda variante con niebla que prohíbe atravesar piezas; ocultarlo obligaría a aceptar jugadas imposibles. Queda así.
- **Contador por dirección y redes compartidas** (*estimación*): muchas compañías de celulares en Argentina ponen a muchos clientes detrás de una misma dirección (CGNAT). Si varios desconocidos juegan Polychess desde la misma, comparten los topes. Con 150 conexiones y 10 salas por día, lo veo improbable.

## Riesgos que quedan (aceptados o para más adelante)

- **R1, cupo diario (estimación)**: desde la tirada 2 una sola dirección ya no alcanza, pero alguien decidido, con decenas de direcciones IP, todavía puede agotar el cupo gratuito del día. Las reglas de Cloudflare que lo frenarían del todo (WAF por dirección) son para dominios propios o pagas. Si pasa, el servidor deja de andar hasta el día siguiente y Cuerda también; **no hay cobros**, porque el plan gratuito sin medio de pago no factura: solo corta.
- **R2, mismo origen que Tesela y Cuerda (estimación)**: las tres páginas viven en `jereguedesm.github.io`, así que comparten `localStorage`. Si una tuviera un XSS, podría leer la credencial de Polychess. Las tres tienen CSP; separarlas del todo requiere un dominio propio por proyecto.
- **R3, ganchos de prueba**: `window.__polychess` queda en producción porque lo usa `prueba-pantalla.html` en el navegador de Jere. Solo muestra la vista propia (con niebla, la que ya filtró el servidor), así que no da ventajas en línea.
- **R4, conexión directa (P2P)**: quien crea la sala es la autoridad; un anfitrión modificado puede hacer trampa (en Dice Chess, también ver los dados y la formación del otro durante la compra, o elegir sus dados). Con el servidor de salas no: los dados salen del servidor y cada dispositivo recibe solo lo suyo (*verificado* en `tests/dice_server_test.js`). Es la opción de respaldo; el servidor de salas es el modo normal.
- **R5, latencia en el reloj**: el servidor cobra la ida y vuelta de la red al reloj de quien juega (unos 0,2 a 0,4 s por jugada). No es un problema de seguridad; compensarla queda para más adelante.

## Despliegue

El servidor cambió (8.9.3): Cloudflare lo toma solo del repositorio; `prueba.html` tiene que decir 8.9.3. La 8.9.3 agrega una clase de Durable Object (`Gate`) con su migración en `wrangler.jsonc`; el despliegue automático la crea solo, sin pasos a mano (*estimación*: lo confirma `prueba.html` cuando diga 8.9.3).
