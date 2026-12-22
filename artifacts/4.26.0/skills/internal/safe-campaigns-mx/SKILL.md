---
name: safe-campaigns-mx
description: "Adquisición pagada y crecimiento orgánico seguro en México: optimización por conversión real, 4 UTMs, bloqueo a Pangle/Audience Network, reglas de paro por gasto y cero riesgo de bloqueo en redes."
---

# Campañas y Crecimiento Autónomo Seguro en México (`safe-campaigns-mx`)

Diseña y opera sistemas de adquisición en **México** que generen clientes reales con mínima intervención manual, sin quemar presupuesto en clics basura ni poner en riesgo las cuentas sociales.

## 1. Candado absoluto de gasto y publicaciones

- **Nunca** enciendas campañas, subas presupuesto ni publiques en cuentas reales sin aprobación explícita del dueño sobre: piezas finales, enlaces con UTMs, objetivo y tope de presupuesto en MXN.
- Toda pieza debe coincidir 100% con `.agents/product-marketing.md` (oferta, precios en MXN y promesas reales del producto hoy en producción).

## 2. Reglas de pauta pagada en México (lecciones reales)

- **Optimiza siempre por conversión real, jamás por Tráfico/Clics:** las campañas de Tráfico compran clics curiosos sin registro. Configura y verifica antes de gastar el evento real en Píxel/CAPI y PostHog (`Lead`, `registration_started`, `signup_organization_activated` o `paid_conversion`).
- **4 UTMs obligatorias en cada anuncio:** `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` (único por creativo). Sin UTMs verificadas en PostHog no se gasta $1 MXN.
- **Exclusiones obligatorias por defecto:**
  - En **Meta Ads:** solo **Instagram Feed/Reels + Facebook Feed/Reels** (desactiva **Audience Network**).
  - En **TikTok Ads:** desactiva **Pangle** (genera clics masivos basura); prefiere TikTok orgánico hasta validar el embudo en Meta o Google Search.
- **Segmentación por sub-mercado mexicano:**
  - *Micro-negocio / B2C / Maestros:* segmentación amplia en México o plazas objetivo (ej. CDMX/EDOMEX, GDL, MTY, QRO, PUE; edad 22–55) dejando que **el gancho visual y el copy de los primeros 2 s filtren al comprador**.
  - *PyME B2B / Colegios / Profesionistas:* prioriza **Google Search de alta intención** (palabras clave locales en México) + retargeting limpio + LinkedIn solo si el ticket anual justifica el CPL alto.
- **Reglas de paro automáticas antes de encender:**
  - Fija un **tope diario y total de prueba en MXN** (ej. Ola 1 quirúrgica: $700–$1,500 MXN en 7 días).
  - **Freno por creativo:** si una pieza gasta su tope (ej. `$250 MXN` en micro-SaaS) con **0 activaciones reales** atribuibles en PostHog, se pausa y se cambia el gancho antes de seguir gastando.
  - **Disparadores para tocar la landing (no rediseñar a ciegas):** si tras ≥100 visitas calificadas el paso a registro cae debajo de 3% → audita con `cro` + `copywriting`; si tras ≥20 inicios de registro menos de 25% se activa → corrige `signup` + `onboarding`.

## 3. Crecimiento orgánico sostenible y anti-bloqueo

- **Prohibido automatizar Instagram en navegador (Playwright/Edge/scripts):** provoca inhabilitación permanente por integridad de cuenta. Publica solo vía canales oficiales autorizados (Meta Business Suite / API oficial) o manualmente.
- **Cadencia sana en cuentas nuevas o en crecimiento:** **3 a 4 publicaciones por semana por red** (nunca ráfagas de 2/día con video IA repetitivo).
- **Mezcla editorial:** al menos **60% producto real o contenido práctico del oficio** y máximo **40% escenas generadas con IA**; nunca dos piezas seguidas con el mismo formato ni la misma estructura de gancho.
- **Activos que trabajan solos 24/7 (compounding):**
  - SEO local y páginas comparativas reales en México (`seo-audit`, `ai-seo`, `competitors`).
  - Secuencias automáticas de activación y conversión dentro del producto (`onboarding`, `paywalls`, `emails`, `referrals`).
  - Flujos de WhatsApp oficiales (solo sobre cuentas y plantillas aprobadas, jamás spam frío).

## 4. Checklist previo a gastar $1 MXN (4 candados)

1. Evento de conversión + 4 UTMs verificados de punta a punta en PostHog y Píxel.
2. Piezas finales aprobadas por `marketing-video-production-mx` (`video-check` + cross-review multimodal).
3. Ubicaciones limpias (sin Audience Network ni Pangle) y tope total + regla de paro escritos.
4. Confirmación explícita del dueño sobre presupuesto, fechas y enlaces.
