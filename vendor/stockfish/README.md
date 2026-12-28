# Stockfish 19 (lite, un hilo, WASM)

Motor de ajedrez que usa Polychess para jugar contra la computadora y para analizar partidas de 2 jugadores.

- Origen: paquete npm `stockfish` 19.0.2 (Nathan Rugg, https://github.com/nmrugg/stockfish.js), compilación de Stockfish 19 (https://github.com/official-stockfish/Stockfish).
- Archivos sin modificar: `stockfish-19-lite-single.js` (28.360 bytes) y `stockfish-19-lite-single.wasm` (1.845.971 bytes).
- SHA-256:
  - `stockfish-19-lite-single.js`: 2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c
  - `stockfish-19-lite-single.wasm`: ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de
- Licencia: GNU GPL versión 3 (texto completo en `Copying.txt`).
- Código fuente correspondiente: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2 (versión 19.0.2) y https://github.com/official-stockfish/Stockfish.

Polychess lo carga en un Web Worker y se comunica con él por el protocolo UCI (texto), solo cuando hace falta.
