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

## 2027-01-01 (v9.4: formaciones al azar siempre defendidas en Dice Chess)

- **Azar defendido** (Jere: "Cambiemos a azar con posiciones siempre defendidas"): el botón "Al azar" y la formación que se arma sola cuando se acaba el tiempo sin piezas compran al azar como antes, pero cada pieza queda en una casilla defendida por el propio ejército; si una pieza nueva corta la defensa de otra, la que queda suelta se saca. Por defecto: se prefieren casillas defendidas por otra pieza y no solo por el rey (el rey no puede recapturar si la pieza que captura está defendida). Sigue sin asegurar gastar todo (Jere, 31/12): usa en promedio el 96,8 % de los puntos (antes, 100 %).
- **Dato** (`tools/sim_dice.js`, 5.000 partidas, misma semilla): al azar contra al azar, blancas gana material en su primera jugada en 3,0 % de las partidas (antes 15,5 %), captura gratis 1,1 % (antes 13,9 %), dama gratis 0,1 % (antes 1,4 %), da vuelta la ventaja 1,3 % (antes 7,0 %). Formaciones al azar con alguna pieza suelta: 0 de 20.000 (antes 89,6 %). Lo que queda son cambios normales (por ejemplo, peón por caballo defendido) y defensas que el rey no puede cumplir.
- Servidor 9.4: el cambio también corre en el servidor, que arma la formación al azar cuando se acaba el tiempo.

## 2027-01-01 (v9.3: íconos en lugar de texto y giro automático en 1 contra 1)

- Jere aprobó la estética v9.2 ("se ve fresco y agradable a la vista").
- **Menos texto** (Jere: "Intentá que haga la menor cantidad de texto posible en botones e interfaces. Si es posible arreglar las cosas con un logo, mejor aún"): los botones de la partida (girar, dar vuelta, giro automático, rendirse, tablas con "½", deshacer, pasar, inicio/salir), los de la compra de Dice Chess (tirar, al azar, listo), aceptar/rechazar y enviar en el chat son íconos dibujados en SVG; el nombre queda al pasar el mouse y para lectores de pantalla. Van en una sola fila. El inicio muestra solo el título de cada botón con un ícono (la explicación queda al pasar el mouse); la marca de la barra ya no dice "Inicio". Por defecto: los dibujos de los íconos; "Tablas" como "½" (la convención del ajedrez); los títulos de la pantalla de crear partida y las explicaciones de cada opción no cambian, porque ahí un ícono sería ambiguo.
- **Giro automático en 1 contra 1** (Jere: "Que se pueda activar el giro automático en las partidas 1v1 de todos los modos también, pero que venga apagado por default, como en las demás"): el botón está en 8×8, circular de 2, Dice Chess y Dobles; de a 2 siempre arranca apagado, aunque la opción del menú esté activada para los modos de 3 o 4 (que la sigue ocultando de a 2, como pidió el 28/12).
- **Simulación de la primera jugada de Dice Chess** (Jere: "Simulalo, es bueno trabajar con datos"): `tools/sim_dice.js`, motor real, reglas sin cambios, 4 formas de armar el ejército (azar = botón "Al azar", automática = la de Stockfish, sensata = defiende cada pieza con peones delante, grandes = sin peones), semilla fija. Dato (5.000 partidas por par): con formaciones sensatas o automáticas, blancas gana material en su primera jugada en 0–0,5 % de las partidas; con "Al azar" contra "Al azar", en 15,5 % (dama gratis 1,4 %) y da vuelta la ventaja de material en 7 %. Lo que decide es la formación de quien recibe la captura, no quién empieza. Sin cambios de reglas: queda a decisión de Jere.
- **Barra vacía de la captura de Jere** (no era intencional): en el teléfono la lista de jugadas sin jugadas quedaba como una barra vacía; ahora no se muestra. El aviso de quién juega con blancas en Dice Chess ya no usa el color de error y es más corto.

## 2027-01-01 (v9.2: estética propia en madera clara y logo nuevo)

- **Paleta** (Jere: "estilo propio a la aplicación, con paleta de colores marrón claro, tipo madera. Que sea menos genérica"; aclaró: "Me refiero a los colores de fondo e interfaces. Para que no sea todo gris genérico. Los diseños de piezas y tableros están bien ya"): fondo de arce claro con una veta muy suave (hecha con CSS, sin imágenes), paneles color papel, botones secundarios de madera más oscura, botón principal nogal, texto marrón oscuro. Los tableros, las piezas, las marcas del tablero y el gráfico de análisis no cambian. Por defecto: la veta queda apenas visible para no competir con el tablero.
- **Inspiración en Tesela** (Jere: "Me gustó el diseño estético de Tesela, podés inspirarte"): superficies lisas, papel cálido, títulos con serifa (Georgia) y líneas finas en lugar de sombras fuertes. Por defecto: la letra de la interfaz sigue siendo la del sistema; solo el nombre y los títulos van con serifa.
- **Logo nuevo** (Jere: "El logo es bastante tosco y lowress ahora mismo"; "Podés cambiar el logo"): vectorial, un tablero en cruz (el de 4 jugadores) con los bordes de los cuatro colores y una corona al centro. Reemplaza al escudo en el inicio, en la barra de la partida (logo.svg) y en la pestaña del navegador. Por defecto: el diseño.

## 2027-01-01 (v9.1: optimización, Dice Chess con dados a mano, regla de los 30 s)

