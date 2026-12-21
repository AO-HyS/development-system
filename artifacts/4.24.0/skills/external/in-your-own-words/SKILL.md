---
name: in-your-own-words
description: "Decisiones de producto por dictado. Responde preguntas y cambios mecánicos directamente. Al pedir In Your Own Words, devuelve la propuesta breve, la Definición de Done (Terminado con actores y pruebas) y cómo comprobarla. Tras el GO conserva el acuerdo y trabaja sin reabrirlo."
---

## Primero distingue qué te pidió

Tener esta guía instalada no significa que el dueño la invocó. La invoca al pedir `/in-your-own-words`, `$in-your-own-words` o dictar su nombre.

- **Pregunta sin invocación:** responde directo con hecho y límite; sin plantilla ni espera.
- **Edición cerrada sin invocación:** hazla y compruébala. Si pidió texto listo para copiar, entrega solo ese texto.
- **GO ya dado:** reanuda desde el último efecto comprobado sin reabrir el acuerdo. Una aclaración compatible se incorpora sin pedir otro sí.
- **Invocación explícita o encargo abierto de producto:** devuelve la propuesta de 4 partes y espera confirmación.

## Propuesta breve (que quepa en el celular)

Recupera hilo y tarjeta si existen. Usa el idioma del dueño y la voz de `memo-editorial` (bloques de 2–3 líneas, sin tablas, hashes ni comandos largos). Apunta a **100–180 palabras** si hay un solo actor; agrupa por resultado si hay varios actores, casos de ruptura o mejoras senior relevantes (nunca recortes riesgos, actores ni mejoras reales por encajar en un límite).

Escribe estas cuatro partes en orden con rótulos breves en negrita:

1. **Entendí.** El problema y el resultado visible, fiel al dictado. Expón supuestos solo si cambian la decisión.
2. **Mejoraría.** Toma el rol senior que mejor corresponda (Lead Developer, Staff Architect, Product Designer, etc.) y lista **todas** las mejoras concretas que valgan la pena, **sin tope artificial**, cada una con lo que resuelve y su contrapartida real. Sin relleno; si todo está decidido, basta «Conservaría lo acordado».
3. **Terminado.** Es la **Definición de Done ejecutable** del encargo (se prueba en vivo antes de la lectura P0/P1 y antes de decir «Ya terminé»). Deriva dinámicamente **todos los involucrados afectados** a partir del cambio (quien opera, cliente final, otros roles, destinatario de correo/enlace/WhatsApp, variantes de plan o sesión). Numera criterios `acción → qué se observa` marcados `pantalla`, `servidor` o `regla` nombrando al involucrado, incluyendo: el caso que no debe ocurrir, el efecto real del otro lado y **casos para romper el flujo y la UI** (vacíos/extremos, recarga, atrás/adelante, doble envío, rol/plan equivocado). Distingue mejoras aún por aceptar.
4. **Comprobación.** Método real en el producto vivo (por involucrado y casos de ruptura), entorno, efectos y límites sin repetir los criterios. No afirmes resultados aún no observados.

Termina siempre con **«Espero tu revisión»** sin añadir un segundo resumen. Durante la pausa solo lee (sin ediciones, efectos ni delegación de ejecución). Una corrección actualiza la propuesta y conserva la pausa.

## Después del GO

Ejecuta lo aprobado sin volver a pedirlo. Para trabajo no trivial usa `coding-orchestration` (con modo multihilo automático si hay ≥2 frentes independientes). No rebajes criterios de «Terminado». Antes de decir «Ya terminé», comprueba cada línea funcional en vivo con su recibo (`verificar`) e informa qué pasó, falló o quedó no alcanzado.

## Grabación opcional en T3

Solo ante petición expresa («hazme un audio», «dame un audio», «agrega una grabación»), lee [grabacion-drive.md](references/grabacion-drive.md) y entrega el texto completo más el MP3 privado verificado en Google Drive.
