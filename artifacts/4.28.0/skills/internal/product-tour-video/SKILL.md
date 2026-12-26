---
name: product-tour-video
description: "Produce videos largos y compartibles de recorrido completo de una app (o un flujo puntual) desde todos los puntos de vista con motor programático, tarjetas animadas y capítulos Bloodshot por defecto, guion sin jerga interna, aserciones vivas, video-check estricto y revisión multimodal sobre el MP4 final."
---

# Video de Recorrido de Producto (`product-tour-video`)

Produce recorridos en vivo de alta calidad que el dueño puede reenviar a cualquier persona (cliente, socio, inversionista o equipo) diciendo: **«Mira, esto es lo que hace la aplicación»**.

Distinción clara frente a otras skills:
- **`product-tour-video` (esta skill):** presentación completa y compartible de toda la app desde todos sus roles (o de un flujo específico si así se pide).
- **`evidence-capture`:** prueba rápida de entrega interna para un PR o cambio puntual.
- **`marketing-video-production-mx`:** anuncios cortos `9:16` / `4:5` para pauta y redes sociales (con Bloodshot como motor principal).
- **`bloodshot`:** autoría de tarjetas animadas, capítulos 2D/3D, compositing y hojas de contacto en Metal GPU.

## 1. Reglas obligatorias antes de grabar

1. **Alcance por defecto:** recorre **toda la aplicación desde todos los roles y puntos de vista relevantes** (visitante, cliente, operación, administración, etc.). Solo limita a un flujo cuando el usuario lo indique explícitamente (`--solo-flujo <flow>` o `--capitulos <ids>`).
2. **Tono 100 % compartible (`audience: "general"`):** español de México natural, cálido y claro para cualquier tercero. **Prohibido** dirigir la narración a «Alejandro», hablar de cambios internos («hicimos», «pediste», «en este PR») o pronunciar jerga de desarrollo (`develop`, `commit`, `Break-UI`, `mock`, `WhatsApp falso`, `localhost`).
3. **Receta reutilizable fuera del repositorio:** guarda `tour.json` en `~/.development-system/private/tours/<slug>/tour.json` (nunca dentro del repo de la app, para mantener `check-no-tests` en `0`). Si ya existe una receta previa para la app, actualízala en lugar de rehacerla desde cero.
4. **Ancla del producto:** lee `.agents/product-marketing.md`, `PRODUCT.md` y el mapa de funciones/verificación del repo para usar el nombre real del producto, precios vigentes en MXN y flujos reales (cero datos ficticios incoherentes ni PII real).

## 2. Flujo programático obligatorio (`development-system video-tour`)

1. **Inicializar o actualizar receta (Bloodshot activo por defecto):**
   - `development-system video-tour init <slug>` crea `tour.json` con `app.cardEngine: "bloodshot"` por defecto. Redacta capítulos por rol/módulo y **beats** cortos (15–35 s) con acciones reales en vivo y aserciones por beat (`urlIncludes`, `textVisible`, `textAbsent`, `noSpinners`, `noBrokenImages`, `theme`, `noInternalText`).
   - Entre cambios de rol usa tarjetas editoriales animadas en **Bloodshot** (`roleTransitionCard: true`; el motor cae automáticamente a HTML/Chrome solo si el entorno carece del binario `bloodshot`). No muestres logins crudos en cámara salvo que el acceso/alta sea parte del flujo.
   - Para intros editoriales, cierres o diagramas animados de flujo/arquitectura, agrega capítulos `surface: "bloodshot"` con `bloodshotProject` (JSON validado y medido por CoreText) o `bloodshotFilm` (película `.blood` + `params` para `--set`). **Nunca** uses `surface: "bloodshot"` para sustituir pantallas reales de la app (`web`, `ios`, `android`).
2. **Lint shift-left (obligatorio antes de sintetizar o grabar):**
   - `development-system video-tour lint <tour.json>` — valida esquema, tono externo y existencia de proyectos Bloodshot/clips antes de gastar voz o tiempo de grabación.
3. **Construcción guiada por audio (`1.0x` natural):**
   - Confirma cuota/inclusión de `GEMINI_API_KEY` antes de sintetizar (jamás sustituyas por una voz robótica del sistema operativo).
   - Corre `development-system video-tour build <tour.json>` (o añade `--solo-flujo <flow>` / `--capitulos <a,b>` / `--fps 60`).
   - El motor sintetiza y cachea la voz por SHA-256 primero, graba cada capítulo vivo a ritmo humano real con aserciones vivas (abortando con captura diagnóstica si una pantalla se atora, queda en spinner o tiene imágenes rotas), renderiza tarjetas animadas y capítulos `surface: "bloodshot"` en Metal GPU, genera marcadores de capítulo `FFMETADATA1`, masteriza audio lineal a `-16 LUFS` (`48 kHz` AAC) y ejecuta automáticamente `development-system video-check --strict`.
4. **Corrección incremental rápida:**
   - Si un capítulo falla en aserción o revisión multimodal, corrige solo ese capítulo y re-ejecuta `development-system video-tour build <tour.json> --solo-capitulo <id>` para reutilizar el caché de voz y los capítulos intactos.
   - Para capítulos nativos (`ios`/`android`), graba el clip real en el simulador/dispositivo (`device_open` / `agent-device`) y referéncialo en `chapter.clip` o `chapter.captureCommand` para que pase por el mismo pipeline de voz, tarjetas Bloodshot, capítulos y `video-check --strict`.

## 3. Revisión multimodal real antes de entregar (obligatoria)

1. Envía el **MP4 final ensamblado** y el `.tour-report.json` a un revisor multimodal fresco (`antigravity/gemini-helium` `medium`) usando `read_file` con `VideoOptions: { ContentLayers: ["frames", "audio"] }`.
2. **Prohibido aprobar revisando solo 4 capturas estáticas + WAV sueltos:** en videos largos (> 3 min), divide la inspección del MP4 final en ventanas continuas de 2–3 minutos (`FPS: 0.35–0.5`, `MediaResolution: "medium"`) cubriendo el 100 % del recorrido. Puedes apoyar el diagnóstico con `development-system video-bloodshot sheet` y `video-bloodshot qa`, pero nunca sustituyen la inspección del MP4 final.
3. El revisor debe confirmar:
   - Audio nítido en español de México, volumen parejo, sin cortes, sin silencios muertos y **100 % en tono compartible** (cero «Alejandro», cero jerga interna).
   - Coincidencia real entre narración y acciones en pantalla en todos los capítulos y puntos de vista prometidos (sin pantallas atoradas, botones congelados, cuadros negros/blancos, desbordes en tarjetas ni imágenes rotas).
4. Si aparece cualquier defecto P0/P1, corrige con `--solo-capitulo <id>`, vuelve a pasar `video-check --strict` y re-verifica el tramo corregido antes de entregar.

## 4. Entrega limpia y lista para compartir

- Inserta el video inline en T3 con la línea exacta de `video-check`: `![<título>](/abs/path.mp4)` (nunca `file://`).
- Incluye el índice compartible de capítulos (`development-system video-tour chapters <report.json>`).
- Sube el MP4 a Google Drive solo si el dueño pidió enlace compartible.
- Detén servidores locales/simuladores propios y confirma limpieza con `development-system hygiene`.