- **Optimización** (Jere: "Optimizá todo 10x, manteniendo funcionalidades"): se midió antes y después con el mismo método (`tools/bench.js`, `tools/bench_chromium.js`). Cambios: copia del estado sin JSON (6 veces más rápida, idéntica, *verificado* en `tests/perf_test.js`); el tablero y la lista de jugadas se redibujan solo donde cambian; en línea, a los dispositivos de la v9.1 se les manda solo lo nuevo del registro, el tablero en texto y sin lo que no cambia (compatible con versiones anteriores, que siguen recibiendo todo). La tabla de resultados va en el reporte, no en el repo (Jere).
- **Dice Chess: 3 tiradas de un dado** (Jere, 1/1: "que sean 3 tiradas de un dado en lugar de dos de dos. Creo que va a estar más balanceado"), **a mano, con botón y animación**. Los dados los tira el servidor (o quien creó la sala) y se muestran de a uno.
- **Tiempos de Dice Chess** (Jere: "10 segundos para tirar cada dado (roll automático si no se clickea) y luego 40 segundos para ordenar el material. Random si no se clickea (con botón de randomizar también. No asegura que se consuma todo el material)"). Cada jugador tiene sus propios plazos. Confirmado por Jere ("Correctas ambas"): si se acaba el tiempo con la formación a medio armar, se respeta; el azar entra solo si no puso nada; el botón "Al azar" reemplaza la formación entera. Stockfish tira solo.
- **Regla de los 30 s en línea** (Jere: "Si jugando online alguien no mueve luego de 30 segundos de comenzada la partida, pierde automáticamente"; confirmado: en todos los modos en línea, desde el primer turno de cada uno, en multijugador cae su rey y sigue la partida, y con reloj también; y "solo para el primer movimiento de cada jugador"). La hace cumplir el servidor; sin servidor, quien creó la sala.
- **Próximo** (Jere): estética propia con fondos e interfaz en marrón claro tipo madera y logo nuevo; tableros y piezas quedan como están.

## 2026-12-31 (v9.0.1: vista de Dice Chess verificada)

- **Cada uno ve su formación tal cual la armó** (Jere, 23:38: "Cada uno arma su posición y debe verse tal cuál siempre. Se sortean los colores, pero no se gira nada"): así funcionaba la v9.0 (*verificado* en Chromium, casilla por casilla, en línea, contra Stockfish y en este dispositivo). La "media vuelta" de la v9.0 era solo cómo se guarda en el tablero la formación de negras, para que desde su lado se vea igual; desde el punto de vista de cada jugador, nada se gira.
- **Girar el tablero** (Jere: "tenés que poder girarlo sin que nada se rompa"): probado en la partida (vista, jugadas tocando las casillas, ida y vuelta) en los tres modos; durante la compra no hay tablero que girar (se arma siempre desde el propio lado) y el botón no hace nada.

## 2026-12-31 (v9.0: Dice Chess)

- **Dice Chess** (Jere, 31/12 22:44 y 22:56): 1 contra 1 en 8×8; cada uno arranca solo con el rey, tira 2 veces 2 dados y compra con la suma (dama 9, torre 5, alfil 3, caballo 3, peón 1). Sus palabras sobre el reparto: "Creo que jugar con material de menos es parte de la diversión. Sí me gusta que juegue con blancas quién tiene menos material." Dados propios para cada uno.
- **Compra** (Jere): 40 s totales o hasta que los dos den el listo, con niebla siempre sobre las dos filas del otro (Jere, 23:25: "Que la niebla solo afecte las dos filas de cada jugador durante la fase de compra"; tampoco se ven sus dados) y piezas grises ("Que las piezas sean grises entonces durante la fase de compra"); se puede revender; puntos sobrantes se pierden; sin tope por tipo ("También podés tener un súper ejército de peones"); al terminar el tiempo vale lo que está puesto.
- **Colocación** (Jere): filas 1 y 2; peones también en la primera, con doble salto desde cualquier lugar en su primer movimiento; rey donde quiera en la primera fila; sin enroque.
- **Primera jugada de cada uno: no se puede capturar ni dar jaque al rey** (propuesta del canal, Jere: "Ok"). Un jaque que ya venía de las formaciones no cuenta como dado (por defecto): en reglas clásicas, el que lo recibe lo resuelve en su jugada.
- **Reglas clásicas o de Polychess** (Jere). Contra Stockfish, solo clásicas, como el resto del modo contra Stockfish (por defecto; el selector no se muestra con una sola opción).
- **"Menos material" = menos puntos gastados en el tablero; empate = color al azar** (por defecto del canal, sin confirmar).
- **La formación de negras se gira media vuelta** (confirmado por Jere el 31/12 a las 23:43: "Dejala así", frente a la alternativa de espejo de filas): cada uno la arma viéndola desde su lado, y así la ve igual al jugar. Consecuencia: los reyes no quedan necesariamente enfrentados en la misma columna.
- **También en este dispositivo y contra Stockfish** (por defecto del canal): de a dos, cada uno arma por turno con un aviso para que el otro no mire; Stockfish arma su ejército con un reparto automático (dama si alcanza, torres, menores y peones en la segunda fila).
- **Stockfish y posiciones imposibles** (por defecto, *verificado*): Stockfish 19 se cierra con peones en la primera u octava fila, más de 8 peones o el rey de quien no mueve atacado. Se le manda la posición sin esos peones (los de la fila de fondo y, si sobran, los menos avanzados); el rival de Stockfish juega una jugada propia cuando la de Stockfish no vale, y el análisis marca esas evaluaciones como aproximadas.
- **Servidor 9.0**: la compra vive en el servidor (dados con su azar, formaciones solo para su dueño); guarda en el almacenamiento solo al empezar, con cada listo y al terminar (pocas escrituras por partida).

## 2026-12-30 (v8.9.3: tirada 2 de seguridad)

