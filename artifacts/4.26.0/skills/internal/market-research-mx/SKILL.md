---
name: market-research-mx
description: "Investigación y estudio de mercado 100% México por sub-mercado (micro-negocios, profesionistas, educación/salud, PyME B2B, B2C AMAI) con fuentes oficiales (INEGI/DENUE/ENOE/AMVO) y validación antes de construir."
---

# Investigación de Mercado en México (`market-research-mx`)

Evalúa si un producto, nicho o expansión tiene demanda real en **México** antes de programar o gastar en campañas. Nunca apliques supuestos de EE. UU. ni mezcles sub-mercados mexicanos distintos.

## 1. Clasifica primero el sub-mercado mexicano (obligatorio)

México no es un solo mercado. Identifica cuál de estos 5 perfiles compra realmente (si hay dos distintos, como maestro SEP y director de colegio privado, **sepáralos en análisis distintos**; jamás los promedies). Consulta [submercados-mexico.md](references/submercados-mexico.md) para hábitos, pagos, canales y precios de referencia:

1. **Micro-negocio de oficio (0–10 empleados):** barberías, salones, uñas, talleres, fondas, estética. Celular/WhatsApp/libreta, alergia a dar tarjeta, decide por dolor inmediato.
2. **Profesionista independiente y consultorio:** nutriólogos, médicos, dentistas, psicólogos, contadores, abogados. Compra orden, imagen profesional y horas ahorradas; pide **CFDI 4.0**.
3. **Instituciones y sector educativo/salud:** separa **maestro/profesional público** (paga de su bolsillo, quincena, calendario SEP) de **colegio privado o clínica** (decisión de dirección, cotización, presupuesto anual).
4. **PyME formal B2B (10–100+ empleados):** compra consultiva (dueño + gerente), soporte real en español por WhatsApp/llamada, ROI, migración asistida, CFDI + complementos de pago.
5. **Consumidor final (B2C por NSE AMAI y plaza):** distingue AB/C+ vs C/C-/D+ y CDMX/MTY/GDL vs ciudades medias; sensible a quincenas (15 y 30), MSI, reseñas y confianza en el pago.

## 2. Regla estricta anti-humo numérico

- **Prohibido inventar estadísticas** («el mercado crece 18% anual», «TAM de $500M» sin fuente).
- Toda cifra externa lleva **fuente oficial mexicana, enlace y fecha** (usa `exa-search` o búsqueda web sobre fuentes primarias: INEGI Censos Económicos, DENUE por código SCIAN, ENOE, ENIGH, Data México, AMAI NSE, AMVO, IFT, Banxico, Profeco, precios públicos reales en MXN).
- **Nunca mezcles unidades incompatibles:** no sumes ni compares *personas ocupadas* (ENOE) contra *establecimientos* (DENUE), ni el *incremento* entre censos contra el *total* de negocios.
- Si no existe dato oficial para un nicho opaco o hiperlocal, decláralo explícitamente como **`supuesto`**, da un rango (pesimista / base / optimista) y diseña validación en campo.

## 3. Tamaño de abajo hacia arriba (bottom-up en MXN)

Calcula siempre de abajo hacia arriba, nunca de arriba hacia abajo:
1. **Universo direccionable real:** establecimientos o compradores exactos en la plaza/sub-mercado (DENUE SCIAN o padrón verificable).
2. **Alternativa actual real en México:** casi nunca es otro SaaS gringo; suele ser **WhatsApp + libreta + Excel + llamadas** o un competidor local con precios en MXN.
3. **Segmento alcanzable en 12 meses:** cuántos puedes alcanzar con tus canales reales sin quemar presupuesto.
4. **Disposición a pagar comprobada:** precios reales que hoy pagan en MXN por alternativas o herramientas similares (no conviertas USD × tipo de cambio).

## 4. Validación en campo estilo *The Mom Test* (adaptado a México)

En México la cortesía genera falsos positivos («está padrísimo, sí lo usaría»). Nunca preguntes «¿comprarías esto?». Entrega siempre 5 preguntas sobre **hechos pasados y dinero/tiempo ya perdido**:
- «Cuéntame la última vez que te pasó [dolor] esta semana, ¿cómo lo resolviste?»
- «¿Cuánto te costó o cuántas horas perdiste en eso el mes pasado?»
- «¿Ya pagaste por algo para resolverlo? ¿Por qué dejaste de usarlo o por qué sigues con libreta/WhatsApp?»
- **Señal real de compra:** solo cuenta tiempo comprometido, cuenta creada y usada con datos reales, o pago/anticipo — nunca un «me interesa».

## 5. Entregable mínimo

Entrega en español claro (`memo-editorial`):
1. **Sub-mercado(s) mexicano(s) y plaza** (separados si hay más de uno).
2. **Evidencia verificada** (fuente oficial + fecha + qué permite concluir y qué NO concluye).
3. **Competencia real** (incluyendo libreta/WhatsApp y rivales en MXN) y ventaja defendible.
4. **Tamaño bottom-up en MXN** (hechos vs supuestos explícitos).
5. **Veredicto `construir / validar primero / no construir`** + 5 preguntas *Mom Test* MX.
6. **Puente a siguiente paso:** si avanza, pasa a `business-plan-finance-mx` y actualiza `.agents/product-marketing.md` (`product-marketing`).
