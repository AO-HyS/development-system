---
name: marketing-video-production-mx
description: "Producción de videos y estáticos de campaña para México (Reels/TikTok 9:16, estáticos 4:5 y demos comerciales) con stack $0 extra, zonas seguras, audio lineal y revisión multimodal obligatoria."
---

# Producción de Videos y Creativos de Campaña MX (`marketing-video-production-mx`)

Produce piezas comerciales reales para **México** (Reels/TikTok `9:16`, estáticos `4:5` y demos de producto) que conviertan sin perder rumbo ni repetir fallos de ensamblaje.

## 1. Ancla obligatoria antes de escribir un guion

1. Lee `.agents/product-marketing.md` del repositorio (sub-mercado mexicano, oferta vigente exacta, precios en MXN y promesas permitidas). **Prohibido** revivir ofertas retiradas (ej. «7 días gratis» si la oferta vigente es Plan Gratis $0).
2. Define un **solo negocio/escenario ficticio coherente** de principio a fin (mismo nombre, mismos precios reales en MXN, mismo oficio). Jamás mezcles dos negocios ni llames «barbero» a un salón de color en el mismo video.
3. Escribe en **español mexicano natural** (como habla el cliente real del sub-mercado), sin modismos exagerados ni traducción robótica del inglés.

## 2. Stack de producción a $0 extra (orden de preferencia)

Verifica siempre cuota/inclusión antes de ejecutar:
- **Escenas editoriales / fondos / estáticos 4:5:** Nano Banana (`image-generator` incluido en Antigravity Ultra). Mantén una misma dirección visual, luz y paleta entre las piezas de una misma ola.
- **Clips con movimiento IA (cuando aporten):** Google Flow (créditos incluidos en Google AI Ultra) — **revisa y desactiva marca de agua visible** antes de usar clips en anuncios.
- **Voz en español natural:** Gemini TTS (`GEMINI_API_KEY`, voces como `Puck`, `Sulafat`, `Kore`). Jamás uses voces robóticas del sistema operativo.
- **Producto en movimiento real:** grabación real de la app viva (flujo completo con clics y estados reales; **cero puntos de toque falsos** y **cero recortes que corten precios o botones**).
- **Ensamblaje reproducible:** FFmpeg (script determinista) o **Remotion** (React → MP4 determinista cuando haya tipografía cinética, tarjetas de datos o múltiples variantes por segmento).

## 3. Reglas técnicas y visuales anti-fallos (obligatorias)

- **Formatos:** `9:16` (`1080×1920`, `30 fps`, `12–25 s` para Reels/TikTok); `4:5` (`1080×1350` para estáticos/carrusel de Meta Feed); `16:9` (`1920×1080` para YouTube/landing).
- **Zonas seguras móviles (`9:16`):** margen superior **≥ 240 px**, margen inferior **≥ 380 px** y franja derecha libre (~140 px) para iconos de Reels/TikTok. Ningún texto, precio ni botón entra en zona tapada.
- **Diseño para vista sin sonido:** subtítulos grandes, alto contraste y sincronizados palabra/frase; el gancho (0–2 s) debe entenderse en silencio.
- **Transparencia y privacidad:** coloca chip visible **`Datos de demostración`** sobre cualquier pantalla de producto (en zona segura); **cero** números de teléfono reales, correos privados ni datos de clientes reales.
- **Audio limpio:** música/efectos sin reinicios bruscos; normalización **`loudnorm` lineal en 2 pasadas a `-16 LUFS`** (evita bombeo de ruido ambiente), mezcla voz clara sobre fondo (`-22` a `-26 dB` de cama musical), codec `aac`.
- **Contexto controlado:** no cargues docenas de cuadros pesados en un solo hilo (evita reventar límite de media); inspecciona una sola hoja de contactos (`grid` de 6–10 momentos clave) por iteración.

## 4. Paquete completo por cada pieza

Cada video o estático se entrega acompañado de:
1. **Copy para Meta Ads validado contra límites:** texto principal (~125 chars visibles), título (≤ 40 chars) y descripción (≤ 30 chars).
2. **Caption orgánico** listo para FB/IG/TikTok + nota si requiere etiqueta de contenido generado con IA.
3. **URL de destino con 4 UTMs obligatorias:** `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`.
4. **Hipótesis comprobable** (qué métrica específica gana esta pieza y cuándo se pausa según `safe-campaigns-mx`).

## 5. Verificación obligatoria antes de entregar

1. Corre `development-system video-check <archivo.mp4> --label "<título>"` (`h264`, `yuv420p`, `faststart`, `fps <= 120`, `aac`, embed inline `![título](/abs/path.mp4)` sin `file://`).
2. Pasa **cross-review multimodal** con `antigravity/gemini-helium medium` (video: cuadros + audio) o `factory/claude-opus-5-6 high` (estáticos 4:5 y hoja de contactos) verificando continuidad, zonas seguras, subtítulos, audio sin solapes y verdad de oferta. Corrige todo P0/P1 antes de mostrar al dueño.
