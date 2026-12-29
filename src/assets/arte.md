# Arte de Génesis

## Superficie

[Mapa original de Marte de Solar System Scope](https://www.solarsystemscope.com/textures/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Se redujo a 2560 × 1280, se ajustó la nitidez y se convirtió a WebP en `mars.webp`. Las vistas `disc*.webp` son capturas del planeta renderizado con `mars.frag` para las cinco eras. Se usan durante la carga o si WebGL 2 no está disponible. `clouds.webp` es ruido fractal periódico generado localmente.

La esfera se calcula por píxel con luz direccional. El shader estima las normales y la rugosidad a partir del color del mapa y emplea un modelo especular GGX. El relieve y el nivel del mar son aproximaciones visuales para el juego. El halo y el destello solar se componen con CSS. El brillo de cada impacto se dibuja en el lienzo de efectos.

## Ilustraciones

Se usó la herramienta integrada de generación de imágenes, sin CLI. Los archivos se redimensionaron y se comprimieron a WebP. Las instrucciones de generación fueron las siguientes.

### machines.webp

Create an actual transparent game sprite sheet of EXACTLY 12 isolated high quality sci-fi building renders, arranged in a precise regular 4 columns by 3 rows grid, landscape image 4:3 aspect. Each square cell has ONE single compact miniature centered in it with 12% empty safe margin all sides. NO TEXT, no numbers, no grid lines, no UI elements, no card backgrounds, no platforms other than base of each machine, no ground. Transparent background. Premium AAA space strategy game inventory art, realistic highly legible polished hard-surface industrial near-future NASA Mars machines, in same slightly top down isometric 3/4 view, very distinct bold shapes readable even as small thumbnails, crisp white highlights from upper left, dark gunmetal, ivory ceramic panels, orange stripe markings, vivid emissive lights, nice contrast. 
Top row left to right: 1 stout cylindrical industrial heating furnace with blazing orange glowing vertical heating coils around hot center, 2 shiny golden tilted hexagonal orbital mirror satellite with two dark blue solar wings, 3 chunky CO2 plant with three tall silver smokestacks orange bands emitting small puffs of white smoke, 4 blue and white industrial polar drilling machine sitting in jagged icy cyan crystals.
Middle row: 1 sci fi cloud making tower with puffy white cloud on top, 2 luminous emerald green algae growing in a pair of cylindrical glass vats, 3 a transparent glass geodesic dome containing greenery, 4 a tight clump of little green pine trees on a rust-red rocky outcrop.
Bottom row: 1 space telescope with lavender dish, 2 bright blue water reservoir with steel wall, 3 magnetic coil machine making blue electric arcs, 4 tiny futuristic city of tall white silver skyscrapers. All centered and even size, well separated isolated miniatures.

### space.webp

Wide 16:10 astrophotography deep space starfield panoramic game skybox, high-end cinematic photographic, cinematic color grading, deep ink black with hints of midnight navy blue. A faint ethereal long diagonal wispy dusty thin band of intricate lace-like diffuse fine star clouds like the Milky Way slanting from LOWER LEFT to UPPER RIGHT, desaturated muted steel-blue with subtle smoky hints of burnt sienna in streaks of interstellar dust on left. Dark, understated with very dark negative space in upper and lower thirds, the whole image is very dark. Scattered fine pinprick stars of varying brightness, a few bright white stars. Beautiful and realistic. NO focal object NO foreground NO sun, NO planets, NO moons, NO bright spots, NO landscape, NO galaxy spiral, NO lettering. Pure background plate for space game.

### base.webp

Create a cinematic ultra detailed photoreal 3D AAA sci fi game environment plate, wide landscape 3:2. Surface of Mars. Low oblique aerial view over a stunning small NEW HUMAN BASE ON MARS centered in a spectacular reddish orange rocky desert plain at sunset. In the exact center of image, clustered around a single beautiful geodesic glass dome lit golden inside are a few compact white modular NASA habitats with orange accents, a radar dish, solar panels, tiny amber lights. The entire compact base is small, 30% of image width, centered in the middle third, not cropped. Focal point is the central illuminated dome. Vast rugged martian mesas and layered mountains, amber sun on horizon on left side, gorgeous volumetric soft lighting, blowing dust, considered shadows, intense burnt sienna uplight. Darkening to deep black indigo sky at the top with a few stars. Lower third is flat open martian soil with dusty wheel tracks around base, small stones at bottom. Sky takes up upper third, base in middle third. Rich deep shadows. No people or text, no interface elements or graphics, no large objects in foreground, no foliage, no water. Premium cinematic realistic lighting.

### Ampliación de la base

Estas dos láminas se generaron con la herramienta integrada de generación de imágenes y fondo transparente, usando `base.webp` como referencia de luz y perspectiva. Se convirtieron a WebP con canal alfa. Los recortes, la posición y las sombras se calculan en `BaseCanvas.tsx`. Los iconos de inventario se mantienen en `machines.webp`.

#### outpost.webp

Use case: stylized-concept. Game asset transparent texture atlas, square, exactly NINE separate photorealistic 3D rendered industrial buildings arranged in a strict 3x3 grid of equal square cells. The supplied image is a lighting, material and perspective reference ONLY. Create new objects for the foreground of that exact Mars settlement. True transparent background. Do not include the reference scene. Each isolated asset is fully visible, centered individually in its cell with generous padding on all sides. No grid lines, text, symbols, borders, labels, ground, cast shadows or terrain. Camera low, almost straight on, looking down 9 degrees, telephoto. All machinery very realistic, same strong cinematic burnt orange late sunset rim light from the upper left rear as the reference, dark warm brown shadow sides, weathered bone-white painted panels, subtle orange safety stripes, charcoal hardware, rich fine mechanical pipes and amber window lights. The structures are broad and squat, sitting flat on the ground on industrial steel footplates. Consistent believable near-future Mars habitat hardware. Not toys, not icons, not cartoon. 
Row 1: first a small squat regolith heater with vertical hot amber slits. Second a compact CO2 processing plant with three exhaust pipes and orange marker lights. Third an industrial ice mining drill rig with two pale blue lamps, no ice.
Row 2: first an atmospheric vapor condenser with a small wispy steam plume. Second a pair of squat biotech reactor tanks with muted moss-green glass windows. Third a low geodesic glass greenhouse dome with plants inside and connected airlock.
Row 3: first a low long glass hothouse with several small pine trees growing INSIDE it. Second a circular industrial water tank with metal ladders and subtle reflections of the orange sky. Third a cluster of connected multilevel habitat towers with warm lit windows. Strict 3 by 3. Keep all silhouettes clean and clearly separated.

#### eva.webp

Use case: stylized-concept. Landscape 3:2 image. Produce an actual transparent game sprite sheet of exactly SIX individual isolated assets, arranged as a regular THREE column TWO row grid of equal square cells for easy cropping. The supplied image is a lighting and style reference only, do not show any part of the scenery. Photorealistic AAA realistic 3D astronaut and rover renders, for integration in the foreground of that Mars colony at sunset. Strong low warm sunset sidelight from the upper LEFT rear, orange rim highlights on top left, soft reflected rusty red dust light from below, deep warm brown charcoal shadows, lit enough to read on dark terrain. Ground-level perspective angled down 9 degrees. Full body realistic adult proportions, detailed worn off-white dusty EVA suits, burnt orange shoulder stripes, rugged charcoal boots and gloves, backpacks and opaque reflective gold visors. No cartoon. 
Top row, three separate full length profile views of the SAME astronaut facing right, three poses like a walk cycle: cell 1 walking wide stride right foot forward, cell 2 walking feet close together with one knee bent passing, cell 3 walking wide stride left foot forward. 
Bottom row, first cell same astronaut kneeling on one knee inspecting a small sample device looking right, second cell a rugged white six-wheeled unmanned Mars exploration robot driving to the right, with camera mast suspension and thick large black tires, third cell a larger six wheeled pressurized moon buggy truck with gold tinted windows, amber marker lights, white orange paint, facing left. 
Exactly 3 items across, 2 rows down. Center each object in its square, ensure generous empty space between assets, nothing touches edges. Truly transparent background. No text, lines, borders, ground, shadows on ground, or environment.
## Imagen para redes (Open Graph)
`public/og-image.jpg` (1200 × 630, JPEG) se compuso en HTML con `space.webp`, `disc.webp`, `disc98.webp`, `public/genesis.svg` y las fuentes del juego, y se capturó con Chrome sin interfaz. Las etiquetas `og:*` y `twitter:*` de `index.html` apuntan a la URL absoluta de GitHub Pages (`https://guillermo259.github.io/genesis/`); si cambia el dominio, hay que actualizarlas.

## Paisajes por era

Se usó la herramienta integrada de generación de imágenes con `base.webp` como referencia en las cinco ediciones. El umbral del 3 % corresponde a la escarcha en las cumbres. Los demás siguen las eras del juego.

Los seis paisajes se codificaron desde los originales a WebP de 1440 × 960 con calidad 73. Cada archivo tiene una copia de 480 × 320 con calidad 62 en `public/offline/` con el mismo nombre. Se usa cuando la imagen completa no está en caché y no hay red. Las láminas `machines.webp` y `eva.webp` conservan sus dimensiones y se comprimieron con calidad 83 y alfa 90.

Cada edición combina esta instrucción común con la descripción de su paisaje.

```text
Use case: lighting-weather. Edit this exact landscape plate for a terraforming game. Reference image is the edit target. Change only the natural environment and light. Locked camera. Exact same 3:2 landscape image, framing, scale, mountain silhouettes, composition and horizon. Preserve ALL the existing buildings in place including their warm lights, golden glass geodesic dome, dish, solar panels, white modules. Dome center at 50% horizontal, 52% vertical, width 19% of photograph, airlock threshold at y=61%. Ground in foreground between 61% and 85% must remain open FLAT traversable land for animated people and vehicles with the same tire tracks. The important environmental changes MUST be very clearly visible in the central 45% of image directly above AND below the dome, as sides are cropped on mobile. Keep left side key light and amber highlights. Photographic cinematic sci-fi realism, fine terrain texture, atmospheric depth. No text, UI, people, rovers, added foreground structures, image borders, or collage.
```

### base-frost.webp

```text
Stage 1.5: the first thaw of red Mars. Keep the deep crimson and warm orange desert at sunset but now the high rocky mesas have significant fresh snow and frost on their tops and thin white streaks of melting ice down their ravines. Visible rolling wisps of white steam between cliffs. Lavender blue cloud bands in the sky, distant warm sun. Scattered patches of glittering pale frost and broken thin ice glint between exposed red dirt and tracks in foreground. A legible contrast between fiery red regolith and snowy white ice. No plants, rivers or lakes.
```

### base-water.webp

```text
Stage 2: first rains on a cold, wet Mars. Very distinctly stormy cobalt-blue twilight after rainfall with monumental slate blue clouds, silver mist in valleys, dramatic prominent narrow white waterfalls tumbling down the central blue-grey rocky cliffs above base, blue glacial river winding through the valley behind the dome. No green, no plants, no trees. Soaked dark rocky terrain in foreground with many scattered shallow silver-blue puddles reflecting the sky and glowing orange base lights along the muddy tire tracks. Wet solid ground, no flooding across foreground, no snow. Striking cool BLUE palette, clear and luminous with warm contrast from the base.
```

### base-oxygen.webp

```text
Stage 3: oxygen spreads, the red soil is now transformed into a luminous fresh spring GREEN highland tundra. Beautiful light of early morning, pale turquoise sky and high wispy pearly clouds. All hills and valley behind central dome are covered in brilliant sunlit lime and emerald mosses and soft short grass, with charcoal rocks poking through, and a shallow winding silver-blue stream. No trees or bushes yet. Dense short natural chartreuse grass and fresh vivid green moss carpets the foreground with some patches of stone and earthy tire tracks. This is the stage of low ground cover before forests. Crisp, rich grassy textures. Keep good shadow contrast.
```

### base-life.webp

```text
Stage 4: a lush dense alpine evergreen forest grows on Mars. Scene at glowing golden hour. Stunning rich DEEP GREEN layers of wild pine and cedar trees cover the same mountain slopes from the valley up to the high ridges. Make a very distinct treeline of tall dark conifers standing just behind the dome, clearly visible along the entire width including the center, with golden rays of sunlight cutting through the trees, swirls of mist and glowing peach sky. Foreground is an open mountain meadow clearing with soft short dark green grass, patches of golden wildflowers, little white and purple flowers among rocks, earthy vehicle tracks. No tall plants in front of dome. High contrast and vibrant foliage.
```

### base-world.webp

```text
Stage 5: now a habitable Earthlike world on a clear gorgeous sunny day. This settlement is on a green grassy headland overlooking a magnificent vast sparkling bright turquoise ocean bay DIRECTLY BEHIND the dome. The ocean must be a very obvious wide horizontal band across the middle, clearly visible in central part above dome. Distant rocky green mountain islands rise from the water at both sides taking the place of the original mountains, with the middle of the cliffs opening onto the ocean horizon and a beautiful distant small coastal futuristic white city skyline on the far shore just right of center, crisp blue sky and big sunlit fluffy white clouds, birds in the distance. Keep dome unchanged, no extra buildings in foreground. Rich emerald green short grass with small colorful wildflowers and the same ground tracks across foreground. Natural sunny coastal paradise atmosphere. Clear vivid aquamarine blues and greenery, not brown.
```

## Construcción y meteoritos

La lámina `outpost.webp` reúne 27 piezas con transparencia, organizadas en nueve columnas y tres filas de 160 × 144 píxeles. Cada columna corresponde a un edificio terrestre. La herramienta integrada de generación de imágenes produjo dos variantes de la ilustración original con la misma perspectiva frontal y la luz de atardecer. La primera contiene cimientos con brazos de soldadura amarillos. La segunda muestra estructuras abiertas de acero, diagonales de refuerzo y paneles incompletos. La última fila contiene los edificios originales. Las piezas se alinearon por la base y se exportaron juntas a WebP con calidad 81 y alfa 88.

En el nivel 0 las balizas marcan la parcela desbloqueada. Los niveles 1 a 10 muestran los cimientos, los niveles 11 a 50 la estructura y desde el 51 se conserva el edificio terminado. El destello de soldadura dura 720 ms y se omite con movimiento reducido.

La herramienta integrada generó `meteor.webp` como una roca de basalto agrietado con lava naranja, frente de plasma blanco y estela de fuego a la derecha sobre fondo transparente. Se exportó a 480 × 160 píxeles con calidad 86 y alfa 95. El centro de la roca está a un 20 % del ancho y un 50 % del alto. Tanto el reto como la campaña usan ese punto para orientar la estela y centrar el área de toque.
