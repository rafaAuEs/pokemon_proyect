# spec.md — Especificación de PokeBattle

## 1. Visión General
PokeBattle es un RPG por turnos de progresión por niveles, sin *permadeath*. El jugador avanza enfrentándose a Pokémon salvajes (capturables) y líderes de nivel (bosses). Utiliza PokéAPI como fuente inicial de datos base y sprites, pero almacena localmente en MongoDB tanto las variables de estado de cada Pokémon (nivel, experiencia, stats actuales) como el caché de stats base de las especies, asegurando un rendimiento óptimo sin depender de la API externa durante la partida.

## 2. Requisitos Funcionales (EARS)

### 2.1 Equipo y PC (Almacenamiento)
- **RF1.1:** *When* el jugador captura un Pokémon *and* su equipo activo tiene menos de 6 integrantes, *the system shall* añadir el Pokémon directamente al equipo activo.
- **RF1.2:** *When* el jugador captura un Pokémon *and* su equipo activo ya tiene 6 integrantes, *the system shall* enviarlo automáticamente al PC (almacenamiento ilimitado en backend).
- **RF1.3:** *When* el jugador gestiona sus cajas, *the system shall* permitir intercambiar Pokémon entre el PC y el equipo activo.
- **RF1.4:** *If* una acción de movimiento o liberación de Pokémon (soltar) deja al equipo activo con 0 integrantes, *then the system shall* bloquear la acción, requiriendo siempre un mínimo de 1 Pokémon en el equipo activo.

### 2.2 Ciclo de Nivel y Exploración
- **RF2.1:** *When* el jugador inicia un nivel, *the system shall* generar proceduralmente los encuentros y recompensas de ese nivel.
- **RF2.2:** *When* un combate finaliza (por victoria o huida), *the system shall* curar automáticamente el 100% de los HP de todo el equipo del jugador.
- **RF2.3:** *If* todo el equipo del jugador llega a 0 HP (derrota), *then the system shall* reiniciar el progreso de exploración del nivel actual, regenerándolo proceduralmente de nuevo.
- **RF2.4:** *When* el jugador es derrotado, *the system shall* conservar toda su progresión persistente: experiencia ganada, niveles subidos, objetos en inventario y Pokémon capturados *antes* de la derrota.
- **RF2.5:** *When* el jugador reinicia un nivel tras una derrota, *the system shall* curar automáticamente el 100% de los HP de todo su equipo antes del primer combate.
- **RF2.6:** *When* el jugador derrota al Boss final del nivel, *the system shall* marcar el nivel como permanentemente superado y desbloquear el siguiente.
- **RF2.7:** El juego tiene 100 niveles generados automáticamente por `services/levelGenerator.js` (deterministas: el mismo número de nivel produce siempre el mismo contenido). Se agrupan en 10 zonas de 10 niveles, cada una con nombre y tipos propios (bosque, cueva, costa…).
- **RF2.8:** La dificultad sube por nivel sin cambiar la regla de nivel 50 fijo: cada nivel elige especies de las generaciones 1 a 4 (sin legendarios ni singulares) cuya suma de estadísticas base se acerca a un objetivo que crece con el nivel. Los Pokémon salvajes quedan algo por debajo del objetivo, el jefe algo por encima, y el equipo del jefe crece de 1 a 5 Pokémon.
- **RF2.9:** Los niveles 10, 20, …, 100 tienen como jefe al Líder de la zona: equipo más fuerte (hasta 6 Pokémon) y suma de estadísticas mayor. El resto de niveles tienen un Entrenador como jefe.
- **RF2.10 (checkpoints):** Los niveles 1, 11, 21, …, 91 son puntos de control. *If* el jugador pierde un combate (todo su equipo debilitado, salvaje o jefe), *then the system shall* devolver su progreso al punto de control de su zona actual (`floor((nivel - 1) / 10) * 10 + 1`) y devolver en `estadoCombate.checkpoint` `{ from, to }` (o `null` si no hay derrota). Los Pokémon capturados se conservan.
- **RF2.11 (equipo base):** Un entrenador nuevo empieza con un equipo base débil de tres Pokémon sin evolucionar (Bulbasaur, Charmander y Squirtle) con movimientos básicos, de modo que para avanzar tenga que capturar Pokémon en la hierba. Si el equipo de un usuario está vacío al iniciar un combate, recibe ese mismo equipo base.
- **RF2.12 (calidad de movimientos por nivel):** Cada nivel fija un tope de potencia de movimientos (`50 + nivel`; desde el nivel 80, sin tope). Los movimientos de los Pokémon salvajes y de los jefes de ese nivel se eligen con ese tope: primero los movimientos habituales en competitivo y los de su tipo (STAB), después la potencia, buscando variedad de tipos. Así, cuanto más alto el nivel, mejores ataques: desde el nivel 80 llevan su set competitivo completo. Se excluyen los movimientos cuyo efecto el combate aún no simula (recarga, carga en dos turnos, autodestrucción, KO directo, etc.).
- **RF2.13 (movimientos capturados):** Un Pokémon capturado conserva los movimientos con los que apareció, que se guardan en `User.pokemonMovesets[nombre] = { moves, level }`. Los Pokémon sin movimientos guardados (equipo base y usuarios antiguos) usan los movimientos básicos del nivel 1. *If* el jugador captura una especie que ya tiene, *then the system shall* sustituir sus movimientos por los nuevos cuando la captura sea de un nivel igual o mayor. Al soltar un Pokémon se borran sus movimientos guardados.
  - **Mejora progresiva:** los movimientos del equipo del jugador mejoran a medida que avanza. Al empezar un combate, cada Pokémon del equipo usa el mejor de dos conjuntos: los guardados (del nivel en que se capturó) o los que le tocan con el tope de potencia del nivel actual del jugador (`levelProgress`, RF2.12). Es decir, su nivel de movimientos es `max(nivel guardado, levelProgress)`; el equipo base también mejora así. Al volver a un punto de control los movimientos no empeoran por debajo de los guardados. Los Pokémon salvajes y los jefes ya mejoran con el nivel por RF2.12.
