# GÉNESIS: Terraformar Marte — diseño base

Fecha: 2026-12-28
Estado: concepto en definición con Guillermo. Nombre propuesto por Romo, no aprobado todavía.

## Idea central

Juego incremental móvil, rápido y de una sola mano, pensado para sustituir el gesto del scroll en redes sociales: abrir, tocar con el pulgar, recibir recompensa inmediata y salir satisfecho.

El jugador terraforma Marte: empieza como una roca roja y muerta y termina con océanos, bosques, nubes, ciudades a cielo abierto y cielo azul.

## Requisitos definidos por Guillermo

- Tipo incremental, que ataque directamente la dopamina para sacar a la gente de las redes sociales.
- Utilizable con una sola mano en el teléfono, fácil y rápido.
- Temática: terraformar Marte.
- **Todo el terraformado dura unas 4 horas de juego activo acumulado** (confirmado por Guillermo el 2026-12-28; no son 4 horas totales contando offline).
- **El progreso se guarda cuando el usuario se sale.**

## Recurso y loop

- Recurso principal: **Atmósfera**.
- Tocar Marte (cualquier punto de la mitad inferior de la pantalla) genera atmósfera, con partículas, vibración suave y sonido ascendente.
- Con atmósfera se compran generadores automáticos.
- Un solo botón grande abajo: **“Siguiente mejora”**, elegido por el juego según la compra más conveniente. Sin menús largos.
- Combo por toques rápidos: multiplicador hasta x5.
- Cometa dorado cada 45-90 segundos: producción x7 durante 15 segundos si se toca a tiempo.
- Barra permanente: porcentaje de terraformación y cuánto falta para el próximo cambio visual.

## Generadores

| Generador | Costo inicial | Producción |
|---|---:|---:|
| Calentador de regolito | 10 | 0,5/seg |
| Espejo orbital | 60 | 3/seg |
| Fábrica de CO₂ | 350 | 15/seg |
| Derretidor polar | 2.000 | 80/seg |
| Generador de nubes | 12.000 | 450/seg |
| Colonia de cianobacterias | 75.000 | 2.600/seg |
| Invernadero cúpula | 450.000 | 15.000/seg |
| Bosque marciano | 3 millones | 90.000/seg |
| Capturador de cometas | 20 millones | 550.000/seg |
| Océano artificial | 150 millones | 3,5 millones/seg |
| Magnetosfera artificial | 1.200 millones | 22 millones/seg |
| Ciudad a cielo abierto | 10.000 millones | 150 millones/seg |

Reglas de economía propuestas por Romo (por validar en prototipo):

- Cada compra del mismo generador cuesta 15 % más que la anterior.
- A las 10, 25, 50 y 100 unidades, la producción de ese generador se duplica.
- El valor del toque también mejora por hitos: 1 → 2 → 5 → 12 → 30…
- Nunca debe haber una pared de más de unos 5 minutos sin una compra o un cambio visual.

## Ritmo de las 4 horas

Objetivo de diseño propuesto: unas 4 horas de juego acumulado, repartidas en sesiones cortas (por ejemplo, 24 sesiones de 10 minutos o 48 de 5 minutos a lo largo de un día o varios).

| Tiempo acumulado | Era | Terraformación | Qué se ve |
|---|---|---:|---|
| 0-25 min | Era del Calor | 0-10 % | Temperatura de −63 °C a −20 °C, el hielo brilla |
| 25-70 min | Era del Agua | 10-30 % | Nubes, primera lluvia, ríos y lagos |
| 70-130 min | Era del Oxígeno | 30-55 % | Musgo y verde oscuro sobre el suelo |
| 130-195 min | Era de la Vida | 55-80 % | Bosques, praderas, cúpulas habitadas |
| 195-240 min | Era del Nuevo Mundo | 80-100 % | Océanos, magnetosfera, cielo azul, ciudad abierta |

Decisión de Guillermo (2026-12-28): las 4 horas son de **juego activo acumulado**. La producción offline es un bono de regreso, no el camino principal: no incluye combo ni cometas dorados, así que jugar activamente siempre avanza mucho más rápido que esperar.

## Guardado y producción offline

- Guardado automático local cada pocos segundos y siempre al salir, minimizar o cerrar (eventos de visibilidad y cierre de página).
- Sin cuenta ni registro para jugar: el progreso vive en el teléfono (almacenamiento local / IndexedDB en PWA; almacenamiento nativo si se empaqueta).
- Estado guardado: atmósfera actual y total histórico, generadores y mejoras, era y porcentaje, núcleos de prestigio, y marca de tiempo de la última salida.
- Al volver: se calcula la producción offline según el tiempo ausente y se muestra una pantalla de “Mientras no estabas, Marte siguió terraformándose” con lo acumulado para recoger.
- Producción offline propuesta por Romo: solo generadores, al 50 % de su velocidad normal y con tope de 2 horas acumuladas por ausencia, sin combo ni cometas. Así el bono de regreso se siente generoso sin recortar las 4 horas de juego activo ni completar el planeta durmiendo.
- Protección básica: si el reloj del teléfono retrocede, no se resta progreso.
- Fase posterior opcional: guardado en la nube con cuenta para cambiar de teléfono, y código de exportación/importación de partida.

## Prestigio

Al llegar al 100 % se puede hacer **prestigio (Nueva Génesis)**: se reinicia el planeta, pero se gana un multiplicador permanente de producción que acorta la siguiente vuelta. Pedido por Guillermo el 2026-12-28: primer prestigio x2, seguir subiendo (x3…) hasta poder completar el juego en unos 20 minutos.

Escalera propuesta por Romo (multiplicador total permanente; tiempos estimados sobre la campaña base de 4 horas activas):

| Prestigio | Multiplicador total | Tiempo estimado de la vuelta |
|---|---:|---:|
| 0 (primera vez) | x1 | 4 horas |
| 1 | x2 | 2 horas |
| 2 | x3 | 1 h 20 min |
| 3 | x5 | 48 min |
| 4 | x8 | 30 min |
| 5 | x12 | 20 min |

Nota de balance: un x3 solo baja de 4 horas a 1 h 20 min; para llegar a unos 20 minutos hace falta un multiplicador total cercano a x12, por eso la escalera sigue subiendo después del x3. Cada prestigio además puede desbloquear una mutación a elegir (Marte volcánico, oceánico o boscoso) y guarda el mejor tiempo de la vuelta, para que repetir sea también competir contra tu propio récord. Después del prestigio 5, los multiplicadores pueden seguir creciendo para speedruns cada vez más cortos.

## Monetización propuesta

Cosméticos para el planeta, quitar anuncios y versión premium. Sin vender energía ni cajas de botín, para no contradecir el mensaje anti-scroll.

## Siguiente paso

Prototipo jugable PWA en React para validar lo único que importa al principio: que tocar Marte se sienta adictivo en los primeros 30 segundos y que la primera compra llegue en unos 10 toques.