- **Tirada 2, más intensa** (Jere, por el canal principal: "hagan ambos otra tirada más intensa todavía. Intenten hackear las webs si hace falta"): ataques solo contra el sitio propio y servidores locales; contra el servidor real, solo `prueba.html`. Detalle en SECURITY.md (hallazgos 10 a 13).
- **Todo estado que llega de afuera se revisa antes de usarlo** (por defecto): conexión directa, servidor y partida guardada pasan por `cleanState`. Motivo: el almacenamiento se comparte con las otras páginas del sitio y en la conexión directa el anfitrión puede estar modificado.
- **Topes por dirección IP en todo el servidor** (por defecto): 20 conexiones por minuto, 150 por día, 10 salas nuevas por día, con un Durable Object "Gate" por dirección. Motivo: el tope de la tirada 1 era por instancia del Worker y no frenaba a una sola dirección.
- **Cupos diarios por sala** (por defecto): 1.500 escrituras y 20.000 mensajes; 4.000 mensajes por conexión. Una partida larga de 4 usa unas 500 escrituras y 1.500 mensajes (*estimación*). Al pasar el de escrituras, la sala sigue andando sin guardar y avisa; al pasar el de mensajes, se cierra hasta el día siguiente.
- **Nombres y chat sin caracteres invisibles ni de dirección del texto** (por defecto): evitan imitar el nombre de otro jugador.
- **Se acepta que la niebla revele piezas por jugadas rechazadas** (por defecto): ocultarlo obligaría a aceptar jugadas imposibles.

## 2026-12-30 (v8.9.2: tirada 1 de seguridad)

- **Revisión de seguridad completa** (Jere, por el canal ingeniero: "Decile a Polychess que haga una tirada de pruebas de seguridad intensivas como hiciste vos. Probemos proteger primero Polychess... Intenten hackear las webs si hace falta"). Reporte por gravedad en SECURITY.md; pruebas en tests/security_test.js y tests/security_chromium_test.js.
- **?servidor= solo acepta el servidor oficial o localhost** (por defecto): un link armado podía mandar la credencial del dispositivo a otro sitio. Cualquier otra dirección se reemplaza por la oficial, sin preguntar (preguntar no protege a quien acepta sin leer).
- **Niebla: el servidor ya no manda reps, setup ni halfmove** (por defecto): con los resúmenes de posiciones se deducían las jugadas tapadas del rival (lo comprobé con un ataque de prueba).
- **Límites contra abusos** (por defecto): 60 mensajes seguidos por conexión y después 4 por segundo (al pasarse se corta), 12 conexiones por sala, 60 conexiones nuevas por minuto y dirección IP. Los valores dejan jugar bala con premoves y correr prueba.html; no alcanzan para frenar un ataque con muchas direcciones (riesgo R1 en SECURITY.md, sin costo porque el plan gratuito solo corta).
- **CSP con resumen sha256 del script** (por defecto): tools/csp.js lo pone; hay que correrlo después de cada cambio del script, y security_test avisa si quedó viejo. Estilos en línea permitidos (la página los usa en todos lados y el riesgo es bajo).
- **PeerJS en copia propia** (por defecto) en vez del CDN.
- **Credencial con crypto.getRandomValues** (por defecto); las viejas se conservan para no perder lugares en salas abiertas.
- **Con la partida empezada, el chat es solo para quienes juegan** (por defecto): quien mira no puede escribir.
- **Servidor 8.9.2**: Cloudflare lo toma del repositorio; prueba.html tiene que decir 8.9.2.

## 2026-12-30 (v8.9.1: nombres sobre los reyes en Dobles y prueba de deshacer)

- **Etiqueta con el nombre sobre cada rey en Dobles; la del turno se ilumina** (Jere, 30/12 01:43: "Debería haber alguna indicación lumínica para saber a quién le toca mover de un mismo equipo... los reyes tengan una pequeña etiqueta con el jugador encima... y que sea el nombre el que se pinte con su turno"). Por defecto, confirmados por Jere con 👍: en línea va el nombre que puso cada uno al entrar y, si no puso ninguno, "Blanco 1", "Negro 2", etc.; también se ve en las partidas en un solo dispositivo; si el rey cae, la etiqueta queda apagada y tachada. Formato (por defecto): una pastilla chica en el borde de arriba de la casilla del rey, dorada con brillo para quien tiene el turno; no recibe clics y gira con la vista para leerse derecha.
- **Deshacer en línea: el servidor estaba bien; la prueba esperaba mal** (verificado). En la prueba de Jere falló "a los 10 s caduca y aceptarlo después no deshace nada". El servidor compara con su propia hora y rechaza toda respuesta que llegue pasados los 10 s. La prueba esperaba que apareciera "un pedido" en la pantalla de Ana, que podía ser el anterior todavía sin borrar, y después dormía 10,3 s fijos; con la red real, si el pedido de Beto tardaba más en llegar al servidor que la respuesta de Ana, la respuesta llegaba antes de los 10 s del servidor. Ahora espera el pedido de Beto y duerme lo que el servidor dice que le queda, más 0,7 s. No hace falta volver a desplegar el servidor.
- **Reloj: la tolerancia de la prueba sigue a la red** (por defecto). El servidor cobra desde que empieza el turno hasta que le llega la jugada, así que la ida y vuelta de la red se descuenta del reloj (14161 ms en vez de 14500 en la prueba de Jere, con una ida y vuelta de unos 330 ms). La prueba ahora mide la ida y vuelta en la misma conexión y tolera eso más 250 ms. Compensar la latencia como lichess queda para más adelante si molesta en partidas rápidas.

## 2026-12-29 (v8.9: modo Dobles, 2 contra 2 en 8×8 con piezas compartidas)

