# tasks.md — Desglose de Tareas de PokeBattle

Tareas de desarrollo ordenadas por dependencia (< 30 min cada una).

---

## Fase 1: Fundamentos y Modelo de Datos (Backend)

- [x] **1.1 Reestructuración del Servidor**
  - **RF:** N/A (Arquitectura base).
  - **Hecho cuando:** `npm start` arranca el servidor vía `server.js` o `index.js` y `npm test` ejecuta el runner nativo de Node.
- [x] **1.2 Modelos de Caché de Especies e Instancias**
  - **RF:** RF4.1.
  - **Hecho cuando:** Los archivos `SpeciesCache.js` y `PokemonInstance.js` están creados y exportan los esquemas de Mongoose con campos obligatorios validados.
- [x] **1.3 Refactorización del Modelo User y Battle**
  - **RF:** RF2.4.
  - **Hecho cuando:** `User.js` incluye `inventory` y `levelProgress`, y `Battle.js` referencia `PokemonInstance` y esquema de enemigo.

---

## Fase 2: Servicios de Lógica de Combate (Backend)

- [x] **2.1 Servicio de Daño (`damageService.js`)**
  - **RF:** RF3.1.
  - **Hecho cuando:** El test unitario `tests/damageService.test.js` pasa validando cálculo de daño positivo y probabilidad de crítico.
- [x] **2.2 Servicio de Niveles y Stats (`levelService.js`)**
  - **RF:** RF4.1.
  - **Hecho cuando:** El test unitario `tests/levelService.test.js` valida que la fórmula recalcula stats base y cura al 100% al subir de nivel.
- [x] **2.3 Servicio Procedural de Encuentros (`proceduralService.js`)**
  - **RF:** RF2.1.
  - **Hecho cuando:** `generateEncounter` genera datos de Pokémon y stats basados en el nivel/stage sin llamar a la PokéAPI externa.

---

## Fase 3: Controladores y Flujo del Servidor (Backend)

- [ ] **3.1 Controlador del PC y Almacenamiento (`pcController.js`)**
  - **RF:** RF1.1, RF1.2, RF1.3, RF1.4.
  - **Hecho cuando:** Un test de integración (Supertest) verifique que añadir un séptimo Pokémon lo envía al PC y que soltar/mover el último Pokémon activo devuelve HTTP 400.
- [ ] **3.2 Inicio y Fin de Combate (`battleController.js` - Start & End)**
  - **RF:** RF2.2, RF2.5.
  - **Hecho cuando:** Un test de integración compruebe que al iniciar combate tras derrota o al finalizar por victoria/huida, los HP del equipo se restablecen al 100%.
- [ ] **3.3 Lógica de Turnos y Reglas de Bosses (`battleController.js` - Attack & Bosses)**
  - **RF:** RF2.3, RF2.4, RF2.6, RF3.2.
  - **Hecho cuando:** Un test de integración verifique que la huida y captura devuelven error contra un Boss, y que la derrota reinicia el stage conservando los Pokémon capturados.
- [ ] **3.4 Lógica de Consumibles en Combate (`battleController.js` - Items)**
  - **RF:** RF3.3.
  - **Hecho cuando:** Un test confirme que usar un objeto en combate reduce su cantidad en el inventario del usuario de forma permanente.

---

## Fase 4: Frontend (Modularización y UI-First)

- [ ] **4.1 Migración de IP Hardcodeada a Variables de Entorno**
  - **RF:** N/A (Constitución: Cero Hardcoding).
  - **Hecho cuando:** `apiConfig.js` consuma `process.env.EXPO_PUBLIC_API_URL` y exista `.env.example` en `pokemon-frontend`.
- [ ] **4.2 Mocks Visuales de Combate (`BattleArena`, `BattleMenu`, `HealthBar`)**
  - **RF:** N/A (Constitución: UI-First).
  - **Hecho cuando:** Los componentes rendericen visualmente sprites (front/back vía PokéAPI) y barras de vida con datos estáticos sin conectar con la API.
- [ ] **4.3 Modularización de Pantallas desde `App.js`**
  - **RF:** N/A (Mantenibilidad).
  - **Hecho cuando:** `App.js` actúe como enrutador ligero y las vistas residan en `screens/LoginScreen.js`, `screens/HomeScreen.js` y `screens/BattleScreen.js`.
- [ ] **4.4 Conexión de Flujo Real de Batalla**
  - **RF:** RF3.1, RF2.2.
  - **Hecho cuando:** El combate en el frontend consuma `/api/battle/start` y `/api/battle/attack`, actualizando el estado de la UI según el JSON devuelto por el backend.