- **RF2.14 (rareza, jefes y equilibrio):** La hierba de cada nivel tiene 5 especies: 3 comunes (algo por debajo del objetivo), 1 poco común y 1 rara (claramente por encima), con probabilidades de aparición 25/25/25/15/10 %. Los entrenadores llevan de 2 a 5 Pokémon y los líderes de 3 a 6, por encima del objetivo. Los Pokémon salvajes atacan con un movimiento al azar; los entrenadores eligen su mejor ataque el 70 % de las veces y los líderes el 75 %. Los valores se ajustan con un simulador de combates para que un jugador que captura en la hierba gane a los entrenadores casi siempre y a los líderes unas tres de cada cuatro veces, y para que el equipo base solo no baste contra los líderes desde la zona 2 (`tests/levelBalance.test.js` fija las relaciones de fuerza).
- **RF2.15 (líderes con equipo completo):** Los líderes (cada 10 niveles, el jefe que cierra la zona y cuya derrota fija el siguiente checkpoint) llevan siempre un equipo de 6 Pokémon, cada vez más fuertes según sube el nivel. Para compensar el equipo completo, su ventaja sobre el objetivo del nivel es menor al principio.
- **RF2.16 (arco legendario del nivel 50):** El jefe del nivel 50 es un equipo fijo de legendarios: Mewtwo, Lugia, Rayquaza, Giratina, Zekrom y Groudon. En los niveles 41 a 50 (toda la zona del nivel 50) la hierba prepara al jugador para ese combate con Pokémon capaces de competir contra ese equipo desde el primer nivel de la zona: las especies comunes son Pokémon totalmente evolucionados de entre 525 y 595 puntos de suma de estadísticas base, de cualquier tipo, la poco común busca los 600 (pseudolegendarios como Dragonite, Tyranitar, Salamence, Metagross o Garchomp) y la rara es un legendario menor (aves y bestias legendarias, Regis, Lati@s, lagos, Heatran, Cresselia) con etiqueta «legendario». Los legendarios del equipo final no aparecen en la hierba. Desde el nivel 51 la hierba vuelve a la fórmula normal.

### 2.3 Mecánicas de Combate
- **RF3.1:** *When* el jugador inicia o participa en un combate, *the system shall* usar los stats almacenados en la base de datos local (HP, Ataque, Velocidad, etc.) para la fórmula de daño, sin llamar a la PokéAPI.
- **RF3.2:** *When* el jugador está en combate contra un Boss, *the system shall* deshabilitar las opciones de captura (Pokéballs) y de huida.
- **RF3.3:** *When* el jugador utiliza un objeto consumible en combate, *the system shall* eliminarlo de su inventario de forma permanente, independientemente de si gana o pierde el intento del nivel.
- Los stats finales se calculan a partir de las estadísticas base de PokéAPI con `@smogon/calc` en generación 9, nivel 50, IV 31, EV 0 y naturaleza neutra; se guardan junto a los PS máximos del combate.
- Los IDs de movimientos se mantienen como slugs de PokéAPI en el combate y se resuelven al nombre del movimiento de la Pokédex interna de `@smogon/calc`.
- La efectividad usa las reglas de efectividad por movimiento de generación 9 de `@smogon/calc`, combinando ambos tipos del defensor e incluyendo excepciones como Freeze-Dry, Flying Press y Thousand Arrows.
- Los golpes críticos usan las probabilidades de generación 9 por etapa (1/24, 1/8, 1/2 y 1 para crítico garantizado). `@smogon/calc@0.12.0` expone críticos garantizados mediante `willCrit`, pero no incluye `critRatio`; las etapas aumentadas se resuelven mediante una tabla explícita de IDs verificados contra los datos de movimientos de Showdown. El modificador de daño crítico lo aplica una sola vez la librería.
- Los combates ya guardados se normalizan a PS máximos de nivel 50 en su siguiente acción; se conserva el PS actual dentro del nuevo límite y, si falta el dato base, se usa el Dex integrado de `@smogon/calc`.