- **Modo nuevo** (Jere, 21:36: "un modo híbrido, en el que se juegue bajo un tablero y disposición normal, pero que se juegue 2v2 y que ambos jugadores de un mismo equipo compartan las mismas piezas"): tablero de 8×8, cada pareja comparte un ejército. Motivo suyo: "estarían obligados a coordinarse y jugar en equipo", con un tablero "cómodo y conocido".
- **Nombre: Dobles** (por defecto, propuesta mía): corto, en español y conocido por el tenis. En el menú: "2 contra 2 en 8×8 (Dobles)".
- **Turnos Blanco 1, Negro 1, Blanco 2, Negro 2** (Jere: "Los turnos se repartirían entre Blanco y negro normalmente, pero cada jugador de un mismo equipo movería la mitad de los turnos").
- **Dos reyes normales en lugar de la dama** (Jere, 22:02: "Mejor, que sean dos reyes normales. Para no complicar").
- **Cada uno tiene su rey; el resto se comparte** (Jere: "todos tienen un rey único y luego el resto de las piezas compartidas con el compañero"). Por defecto: el rey de e1/e8 es del primero de la pareja y el de d1/d8, del segundo. Nadie puede mover el rey del compañero.
- **Solo reglas de Polychess** (Jere: "polychess exclusivo"): se pierde cuando te comen el rey, sin restricción de jaque. No aparece el selector de reglas.
- **Se puede coronar dama** (Jere: "Sí se puede coronar dama").
- **Enroque: los dos reyes, hacia cualquier lado, sin atravesarse** (Jere, 22:05: "Ambos reyes pueden moverse libremente, pero no atravesarse"). Se aplica la regla de siempre: el rey va dos casillas hacia la torre y la torre pasa a la casilla que cruzó (rey de d1 largo: d1→b1 con la torre a c1; corto: d1→f1 con la torre a e1). Todo el camino entre el rey y la torre tiene que estar libre, así que ningún enroque pasa por la casilla del otro rey mientras siga ahí. Reemplaza el default del coordinador (el de e solo corto, el de d solo largo).
- **Normal y Muerte súbita** (Jere: "Misma idea que con los otros"; "En normal, cuando cae un rey de un equipo, el otro pasa a jugar solo"). En Normal, las piezas compartidas pasan al compañero (no quedan grises) y desde ahí juega todos los turnos del equipo; los equipos se siguen alternando (Blanco, Negro, Blanco, Negro).
- **Comunicación: marcas de clic derecho compartidas 3 segundos** (Jere: "Que las indicaciones con click derecho sí las vea el compañero y desaparezcan tras 3s. Luego se hablarán por discord"). Por defecto: la marca nueva le llega solo al compañero (el servidor no la guarda ni se la manda a nadie más) y en su pantalla se borra a los 3 s; las propias siguen como siempre (se borran con clic izquierdo o al jugar). En teléfono no hay clic derecho todavía, así que desde el teléfono no se mandan marcas.
- **Sin chat de equipo en Dobles** (por defecto, del coordinador): solo las marcas compartidas; el chat general queda.
- **Sin 960 ni niebla en Dobles** (por defecto): con dos reyes y piezas compartidas el 960 obliga a decidir cómo se sortean y cómo enroca cada rey; queda para más adelante si Jere lo quiere. La niebla no tiene sentido con un solo ejército por pareja a la vista de los dos.
- **Al paso, solo en la jugada siguiente del otro equipo** (por defecto): como en el ajedrez de siempre. En los otros modos sigue valiendo hasta que el dueño del peón vuelva a mover.
- **Color por pareja** (por defecto): en Más opciones se eligen dos colores (abajo y arriba), los mismos que en 1 contra 1; los compañeros llevan el mismo color y se llaman "Blanco 1" y "Blanco 2".
- **Arreglo de seguridad en el servidor y en la conexión directa** (por defecto): hasta la v8.8, el servidor no comprobaba de quién era la pieza que se movía, así que quien tenía el turno podía mover una pieza ajena mandando el mensaje a mano. Ahora la pieza tiene que ser de quien tiene el turno (o compartida, en Dobles). La interfaz nunca lo permitía, así que en partidas normales no pasó.
- **Servidor 8.9**: Cloudflare lo toma del repositorio solo; prueba.html tiene que decir 8.9.
- **Pendiente para más adelante** (Jere): modo 2 contra 1 contra Stockfish (Stockfish con su dama), con 4 niveles de dificultad seguidos.

## 2026-12-29 (v8.8: 2 contra 2 Normal o Muerte súbita)

- **Fuera Refuerzo y Bughouse; quedan Normal y Muerte súbita** (Jere, 21:28: "Eliminá la variante de refuerzo en el modo 2v2 y quede normal o muerte súbita / Normal: si cae uno, sus piezas quedan grises. Se juega hasta que caigan los dos de un mismo equipo. / Muerte súbita: se juega hasta que caiga el primer rey."). Muerte súbita reemplaza a Bughouse con otro nombre y la misma condición de victoria.
- **También en codo a codo** (Jere, 21:32: "Sí, también ahí").
- **Caer = perder el rey, rendirse o quedarse sin tiempo** (por defecto): las tres cuentan igual en las dos reglas. En Normal, quien cae deja sus piezas grises, inmóviles y capturables por el otro equipo (como en todos contra todos); su compañero no las captura, porque nunca se captura al compañero.
- **Con reglas clásicas, el mate hace caer y el ahogado pasa el turno** (por defecto): antes el ahogado empataba el duelo; sin duelos, eliminar a alguien por ahogado le daría ventaja al rival. Pasar el turno es lo que ya pasa con reglas de Polychess cuando alguien no tiene jugadas; dos pases seguidos siguen siendo empate.
- **Todas las tablas son empate general** (por defecto): dos pases seguidos, triple repetición, 30 jugadas sin captura ni peón y acuerdo. Ya no hay "duelo ganado" que desempate: con la regla Normal, tener un jugador más en pie no gana la partida si queda trabada. Motivo: la regla de Jere solo da la victoria cuando caen los dos de un equipo.
- **Sin duelos en el estado ni en las estadísticas** (por defecto): la fila "Duelo" pasa a "Resultado" (Ganó / Perdió / Empate, con "· cayó" para quien cayó). El panel dice "Cayó (motivo)".
- **Nombres viejos aceptados** (por defecto): una sala o partida pedida con "refuerzo" queda en Normal y con "bughouse" en Muerte súbita, por si alguien tiene abierta una versión anterior.
- **Partidas guardadas con Refuerzo o Bughouse no se continúan** (por defecto): se descartan al abrir el inicio. Mantener las reglas viejas solo para reanudarlas costaba más código que el que valía.
- **Servidor 8.8**: el servidor valida la regla nueva y ya no acepta "colocar dama". Cloudflare lo toma del repositorio solo; prueba.html tiene que decir 8.8.

