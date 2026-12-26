---
name: bloodshot
description: "Motor principal de motion graphics, tipografía cinética, compositing sobre grabaciones reales, variantes --set, hojas de contacto y QA visual/audio usando Bloodshot (Metal GPU / Blood). Úsalo por defecto en videos de marketing MX, tarjetas/intros de recorridos y resúmenes animados de arquitectura."
---

# Bloodshot (`bloodshot` · Motor principal de video y motion)

Usa **Bloodshot** (`development-system video-bloodshot` + `bloodshot` CLI en `~/.local/bin/bloodshot`) como **motor por defecto** para todo video que lleve tipografía cinética, tarjetas animadas, compositing sobre grabaciones reales de producto, variantes A/B con `--set`, hojas de contacto (`sheet`) o escenas 2D/3D procedimentales.

## 1. Regla de frontera (dónde SÍ y dónde NO)

- **SÍ por defecto:** Reels/TikTok `9:16` y demos comerciales (`marketing-video-production-mx`), tarjetas de capítulo y capítulos `surface: "bloodshot"` (intros, cierres, diagramas animados) en `product-tour-video`, resúmenes animados de arquitectura/flujo en `evidence-capture`, y hojas de contacto (`video-bloodshot sheet`) + QA WCAG/audio (`video-bloodshot qa`).
- **NUNCA sustituye captura viva:** en `evidence-capture` de UI y en capítulos `web`/`ios`/`android` de `product-tour-video`, la pantalla de la aplicación SIEMPRE se graba en vivo sobre la app real con clics, respuestas y aserciones reales. Bloodshot envuelve o complementa esos clips reales como `media` plate, jamás los finge.
- **Cero archivos en repos de producto:** guarda proyectos `.bloodshot.json`, fuentes `.blood` y salidas en `~/.development-system/private/video-templates/` o `~/.development-system/private/tours/<slug>/` (nunca dentro de repos de apps).

## 2. Diagnóstico y comandos principales

1. **Verificar entorno antes de renderizar:**
   - `development-system video-bloodshot doctor` — confirma CLI `bloodshot`, Metal GPU y runtime (`~/.development-system/private/tools/bloodshot/scripts/bloodshot`).
2. **Reels comerciales `9:16` MX con variantes `--set` (sin recompilar):**
   - `development-system video-bloodshot reel --clip <grabacion-real.mp4> --hook "<gancho>" --price "<precio MXN>" --cta "<llamado>" --brand "<app>" --audio <voz-gemini.wav> --output <out.mp4> --sheet <grid.png>`
   - Genera variantes cambiando solo `--set hook=... --set price=... --set cta=...` (claves permitidas: `hook`, `price`, `cta`, `brand`, `badge`, `bg`, `ink`, `accent`, `fps`, `duration`, `clip_fit`; cualquier clave desconocida falla de inmediato).
   - Aplica automáticamente zonas seguras `9:16` (≥ 240 px arriba, ≥ 380 px abajo, ≥ 140 px derecha), chip `Datos de demostración`, verificación CoreText (`measure`) sin desbordes, masterización `-16 LUFS` y `video-check --strict`.
3. **Proyectos JSON complejos (`bloodshot project`) y películas `.blood`:**
   - Para escenas personalizadas en JSON (capas, `solid`, `gradient`, `text` con animador por palabra/carácter, `path` SVG, `particles`, `rect`, `transform` bezier, placas de video real): valida y renderiza con `development-system video-bloodshot render <proyecto.json> --audio <voz.wav> --output <out.mp4> --sheet <grid.png>`.
   - Para 3D con *path tracing* (MetalRT), física o shaders propios en `.blood`: usa el runtime en `~/.development-system/private/tools/bloodshot` (`./scripts/bloodshot verify <film>` hasta `CLEAN` antes de `./scripts/bloodshot render <film> <out.mp4> --set k=v`) y consulta su guía completa en `~/.development-system/private/tools/bloodshot/skills/bloodshot/SKILL.md`.
4. **Hojas de contacto y QA nativos:**
   - `development-system video-bloodshot sheet <video.mp4> --output <grid.png> --count 6` — tira etiquetada rápida para revisión visual.
   - `development-system video-bloodshot qa <video.mp4>` — auditoría WCAG 2.3.1 (flashes), salud de cuadro y señal de audio.

## 3. Compuertas obligatorias (sin excepciones)

1. **Shift-left antes de renderizar:** todo proyecto JSON debe pasar `validate --preflight` y `measure` con `overflow = 0`; toda película `.blood` debe pasar `verify` en estado `CLEAN`.
2. **Voz natural Gemini TTS:** confirma cuota de `GEMINI_API_KEY` y sintetiza narración en español de México; jamás uses voces robóticas del sistema operativo.
3. **Verificación técnica y multimodal:** todo MP4 final debe pasar `development-system video-check --strict` y revisión multimodal fresca con `antigravity/gemini-helium medium` (`frames` + `audio` vía `read_file`) antes de entregarse al dueño embebido inline `![<título>](/abs/path.mp4)`.
