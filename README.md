# GÉNESIS · Terraformar Marte

Juego incremental para el navegador, pensado para jugar con una mano en el teléfono. Tocas Marte para generar atmósfera, compras máquinas que producen solas y llevas el planeta del rojo al azul en cinco eras. Además hay un reto diario corto, igual para todos, para competir y compartir el resultado.

**Jugar:** https://guillermo259.github.io/genesis/

## Cómo se juega

### Campaña

- Cada toque sobre Marte genera atmósfera. Tocar rápido sube el combo.
- Con atmósfera compras 12 generadores, desde el Calentador de regolito hasta la Ciudad a cielo abierto. El botón grande compra la mejora recomendada.
- Cada 25 toques hay un crítico ×5 y aparece un círculo de precisión que da ×10, ×15 o ×20 si encadenas aciertos.
- El cometa dorado multiplica la producción ×7 durante 15 s. En la vista Base aparecen meteoritos, cápsulas y reparaciones.
- La terraformación completa dura unas 4 horas de juego activo. Al llegar al 100 % puedes hacer una Nueva Génesis: empiezas de cero con un multiplicador permanente y puntos para mejoras.
- La partida se guarda en el dispositivo. Al volver, recibes lo que produjeron tus generadores al 50 % durante un máximo de 2 horas.
- La primera vez, una bienvenida y burbujas explican cada mecánica cuando aparece. La guía completa está en Ajustes.

### Reto del día

- Partidas de 30 a 60 segundos: toca los círculos antes de que se cierren. Cada uno dura menos que el anterior.
- Cada 10 aciertos el planeta avanza una era; con 50 llegas al azul.
- Los círculos son los mismos para todos cada día (00:00 UTC) y cada día de la semana tiene su regla: lunes Clásico, martes Lluvia de meteoritos, miércoles Cometa, jueves Doble, viernes Señuelos, sábado Contrarreloj y domingo Todo junto.
- Antes de jugar puedes elegir un alias de hasta 16 caracteres. El navegador lo recuerda al iniciar la partida. Para borrarlo, deja el campo vacío y juega de nuevo.
- Compartir incluye tu alias en la imagen, el mensaje y el enlace, por ejemplo `?reto=2026-12-29&puntos=38&nombre=GGermo`. Cualquiera con el enlace puede leerlo. También funcionan las invitaciones sin nombre.
- Si recibes un reto, verás tu puntuación y la del rival durante la partida. Al terminar, pulsa «Devolver puntuación» y elige el chat de quien te retó. La respuesta incluye ambas marcas y permite jugar una revancha del mismo día. Si la aplicación solo envía la imagen, usa «Copiar enlace».
- En las respuestas, `nombre` y `puntos` corresponden al remitente, y `nombreAnterior` y `anterior` a quien envió el reto original. El navegador compara las puntuaciones localmente. Los datos del enlace se pueden editar y nunca sustituyen tu alias guardado ni actualizan tu récord.
- Al volver a la campaña después del reto recibes un cometa ×7 de regalo, una vez al día.

### Idiomas y app

- Español e inglés, según el idioma del teléfono. Se puede cambiar en Ajustes.
- Se puede instalar con «Agregar a pantalla de inicio». Para jugar sin conexión, deja que termine la primera carga con red. El juego guarda la campaña, el reto y una vista ligera de cada paisaje. Las imágenes de alta resolución se descargan al usarlas.

## Desarrollo

Requiere Node.js 22 o superior.

```bash
npm install
npm run dev      # servidor local en http://localhost:3000
npm test         # tests del motor, el reto y el tutorial
npm run lint     # revisión de tipos
npm run build    # build de producción en dist/
```

### Estructura

| Carpeta | Contenido |
|---|---|
| `src/game/` | Lógica sin interfaz: economía y guardado (`engine.ts`), datos (`data.ts`), toques (`taps.ts`), tutorial (`tutorial.ts`), reto diario (`challenge.ts`) y sonido (`audio.ts`). |
| `src/components/` | Interfaz en React: escenas, diálogos, tutorial (`Coach.tsx`), reto (`Challenge.tsx`) e imagen para compartir (`share.ts`). |
| `src/i18n.ts` | Textos en `tr('español', 'English')`. |
| `public/` | Logo, imagen para redes, iconos, manifiesto y paisajes ligeros en `offline/`. |
| `src/sw.js` | Caché sin conexión. Al compilar, Vite incluye los nombres de los archivos de esa versión en `dist/sw.js`. |

### Publicación

Cada push a `main` compila y publica en GitHub Pages (`.github/workflows/deploy.yml`). El trabajo diario va en `develop`.

### Métricas

GoatCounter, sin cookies. Se activa al crear la variable `GOATCOUNTER_CODE` en Settings → Secrets and variables → Actions → Variables del repositorio, con el código del sitio de GoatCounter. Sin esa variable no se envía nada.

## Créditos

Mapa de Marte adaptado de [Solar System Scope](https://www.solarsystemscope.com/textures/) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). El origen de las demás imágenes está en `src/assets/arte.md`.

---

## Changelog

### [1.0.0] - 2026-12-28

#### Agregado

- Reto del día: partidas cortas de círculos de precisión, iguales para todos cada día, con una regla distinta por día de la semana, práctica libre, récord y racha de días.
- Compartir el resultado del reto con imagen del planeta y enlace de desafío.
- Cometa ×7 de regalo en la campaña después de jugar el reto, una vez al día.
- Onboarding: bienvenida, burbujas que explican cada mecánica la primera vez, guía de juego y opción de repetir el tutorial.
- Idioma inglés, elegido según el teléfono y seleccionable en Ajustes.
- App instalable (PWA) y juego sin conexión.
- Métricas sin cookies con GoatCounter, apagadas hasta configurar el código del sitio.
- Imagen y etiquetas Open Graph para compartir el enlace en redes.
- Paisajes de la Base por era: escarcha, lluvia, oxígeno, bosque y océano.

#### Cambiado

- Juego rehecho sin Tailwind ni Framer Motion: nuevo motor de toques con crítico y círculo de precisión, eventos de cometa, meteorito, cápsula y reparación, planeta en WebGL y diálogos nativos.

#### Eliminado

- Restos de Google AI Studio: clave de Gemini, servidor Express y archivos del prototipo en `public/`.