## 2026-12-29 (v8.7.1: cabezas de flecha más chicas)

- Jere (17:48): "Ligeramente más pequeñas las cabezas de las flechas, un 12%". La cabeza pasa de 4 a 3,52 veces el grosor de la línea, en largo y en ancho. El grosor de la línea no cambia.

## 2026-12-29 (v8.7: partidas por tiempo)

- **Reloj** (Jere: "Tampoco hay modo de juego por tiempo").
  - En Crear partida, debajo de Jugadores, hay un selector con los ritmos de lichess (por defecto): Bala 1+0 y 2+1; Blitz 3+0, 3+2, 5+0 y 5+3; Rápida 10+0, 10+5 y 15+10; Clásica 30+0 y 30+20.
  - "Personalizado" permite de 0,25 a 180 minutos y de 0 a 60 s de incremento.
  - Sin reloj sigue siendo lo que viene elegido.
  - Vale para todos los modos: en el dispositivo, contra Stockfish y en línea con el servidor.
- **Reglas del reloj** (por defecto, como lichess):
  - La primera jugada de cada uno no gasta tiempo.
  - Después se descuenta lo usado y se suma el incremento. Pasar el turno también gasta.
  - Sin tiempo, se pierde: de a 3 o 4 el jugador queda eliminado y en 2 contra 2 pierde su duelo.
  - De a 2 con reglas clásicas, si al rival solo le queda el rey, o rey y un caballo o un alfil, son tablas (regla de la FIDE).
  - Deshacer no devuelve el tiempo gastado.
- **En línea, sin pedidos extra al servidor**: el servidor anota a qué hora empezó cada turno y descuenta el tiempo cuando llega la jugada, que ya viajaba.
  - Cada estado lleva cuántos ms pasaron desde el comienzo del turno. Cada dispositivo cuenta desde ahí con su propio reloj, así no importa que las horas de los dispositivos difieran.
  - Si alguien no juega, cuando su reloj llega a 0 el dispositivo manda un único aviso. El servidor lo acepta solo si el tiempo realmente se terminó.
  - En la conexión directa entre dispositivos (P2P, sin servidor) no hay reloj.
- **Contra Stockfish con reloj**: el motor sigue usando su reloj de calibración (60 s + 0,6 s), pero nunca piensa más de lo que le queda en el reloj de la partida, con 0,4 s de margen.
- **Pantalla**:
  - De a 2 con reloj aparece la lista de jugadores con los dos relojes, el rival arriba y el propio abajo, como en lichess.
  - El reloj que corre se resalta en dorado; con menos de 20 s se pone rojo y muestra décimas.
  - De a 3 o 4, cada fila de la lista lleva su reloj.
- **Pruebas**:
  - Motor: primera jugada gratis, descuento con incremento, caída, tablas sin material, eliminación de a 4.
  - Interfaz: reloj personalizado 1+0, descuento con hora simulada, reloj resaltado, caída a cero.
  - Servidor: 7 comprobaciones, entre ellas que un aviso de caída antes de tiempo no hace nada.
  - Pantallas: 443 comprobaciones en Chromium, con partidas con reloj y el reloj personalizado abierto en Crear partida.

## 2026-12-29 (v8.6: flechas, círculos y premove)

- **Flechas y círculos con clic derecho**, como en lichess (Jere: "Todavía no se puede hacer anotaciones con click derecho como en lichess o ches.com. Deberían borrarse con un click izquierdo o al mover").
  - Arrastrar con el botón derecho dibuja una flecha; un clic derecho, un círculo.
  - Colores (por defecto, como lichess): verde sin teclas; rojo con Shift o Ctrl; azul con Alt; amarillo con Shift y Alt.
  - Repetir la misma marca la borra. Todas se borran con un clic izquierdo en el tablero o cuando alguien juega.
  - Funcionan en todos los tableros, porque se dibujan sobre el centro de cada casilla, y giran con el tablero.
  - En teléfono no hay clic derecho; queda para más adelante.
- **Premove** (Jere: "Tampoco hay... opción de premove").
  - Fuera de turno se elige pieza y destino; quedan marcados en naranja.
  - Cuando llega el turno, se juega solo si sigue siendo legal; si corona, corona dama.
  - Uno por jugador (por defecto, como lichess). Se cancela con clic derecho o con un clic en otra casilla.
  - Destinos posibles: los de ahora más los que se abren si se van las piezas rivales.
  - Solo cuando la otra parte no juega en el mismo dispositivo: en línea o contra Stockfish. En una partida local con todos en el dispositivo no tiene sentido.
  - Por ahora con dos clics, no arrastrando.
- **Pruebas**: tests/tablero_chromium_test.js usa un mouse real en Chromium. Hace marcas con Shift y Alt, borra con clic izquierdo y al jugar, y prueba el premove contra Stockfish, que se juega solo y se cancela con clic derecho. 14 comprobaciones OK. online_test.js pasa de "fuera de turno no se puede seleccionar" a "fuera de turno queda como premove".

## 2026-12-29 (v8.5: panel, apertura, pedir deshacer, carteles y Más opciones)

Pedidos de Jere del 29/12 (16:18 a 16:22). Plan por versiones (por defecto): v8.5 panel y menús; v8.6 flechas, círculos y premove; v8.7 reloj. Terminado para cada una: pruebas automáticas al día (incluida la de pantallas en Chromium) y la versión publicada; después, la prueba de Jere.