### 2.4 Progresión (Experiencia y Stats)
- **RF4.1:** *When* un Pokémon acumula suficiente experiencia para subir de nivel, *the system shall* recalcular sus stats máximos utilizando como referencia los stats base cacheados localmente y su nuevo nivel, sin realizar llamadas HTTP a PokéAPI.

### 2.5 Eventos de Combate y Animaciones
- **RF6.1:** *When* el backend resuelve una acción de combate (inicio, ataque, cambio o intento de captura), *the system shall* devolver, además de `log`, `damageResults` y `estadoCombate`, una lista `events` con los sucesos en el orden exacto en que ocurrieron.
- **RF6.2:** *The system shall* usar estos tipos de evento, con `side` / `target` en `player` o `enemy`:
  - `switch`: `{ type, side, pokemon, hp, maxHp }`, un Pokémon entra al campo.
  - `move`: `{ type, side, pokemon, move, moveName, moveType, category }`, un Pokémon usa un movimiento (`move` es el slug de PokéAPI y `moveType` va en minúsculas).
  - `damage`: `{ type, target, pokemon, amount, hpBefore, hpAfter, maxHp, effectiveness, effectivenessMessage, isCritical, isImmune }`. Solo para movimientos que no son de estado; `hpAfter` nunca baja de 0.
  - `faint`: `{ type, side, pokemon }`, un Pokémon llega a 0 PS.
  - `catch`: `{ type, pokemon, caught }`, intento de captura.
- **RF6.3:** *The system shall* garantizar que el `hpAfter` del último evento `damage` de cada Pokémon coincide con los PS de `estadoCombate`.
- **RF6.4:** *When* el backend devuelve el estado del combate, *the system shall* incluir `moveDetails` con `{ id, name, type, category, power, accuracy, priority }` por cada movimiento del Pokémon activo, obtenidos de `@smogon/calc` sin llamar a PokéAPI. `accuracy` vale `null` mientras el calculador no la proporcione.
- **RF6.5:** *When* el cliente recibe `events`, *the system shall* reproducirlos en orden con animaciones (avance del atacante, impacto en el defensor, barra de PS progresiva, debilitado y efecto según el tipo del movimiento) y bloquear las acciones hasta terminar.
- **RF6.6:** *The system shall* implementar las animaciones con la API `Animated` de React Native, sin dependencias nuevas, y asignar un efecto por defecto según tipo y categoría a cualquier movimiento sin animación propia.
- **RF6.7:** *When* se reproduce un evento `move`, *the system shall* dibujar sobre la arena un efecto coloreado según el tipo del movimiento: proyectil, rayo, impacto, cortes, lluvia desde arriba, terremoto (que además sacude la arena), drenaje o aura de estado. Los movimientos sin efecto propio usan impacto (físicos), proyectil (especiales) o aura (estado). Los ataques físicos hacen avanzar al atacante y los especiales y de estado le hacen cargar energía sin moverse.
- **RF6.8:** La pantalla de combate y el menú tendrán una estética de Pokémon moderno, a juego con los sprites animados de Showdown: colores de la marca (azul de fondo, rojo Pokéball, logo amarillo con contorno azul), transición de entrada al combate con franjas y Pokéball, etiquetas de tipo en español bajo el nombre de cada Pokémon, etiqueta de rareza del salvaje, fuente del sistema en negrita, arena con cielo y suelo en degradado y una plataforma bajo cada Pokémon, recuadros de estado oscuros y redondeados con nombre, «Nv.», barra «PS» (verde, amarilla o roja) y Pokéballs del equipo, cuadro de texto oscuro redondeado, botones de acción grandes de colores (LUCHAR rojo, POKÉMON verde, POKÉ BALL amarillo, HUIR azul) y movimientos como botones del color de su tipo con el tipo en español y la potencia. La arena muestra la zona y el nivel actuales.
- **RF6.9 (orden del turno):** En cada turno ataca primero el movimiento con más prioridad (Ataque Rápido, Acua Jet…) y, a igual prioridad, el Pokémon con más Velocidad; un empate se decide a suertes. Si el primero debilita al otro, el segundo no ataca. Los eventos del turno siguen ese orden.
- **RF6.10 (golpes múltiples):** Los movimientos de varios golpes (Pedrada, Doble Patada…) suman una tirada de daño por golpe, con el número de golpes que fija `@smogon/calc`; el daño devuelto es siempre un número.
- **RF6.11 (mejoras de UI/UX sobre el mismo diseño):** se mantiene la estética de RF6.8 y se añade:
  - Login: pestañas «Entrar» / «Crear cuenta», etiqueta visible encima de cada campo, botón para mostrar la contraseña y los errores de validación o de credenciales junto al formulario (no solo en una alerta).
  - Menú: la cabecera dice el porcentaje de aventura completado; la ruta de la zona tiene leyenda (punto de control, «Estás aquí», líder); «¿Qué hacemos?» va justo debajo de la zona y cada botón explica lo que hace; el equipo muestra los huecos libres hasta 6; el PC de Bill es una fila que se abre y muestra cuántos Pokémon guarda; «Cerrar sesión» es un enlace discreto al final.
  - Combate: los PS del rival se muestran también en porcentaje; la pregunta «¿Qué hará X?» va dentro del cuadro de mensajes; los botones de acción llevan una línea de ayuda (movimientos, Pokémon en pie, si se puede capturar); en el menú de ataques, «Volver» va en el cuadro de mensajes y cada ataque indica su eficacia contra el rival (×2, ×4, ×½, ×¼, ×0) calculada en el cliente con la tabla de tipos, o su prioridad si es positiva; debajo hay una barra con los PS de todo el equipo.
  - Contraste AA de los botones (verde, rojo y azul algo más oscuros), foco visible amarillo para teclado y zonas pulsables de al menos 44 px.
