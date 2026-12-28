# Servidor de salas de Polychess

Worker de Cloudflare con un Durable Object por sala. Cada sala guarda la partida, valida cada jugada con el mismo motor que la página (`src/engine.js`, copiado de `index.html` con `node tools/build-engine.js`) y le manda a cada dispositivo solo lo que puede ver (niebla incluida). Usa la API de hibernación de WebSockets: una sala sin movimiento no consume cómputo.

## Desplegar (una sola vez, desde el panel de Cloudflare)

No hace falta instalar nada ni pasar contraseñas o claves a nadie.

1. Crear una cuenta gratuita en Cloudflare.
2. En el panel: **Workers & Pages** → **Create application** → **GitHub** (autorizar el acceso de Cloudflare a la cuenta de GitHub, al menos al repo Polychess) → elegir el repo **Polychess**.
3. En la configuración del proyecto:
   - **Project name / Worker name:** `polychess` (tiene que coincidir con el `name` de `wrangler.jsonc`).
   - **Root directory** (en las opciones avanzadas, o después en Settings → Build): `server`
   - **Deploy command:** dejar el que viene, `npx wrangler deploy`.
4. **Save and Deploy**. Al terminar, el panel muestra la dirección del servidor, de la forma `https://polychess.<subdominio>.workers.dev`. Esa dirección es lo único que hace falta para conectar la página.
5. Opcional, para no gastar minutos de compilación en cada cambio de la página: en Settings → Build → **Build watch paths**, incluir solo `server/*`.

Desde ese momento, cada cambio que se suba a la carpeta `server/` de la rama `main` se despliega solo.

## Conectar la página

La dirección está en la constante `SERVER_URL` de `index.html` (hoy `https://polychess.jereguedesm.workers.dev`). Para usar otro servidor sin tocar el código: abrir la página con `?servidor=https://...`; con `?servidor=` vacío se usa la conexión directa entre dispositivos (P2P). El link de cada sala lleva ese parámetro cuando no es el servidor por defecto.

## Probar en local

```sh
cd server
npm install
npx wrangler dev --port 8787
# en otra terminal, desde la raíz del repo:
node tests/server_test.js http://127.0.0.1:8787
JSDOM_PATH=<carpeta con jsdom>/node_modules/jsdom node tests/online_server_test.js index.html http://127.0.0.1:8787
```

## Consumo del plan gratuito

Límites diarios del plan Workers Free según la [documentación de precios de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing): 100.000 pedidos, 13.000 GB-s de cómputo y 100.000 filas escritas; los mensajes entrantes por WebSocket cuentan 20 a 1.

Medido en las pruebas locales (8 partidas completas de 4 jugadores, entre 24 y 163 jugadas): entre 46 y 172 mensajes entrantes por partida, o sea entre 7 y 13 pedidos contando las 4 conexiones. La sala guarda su estado en cada cambio (una fila por jugada o mensaje de chat), así que el límite que se alcanza primero es el de filas escritas: unas 500 partidas por día. Para más, conviene guardar cada varias jugadas.

Cada dispositivo manda un `ping` cada 40 segundos para que la conexión no se corte; el servidor responde `pong` sin despertar a la sala.

Una sala sin actividad durante 7 días se borra sola.