- [x] **4.5 Lista de eventos de combate y datos de movimientos (backend)**
  - **RF:** RF6.1, RF6.2, RF6.3, RF6.4.
  - **Hecho cuando:** `/battle/start`, `/battle/attack`, `/battle/switch` y `/battle/catch` devuelvan `events` ordenados y `moveDetails`, cubierto por `tests/battleEvents.test.js`.
- [x] **4.6 Reproductor de eventos y animaciones genéricas (frontend)**
  - **RF:** RF6.5, RF6.6.
  - **Hecho cuando:** `utils/battleEventPlayer.js` convierta eventos en pasos con duración (con test) y la arena anime ataque, impacto, PS y debilitado.
- [x] **4.7 Efectos visuales por tipo de movimiento**
  - **RF:** RF6.6, RF6.7.
  - **Hecho cuando:** `utils/moveAnimations.js` asigne un efecto a cualquier movimiento y `components/battle/MoveEffect.js` lo dibuje.
- [x] **4.7b Efectos de sonido y gritos en combate**
  - **RF:** RF5.7, RF5.8, RF5.9.
  - **Hecho cuando:** `utils/battleSoundCues.js` asigne sonidos a cada evento (con test) y `audio/useBattleSounds.js` los reproduzca respetando volumen y silencio.
- [x] **4.7c Estética Pokémon moderno (combate, menú, login y victoria)**
  - **RF:** RF6.8.
  - **Hecho cuando:** las pantallas usen `theme/modern.js` (fondo azul marino, paneles redondeados), la arena tenga cielo, suelo y plataformas según la zona, y los menús de combate sean botones de colores (movimientos con el color de su tipo).
- [x] **4.7d 100 niveles generados y puntos de control**
  - **RF:** RF2.7, RF2.8, RF2.9, RF2.10.
  - **Hecho cuando:** `services/levelGenerator.js` genere los 100 niveles (con test de determinismo, dificultad creciente y líderes cada 10), una derrota devuelva `estadoCombate.checkpoint` y el menú muestre zona, punto de control y líder (`utils/levelProgress.js`, con test).
- [x] **4.7e Equipo base, movimientos por nivel y equilibrio hierba/equipo/jefes**
  - **RF:** RF2.11, RF2.12, RF2.13, RF2.14.
  - **Hecho cuando:** un usuario nuevo empiece con `config/baseTeam.js`, los movimientos se elijan con el tope de potencia del nivel (`selectMoveset(pokemon, { maxPower })`), las capturas guarden sus movimientos en `User.pokemonMovesets`, la hierba tenga rarezas y los jefes elijan su mejor ataque con probabilidad; con tests (`levelBalance`, `movesetService`, `levelGenerator`, captura en `battleEvents`).
- [x] **4.8a Orden del turno por prioridad y Velocidad, y golpes múltiples**
  - **RF:** RF6.9, RF6.10.
  - **Hecho cuando:** `services/turnService.js` decida quién ataca primero y qué ataque usa el rival (con generador aleatorio inyectable y tests) y los golpes múltiples devuelvan un daño numérico.
- [x] **4.8c Líderes con equipo completo y arco legendario del nivel 50**
  - **RF:** RF2.15, RF2.16.
  - **Hecho cuando:** los líderes tengan 6 Pokémon, el nivel 50 sea el equipo de legendarios y la hierba de los niveles 41-50 ofrezca desde el principio Pokémon capaces de competir (evolucionados, pseudolegendarios y un legendario menor como especie rara), con tests.
- [x] **4.8d Movimientos del equipo que mejoran con el progreso**
  - **RF:** RF2.13 (mejora progresiva).
  - **Hecho cuando:** cada Pokémon del equipo use los movimientos de `max(nivel guardado, levelProgress)` al empezar un combate, con tests (`tests/playerMoveset.test.js`).
- [x] **4.8e Mejoras de UI/UX sobre el diseño actual**
  - **RF:** RF6.11.
  - **Hecho cuando:** login con pestañas, etiquetas y errores en línea (`screens/LoginScreen.js`); menú con progreso en %, leyenda de la ruta, acciones antes del equipo, huecos libres y PC como fila; combate con PS del rival en %, ayudas en los botones, eficacia/prioridad en los ataques (`utils/typeEffectiveness.js`, con tests) y barra del equipo; contraste AA y foco visible.
- [ ] **4.8b Resto de mecánicas reales del turno (precisión, retroceso, drenaje, estados)**
  - **RF:** RF6.2 (eventos nuevos).
  - **Hecho cuando:** cada mecánica tenga su evento y tests, y se vuelva a pasar el simulador de equilibrio.

---

## Fase 5: Validación y E2E

- [ ] **5.1 Test E2E Happy Path con Maestro**
  - **RF:** Criterios de Finalización (E2E).
  - **Hecho cuando:** El flujo de login, inicio de combate, ataque y victoria se ejecute con `maestro test` de forma automatizada.