- Previsto (fase de mecánicas, aún no implementado): precisión con evento `miss`, retroceso, drenaje y estados básicos. Cada mecánica añadirá tipos de evento sin cambiar los existentes.

## 3. Fuera de Alcance
- Mecánicas de muerte permanente (Permadeath) de Pokémon.
- Uso de objetos de curación fuera del contexto de combate (la curación post-combate es gratuita y automática).
- Almacenamiento de imágenes o sprites en la base de datos propia (solo se guardan referencias `pokemonId` y se leen desde la CDN de PokéAPI en el cliente).
- Consultas HTTP sincrónicas a PokéAPI para resolver daños o subidas de nivel durante la partida.

## 4. Música y preferencias de audio
- **RF5.1:** La aplicación reproducirá una única pista de fondo local acorde a login, menú, combate o pantalla de victoria.
- **RF5.2:** Al cambiar de pantalla, la música cambiará con fundidos; si el destino usa la pista que ya suena, no se reiniciará.
- **RF5.3:** El usuario podrá ajustar el volumen de 0 a 100 % y silenciar/reactivar la música desde cualquier pantalla.
- **RF5.4:** El volumen y el silencio se conservarán entre sesiones mediante almacenamiento local.
- **RF5.5:** El catálogo local incluirá pistas para login, menú, combate y victoria; no habrá pista de exploración sin una pantalla de exploración.
- **RF5.6:** Todas las pistas se reproducirán en bucle mientras su sección siga activa.
- **RF5.7:** Durante la reproducción de eventos del combate, la aplicación reproducirá efectos de sonido: ataque (según categoría), golpe (normal, muy eficaz, poco eficaz o crítico; ninguno si no afecta), debilitado, cambio de Pokémon, lanzamiento de Pokéball y resultado de la captura. Los efectos son sonidos propios generados con `scripts/generateSoundEffects.js`.
- **RF5.8:** Al entrar al campo o debilitarse, sonará el grito del Pokémon, cargado desde la CDN de Pokémon Showdown (igual que los sprites). Si no se puede cargar, el combate sigue sin él.
- **RF5.9:** Los efectos y los gritos respetarán el volumen y el silencio de los controles de audio.

## 5. Criterios de Finalización
- El combate procesa los cálculos de turno 100% en el backend usando la base de datos propia, retornando el estado final al cliente.
- El jugador no puede vaciar su equipo ni abandonar su último Pokémon por error o por gestión del PC.
- Si el jugador pierde contra un Boss, reaparece al inicio de ese nivel con su equipo al 100% de HP, con los Pokémon que capturó intactos, y los objetos consumidos previamente descontados.
- Existe al menos un test comprobando que las Pokéballs fallan/están deshabilitadas contra un Boss y que la huida no es posible.
- Existe al menos un test comprobando que la subida de nivel de un Pokémon actualiza correctamente sus stats utilizando exclusivamente datos cacheados localmente.