- **Lista de jugadas compacta** (Jere: "debería ser más compacto y seguir la notación por número, no diciendo blanco/negro"). De a 2: "1. e4 e5", una fila por número. De a 3 o 4 (por defecto): una fila por vuelta, una columna por jugador y el punto de color arriba de cada columna. Fuera de las reglas clásicas, cada jugada se anota como pieza, captura y casilla de llegada ("Nxk5"); la jugada completa queda al pasar el mouse. Los avisos (tablas, rendición, eliminaciones) van en una línea aparte. En teléfono, la lista va en una sola línea que se desplaza de costado.
- **Turno** (Jere: "La marca del tablero alcanza para ver quién va"; los carteles "solo deberían estar en modos complicados de entender y seguir, y mejor hechos"). Sin cartel TURNO en ningún modo. El cartel queda solo para el resultado y para indicar dónde colocar la dama de refuerzo.
  - De a 2 en el dispositivo: sin lista de jugadores.
  - De a 2 en línea: la lista queda, para nombres y conexión, sin marcar el turno.
  - De a 3 o 4 (por defecto): una barra del color del jugador en su fila, sin el texto "Juega".
- **Nombre de la apertura en vivo**, solo de a 2 con reglas clásicas (Jere: "que etiquete la apertura como en otras plataformas, en el modo clásico").
  - Datos: lichess chess-openings (3865 aperturas, dominio público / CC0), en vendor/openings/*.tsv. tools/build-openings.js los pasa a vendor/openings.json (450 KB), que se descarga la primera vez que hace falta.
  - Se muestra la última posición de la partida que tiene nombre, como en lichess. También aparece en el análisis.
- **Pedir deshacer en línea** (Jere: "No debería haber opción de deshacer en el modo online... Sí debería haber solicitud de deshacer, que el otro puede aceptar o no y caduca en 10 segundos").
  - Deshacer directo ya no aparecía en línea. Sigue en partidas en el dispositivo y contra Stockfish.
  - Deshace todo desde la última jugada de quien lo pidió (por defecto, como lichess: si el rival ya respondió, se deshacen las dos).
  - Tienen que aceptar todos los que siguen en juego, igual que las tablas (por defecto). Se cae con la próxima jugada o si alguien lo rechaza.
  - El servidor no guarda estados viejos: guarda la posición inicial y la lista de acciones, y para deshacer las vuelve a jugar. Así no se acerca al límite de 128 KB por valor guardado de Cloudflare.
  - Los 10 s los cuenta el servidor con su reloj; cada dispositivo recibe cuánto falta.
  - En la conexión directa entre dispositivos (P2P, que solo se usa sin servidor) no hay Pedir deshacer.
- **Carteles** (Jere: "si clickeo fuera de este cartel, el mismo debería cerrarse"; "El botón de cerrar que tenga algún color que resalte más").
  - Reglas, estilos, análisis y confirmaciones se cierran con un clic afuera o con Esc. En una confirmación, cerrar equivale a "no".
  - Por defecto quedan afuera la coronación (falta elegir la pieza) y el resultado de la partida (sus botones son la única salida a la revancha y al análisis).
  - Los botones Cerrar pasan a dorado, y el ✕ del análisis también.
- **Más opciones en PC** (Jere: "Evitá el scroll en medida de lo posible, salvo en teléfono... Usá todo el espacio en pantalla, no temas en achicar botones").
  - Al abrirlo ocupa el lugar de la configuración, en tres columnas: vista previa y opciones de juego; ejércitos; colores del tablero. Los botones Jugar quedan a la derecha.
  - La vista previa queda a la vista mientras se eligen los colores. "Volver a la configuración" lo cierra.
  - Entre 900 y 1099 px de ancho (por ejemplo 1024×768), Crear partida va en dos columnas, con resumen, botones y Más opciones en una fila arriba.
  - prueba-pantalla.html suma 1024×768 y controla Más opciones abierto en 5 tipos de partida: sin desplazamiento, con la vista previa, los ejércitos y los colores del tablero a la vista. Resultado en Chromium: 355 comprobaciones OK.

## 2026-12-28 (v8.4: Elo aproximado en cada nivel contra Stockfish)

- **Pedido de Jere** (21:56): "en lugar de elegir un nivel a ciegas, me marque el elo aproximado de stockfish. Nivel 3 fue más débil de lo que esperaba". El selector muestra ahora "nivel · ≈Elo" y el nombre del rival dice su Elo, por ejemplo "Stockfish (≈1600)".
- **Niveles 4 a 8: 1320, 1600, 1900, 2300 y 3190** (por defecto). Usan UCI_LimitStrength + UCI_Elo, la calibración del propio Stockfish. Según su README: "This Elo rating has been calibrated at a time control of 60s+0.6s and anchored to CCRL 40/4" (1320 y 3190 son el mínimo y el máximo del motor). Por eso el motor juega con un reloj virtual de 60 s + 0,6 s, que en la práctica da 1 a 2 s por jugada.
- **Niveles 1 a 3: ≈450, ≈800 y ≈1000, medidos** (por defecto). Por debajo de 1320 Stockfish no tiene ajuste. Estos niveles juegan la jugada del nivel más bajo y, con probabilidad 50 %, 25 % o 10 %, una jugada al azar. Su Elo se midió con partidas completas entre motores (tools/calibrar-niveles.js, aperturas de 4 jugadas al azar repetidas con colores invertidos). Resultados:
  - 10 % al azar contra 1320: 5 ganadas, 0 tablas, 35 perdidas (−338) → ≈980.
  - 25 % contra 10 %: 7-6-27 (−191) → ≈790. La medición directa contra 1320 (0-1-39) no sirve, porque con un puntaje casi nulo la cuenta queda sin límite.
  - 50 % contra 25 %: 3-14-63 en 80 partidas (−338) → ≈450.
  - Margen: con 40 a 80 partidas, unos ±100 a ±150 Elo. Los números se redondearon.
- **Comprobación de la escala en el motor del juego** (Stockfish 19 lite, WASM): 1600 contra 1320 dio 33-1-6 en 40 partidas (+285; la calibración dice +280). 1900 contra 1600, a 0,3 s por jugada, dio 17-3-10 en 30 partidas (+83, con ±120 de margen; la calibración dice +300). O sea, arriba de 1600 no pude confirmar el salto con jugadas tan rápidas. La partida real usa el reloj de la calibración, que es más lento. Pendiente: repetir esa medición con 60 s + 0,6 s.
- **Todos los números llevan ≈**: son de la escala de motores (CCRL), que no equivale exacto a la de lichess o chess.com. La nota bajo el selector lo dice.
- **Nivel por defecto: 4 (≈1320)**, antes 3.
- El viejo nivel 3 (habilidad 6, profundidad 3, 0,15 s) no tenía Elo medido. No hay equivalencia exacta con los niveles nuevos.
- De paso: en teléfonos de 360 px el título de Crear partida se salía a lo ancho; ahora se achica. prueba-pantalla.html comprueba también que en teléfono nada se salga a lo ancho.

## 2026-12-28 (v8.3.1: arreglos de la prueba de pantallas de Jere)

- **Prueba de Jere** (Chrome 159, Windows, 19:41): 3 fallas. (1) Crear partida con desplazamiento: 2 contra 2 y codo a codo en las 6 resoluciones de PC; 4 todos contra todos, 2 personas, contra Stockfish y hexágono en las más bajas. (2) Análisis con desplazamiento en las 6 de PC. (3) Teléfono de 360 px: el circular de 4 se salía 9 px por cada lado.
- **Causas** (verificado en un Chromium real sin ventana, que reprodujo las mismas fallas): (1) la configuración iba apilada en una columna de ~720 px; (2) la regla general de las ventanas (`.dialog{max-width:460px}`) le ganaba a la del análisis y lo dejaba de 460 px de ancho, con desplazamiento lateral; (3) la casilla tenía un mínimo fijo de 18 px, y 21 casillas × 18 = 378 px > 360.
- **Arreglos** (por defecto): desde 1100 px de ancho, Crear partida en tres columnas (jugadores y modo | reglas | jugar y más opciones), con el escudo y el título en una fila; el análisis usa todo el ancho (hasta 1180 px) y la lista de jugadas ya no estira las filas; en teléfono la casilla puede bajar a 10 px (el ancho manda). Tras un mate, el análisis muestra "Mate" en vez de "−M0".
- **Pruebas en navegador real desde acá**: tests/pantalla_chromium_test.js corre prueba-pantalla.html en Chromium (paquete @sparticuz/chromium de npm, gratuito). Resultado: 316 comprobaciones OK. Sigue valiendo la prueba de Jere en su navegador, porque las fuentes de Windows ocupan distinto.

## 2026-12-28 (v8.3: menús sin desplazamiento y vista previa)

- **Regla general** (Jere: "un menú no debe tener scroll salvo que sea muy hardcore"): en PC ningún menú se desplaza. Crear partida pasa a dos columnas: la configuración a la izquierda y, a la derecha, el resumen, Jugar aquí, Crear sala en línea y Más opciones (Jere: "mové los botones de crear sala y jugar aquí + 'más opciones' a la derecha"). Si se abre Más opciones y no entra, se desplaza solo esa columna. En ventanas bajas (hasta 820 px de alto) la configuración se compacta, y el agrandado automático del inicio ya no se aplica a Crear partida.
- **En teléfono** (por defecto): no entra todo en una pantalla, así que el mínimo razonable es que el botón Jugar aquí quede siempre a la vista, fijo abajo, y la configuración se desplace por encima.
- **prueba-pantalla.html** comprueba ahora que en PC (incluidas 1366×657, una notebook de 1366×768 con las barras del navegador, y 1920×1080) el inicio, Crear partida con los 9 tipos de partida y la pantalla para unirse entren sin desplazamiento, y que en teléfono Jugar aquí quede a la vista.
- **Vista previa de colores** (Jere: "un display de las piezas y tablero en un 6x2"): en Más opciones, una fila por ejército con sus seis piezas, en su color y estilo, sobre los colores de tablero elegidos; se actualiza con cada cambio. Las muestras de colores de tablero son un poco más grandes.

## 2026-12-28 (v8.2.2: aviso de versión nueva)

- **Por qué Jere vio el selector bloqueado después de la 8.2.1**: su captura es de la 8.2. GitHub terminó de publicar la 8.2.1 a las 16:29:39 (hora de Argentina; dato del registro de publicaciones de GitHub) y su mensaje es de las 16:30; además GitHub Pages deja que el navegador use una copia guardada hasta 10 minutos.
- **Aviso de versión nueva** (por defecto): la página lleva su número de versión y, al abrir el inicio o volver a la pestaña, consulta version.json sin caché. Si hay una más nueva, muestra "Hay una versión nueva" con un botón Actualizar, que abre la página con ?v=<versión> (una dirección que el navegador no tiene guardada) y conserva la sala. No recarga sola para no cortar una partida. Una prueba automática comprueba que version.json y la página digan la misma versión.

## 2026-12-28 (v8.2.1: selectores de una sola opción)

- **Regla general** (Jere: "No debería aparecer el seleccionador de reglas si solo se puede elegir una. Esto aplica para todo, tenelo presente"): ningún selector con una sola opción posible se muestra. Aplicado a las reglas contra Stockfish (solo clásicas) y en el circular (solo Polychess), y al selector de chat General/Equipo cuando no hay equipos. El resumen de la partida sigue diciendo qué reglas se usan. Una prueba automática recorre los 9 tipos de partida con las dos reglas y falla si aparece un grupo de opciones o una lista con una sola opción disponible.

## 2026-12-28 (v8.2: ajedrez circular y análisis horizontal)

- **v8.1 verificada por Jere** (28/12, teléfono): "Ahora se ve mejor. Estoy en la 8.1. Ya funciona todo bien". El error "quien crea la sala mueve todo" era una versión vieja (caché del navegador o despliegue atrasado); con la 8.1 no aparece. Tablero arriba en el teléfono: aprobado.
- **Ajedrez circular, ejércitos envueltos en peones** (Jere: "Sumemos una columna de peones también a los costados, que queden envueltos en peones"): cada ejército ocupa 10 columnas; además de las 8 piezas y sus 8 peones, lleva una columna de peones a cada costado (uno contra la pared y otro delante): 12 peones. Motivo: sin eso, las torres de ejércitos vecinos se veían por el anillo de la pared, el primero en mover ganaba una torre y nadie podía enrocar. Comprobado: al arrancar nadie puede capturar nada y el enroque funciona hacia los dos lados al despejar el camino.
- **Casillas por anillo** (Jere: "Sí, que suba a 44" para 4 jugadores): 32 con 2 jugadores (6 columnas libres entre ejércitos), 36 con 3 (2 libres) y 44 con 4 (1 libre). Con 44, Azul y Rojo arrancan con la dama en casilla oscura (con 4 ejércitos repartidos en 44 columnas no pueden quedar todos igual). Con 3 jugadores quedan 36 columnas (confirmado por Jere el 28/12: "Dejalo en 36"; la alternativa era 42, con 4 libres).
- **Isla** (Jere, corrección del 28/12): hueco inaccesible; nunca hay una pieza sobre ella y nada la atraviesa. Los peones coronan en la última casilla de su columna, la de antes de la isla, como en el ajedrez normal. Radio de la isla: 18%, 20% y 22% del tablero; con 44 columnas, 24%.
- **Casillas del circular** (por defecto): anillo a (pared) a h (junto a la isla) y columna 1 a S en sentido antihorario, empezando por el costado izquierdo de Blanco: a1 es el peón del costado y a2 la torre izquierda de Blanco. En el tablero se ven los números en la pared y las letras en la columna 1.
- **Peones en el circular**: todos avanzan hacia la isla, así que los de distintos ejércitos nunca se enfrentan de frente; capturan en diagonal hacia la isla. Salen de a dos solo desde el segundo anillo; los del costado contra la pared, de a uno.
- **Análisis horizontal** (Jere: "más horizontal, con los botones no tan groseros"; "Podés deshacerte del texto, se entiende con la flecha verde"): en PC, tablero a la izquierda y gráfico, resumen y jugadas a la derecha, sin desplazamiento; en teléfono, tablero arriba. Botones chicos ⏮ ◀ ▶ ⏭ y ✕ para cerrar; flechas del teclado, Inicio, Fin y Esc. Debajo del gráfico solo la evaluación numérica.
- **1 contra 1: "Se rindió" / "Perdió"** en lugar de "Eliminado" (por defecto, a partir de la captura de Jere).

## 2026-12-28 (v8.1: teléfono, modo en línea y ajedrez circular)

- **Teléfono vertical: tablero primero** (Jere: "se ve horrible en teléfono", captura de una sala de codo a codo): el tablero va arriba y usa el ancho de la pantalla menos 12 px; debajo, un panel compacto (escudo con Inicio, turno, jugadores en dos columnas, chat cerrado, botones chicos) que se desplaza por dentro si no entra. Antes el panel iba arriba y el tablero se achicaba con lo que sobraba: en la captura ocupaba el 75% del ancho.
- **Codo a codo no se gira 90° en el teléfono** (por defecto): girado, las casillas serían un 14% más grandes (14 de ancho en vez de 16), pero cada ejército quedaría de costado. Pendiente de confirmar.
- **Coordenadas legibles**: miden entre 8 y 14 px, también en casillas chicas.
- **Por qué la prueba de pantallas no lo detectó** (error mío): solo comprobaba que el tablero entrara entero y sin desplazamiento, no cuánto ocupaba, y solo con partidas locales (sin chat ni botones de sala). Desde la v8.1 mide: en vertical, tablero arriba y ≥ 92% del ancho; acostado, ≥ 85% del espacio que deja el panel; escudo visible; coordenadas ≥ 8 px; y repite cada caso con el chat y los botones de una sala en línea.
- **"Todas las jugadas las hace quien crea la sala"** (Jere, 28/12): no lo pude reproducir. El servidor acepta una jugada solo si viene del dispositivo dueño del lugar que tiene el turno, y eso está así desde la v7.1. Probé su mismo caso (codo a codo, el creador con Blanco y Azul, el teléfono con Negro y Rojo) en el servidor local y por la interfaz: cada dispositivo mueve en sus turnos y los intentos del otro se rechazan (8 de 8). Quedan dos causas posibles fuera del código: que Cloudflare no haya tomado los últimos cambios del servidor, o que el teléfono tuviera una versión vieja de la página en caché. Para saberlo: el servidor informa su versión en /health, prueba.html la comprueba, y el inicio muestra la versión de la página (v8.1).
- **Ajedrez circular** (respuestas de Jere, 28/12): forma A (cada columna llega entera hasta la isla); espacio entre ejércitos como en el dibujo, con la máxima separación posible; la isla es un hueco: nunca hay una pieza sobre ella y nada la atraviesa; los peones coronan al llegar a la última casilla de su columna, la inmediatamente anterior a la isla, como en el ajedrez normal; orden R N B Q K B N R mirando a la isla, con enroque normal; solo reglas de Polychess. Por defecto: 8 anillos; 32, 36 o 40 casillas por anillo para 2, 3 o 4 jugadores; con 3, turnos en sentido horario e inicio al azar.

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
