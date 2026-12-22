# Referencia financiera y fiscal operativa en México

Valores de referencia para modelar negocios digitales, SaaS y servicios en México. Verifica tasas vigentes antes de comprometer contratos o declaraciones (no sustituye a un contador público).

## Impuestos y facturación (MX)

- **IVA (16% tasa general; 8% zona fronteriza si aplica):**
  - En precios visibles a consumidor final y micro-negocios (Profeco), publica **precio final con IVA incluido** (ej. `$399 MXN/mes, IVA incluido` → ingreso neto para tu negocio = `$343.97 MXN`).
  - En propuestas B2B, PyMEs, colegios y clínicas, cotiza precio base `+ IVA` y prepara emisión de **CFDI 4.0** (constancia de situación fiscal, régimen, código postal, uso CFDI y complemento de pago si cobran en parcialidades o diferido).
- **ISR / Regímenes comunes al arrancar:**
  - *RESICO Persona Física:* tasa efectiva baja sobre ingresos efectivamente cobrados (1% a 2.5% según tope anual), sujeto a requisitos de elegibilidad del SAT (no ser socio/accionista de personas morales salvo excepciones).
  - *Persona Moral (SA / SAPI / SAS):* 30% ISR sobre utilidad fiscal; permite deducir gastos operativos con CFDI, nómina y levantar inversión, con mayor carga contable mensual.
  - Incluye siempre una línea mensual de **contabilidad + timbrado CFDI** en costos fijos.

## Comisiones reales de cobro en México (orden de magnitud)

Verifica la tarifa vigente de tu cuenta antes de cerrar márgenes:
- **Stripe México (tarjetas nacionales):** ~3.6% + $3.00 MXN + IVA sobre la comisión (tarjetas internacionales y conversión de divisa suman sobrecargo).
- **Mercado Pago México (checkout / link / suscripción):** ~3.49%–3.99% + $4.00 MXN + IVA según plazo de acreditación; ampliamente confiable para micro-negocios y B2C mexicano.
- **SPEI (transferencia directa o cuenta CLABE vía STP/Stripe/Mercado Pago):** costo muy bajo o fijo mínimo; ideal para tickets B2B (> $1,500 MXN) y planes anuales/semestrales sin comisiones porcentuales altas.
- **OXXO / efectivo referenciado:** comisión fija + porcentaje del agregador + tiempo de acreditación (24–48 h); útil solo para prepagos, no para cobro recurrente automático.
- **Meses sin intereses (MSI):** el negocio absorbe la sobretasa bancaria (típicamente 4% a 15%+ según 3/6/12 meses); jamás ofrezcas MSI sin meter esa sobretasa directo en el margen.

## Costos variables típicos en productos digitales MX

- **WhatsApp Business API (Meta):** costo por conversación/plantilla según categoría (marketing, utilidad, autenticación) en USD convertido a MXN; modela siempre un tope por cliente activo para evitar fugas.
- **Modelos de IA / voz / video:** calcula el costo por usuario activo mensual en escenario de uso intensivo (p95), no solo en uso promedio.
- **Infraestructura (Vercel/Convex/Cloudflare/Resend):** incluye el salto de plan gratuito a plan pagado al cruzar usuarios activos.

## Calendario de estacionalidad en México

- **Días 15 y 30 (quincenas):** picos claros de pago y conversión en B2C, micro-negocios y maestros.
- **Enero (cuesta de enero):** contracción fuerte de gasto discrecional B2C; buen mes para planeación B2B.
- **Marzo–abril (Semana Santa):** caída temporal en oficinas B2B/escuelas; pico en turismo y belleza.
- **Julio–agosto (regreso a clases SEP):** pico máximo para educación, padres de familia y uniformes/útiles.
- **Noviembre (Buen Fin):** alta competencia en pauta (CPM sube 30–80%); útil solo con oferta clara y margen sano.
- **Diciembre (aguinaldo y posadas):** pico de consumo y servicios de belleza/comercio; frenón en compras B2B después del 12 de diciembre.
