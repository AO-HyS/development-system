---
name: business-plan-finance-mx
description: "Plan de negocio, precios en MXN, unit economics, IVA/CFDI/comisiones reales y flujo de caja en 3 escenarios para productos y empresas en México."
---

# Plan de Negocio y Finanzas en México (`business-plan-finance-mx`)

Construye planes de negocio y modelos financieros aterrizados a la realidad fiscal, operativa y de cobro en **México** (100% MXN). Nunca proyectes números bonitos para justificar una idea; si los números no cierran, dilo de frente.

Consulta [finanzas-mexico.md](references/finanzas-mexico.md) para impuestos, comisiones de cobro y estacionalidad mexicana.

## 1. Precios anclados al sub-mercado mexicano (no conversión de USD)

- Parte siempre del sub-mercado definido en `market-research-mx` / `.agents/product-marketing.md`.
- **Prohibido** tomar un SaaS de $49 USD y multiplicarlo por el tipo de cambio. Ancla el precio contra: (a) cuánto dinero/tiempo pierde hoy el cliente en MXN, (b) qué paga por alternativas reales en México, y (c) su capacidad de pago mensual/quincenal.
- Declara explícitamente si el precio mostrado incluye **IVA 16%** (obligatorio en precios al público B2C y micro-negocios) o es **+ IVA** (estándar en cotizaciones B2B/PyME/colegios).
- Considera fricción de cobro: en micro-negocios, exigir tarjeta en día 1 desploma la conversión; evalúa Freemium $0 → Pro, pago por SPEI/Mercado Pago o prepago semestral/anual.

## 2. Unit Economics reales (sin maquillaje)

Calcula cada métrica con fórmula explícita y marca qué viene de datos reales vs `supuesto`:
- **ARPU neto mensual (MXN):** precio cobrado menos IVA (si va incluido) menos comisión real de pasarela (Mercado Pago / Stripe MX / SPEI / OXXO) y costo variable directo por cliente (IA, WhatsApp API, servidor, correo).
- **Margen bruto por cliente (%)** y **Margen de contribución.**
- **CAC real por canal (MXN):** `(gasto en pauta + costo de tiempo y herramientas) ÷ nuevos clientes de paga activados` (nunca ÷ clics ni ÷ registros gratis; ej. `($10,000 + $2,000) ÷ 100 = $120 MXN`).
- **Churn mensual realista en México:** en micro-negocios y B2C mexicano el churn inicial suele ser más alto (8–15%/mes) si no hay hábito semanal; en B2B/colegios con contrato anual baja (1–3%/mes).
- **LTV, relación LTV/CAC y Payback en meses:** alerta explícita si `LTV/CAC < 3` o `Payback > 6 meses` en negocio autofinanciado.

## 3. Flujo de caja 12–24 meses en 3 escenarios + estacionalidad MX

Entrega siempre **Pesimista / Base / Optimista** (nunca un solo escenario optimista), incorporando:
- Costos fijos reales (infraestructura, dominios, contabilidad, soporte, pauta tope) y capital inicial máximo que estás dispuesto a arriesgar.
- **Estacionalidad mexicana** aplicable al giro: quincenas (15 y 30), cuesta de enero, Semana Santa, regreso a clases SEP (julio–agosto), Buen Fin (noviembre) y aguinaldo/diciembre.
- **Punto de equilibrio exacto:** cuántos clientes de paga activos cubren costos fijos y en qué mes se alcanza en cada escenario.

## 4. Candado de viabilidad (alerta frontal)

Si los supuestos dados arrojan **margen negativo, CAC impagable o payback irreal**, detente y señálalo primero con números exactos antes de seguir. Indica cuál palanca concreta cambia la ecuación (subir ticket, cobrar anual por SPEI, cambiar a canal orgánico/WhatsApp, reducir costo variable de IA/mensajería o descartar el segmento).

## 5. Entregable mínimo

1. **Resumen ejecutivo y sub-mercado mexicano** (1 bloque claro).
2. **Estructura de precios y cobro en MXN** (IVA, pasarela, facturación CFDI 4.0).
3. **Unit economics** (ARPU neto, costos variables, margen, CAC, churn, LTV, payback).
4. **Proyección 12–24 meses en 3 escenarios** (pesimista, base, optimista) + punto de equilibrio + capital en riesgo.
5. **Sensibilidad y riesgos fiscales/operativos** (qué pasa si el CAC sube 2× o el churn sube 50%). Nota honesta: este modelo no sustituye el dictamen de un contador público en México.
