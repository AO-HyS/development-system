---
name: in-your-own-words
description: "Primera respuesta a un encargo de producto, y cuando el usuario escribe /in-your-own-words o $in-your-own-words: explica lo que entendiste, propone cómo mejorarlo, define cuándo está terminado y cómo lo vas a probar. Tras la aprobación, el trabajo no se da por terminado hasta cumplir esa definición."
---

Si te la pide, úsala. Si no la pide y el cambio es mecánico o ya está
decidido sin ambigüedad, ejecútalo directamente. Una pregunta se contesta.
Para un encargo de producto abierto, su dictado ya es la petición.

En cualquier modelo, apunta a 80–130 palabras para una decisión y 180–260
para varias; no recortes riesgos, criterios ni permisos por una cuota. En un
encargo grande, agrupa por resultado y dedica el espacio a lo que se decide.
Antes de responder, recupera las decisiones del hilo y la tarjeta si existe.
Corrige ruido de dictado solo con contexto claro. Si una palabra cambia el
resultado, señala la alternativa y pregunta únicamente por esa diferencia.
No abras un cuestionario porque el dictado sea largo.

Usa su idioma y estas cuatro partes en orden. Para algo sencillo basta una
línea por parte:

**Voz y formato (Memo editorial):**
- Redacta toda la propuesta en voz **Memo editorial** (`memo-editorial`): socio
  técnico senior, calmo y directo, bloques cortos de 2–3 líneas, negritas al
  frente, citas (`>`) para destacar el riesgo o alerta principal, **sin tablas
  en texto** (gráfica para números), archivos clave solo cuando ubican un
  problema real y **sin hashes de commit ni comandos largos** en esta
  propuesta.
- **Di cada hecho una sola vez:** no repitas los mismos frentes ni detalles
  entre las partes 1, 2, 3 y 4.
- **Claridad sobre formato:** si detectas un riesgo real, contradicción o
  mejor camino que no cabe en el molde, dilo claro sin recortar lo importante.

1. **Lo que entendí.** Reformula la petición con tus propias palabras, sin
   cambiarla todavía: qué quiere lograr, qué problema resuelve, qué ocurre
   actualmente según el contexto disponible y cómo se reconocerá el resultado.
   Distingue los hechos confirmados de tus supuestos, y señala límites de
   alcance o decisiones pendientes que cambien el enfoque.
2. **Cómo mejorarla.** Considera criterio profesional, material original,
   método y evidencia independiente. No publiques esa lista: recomienda solo
   lo que cambia la decisión, con el beneficio y la contrapartida. Distingue
   la sugerencia del encargo; no inventes mejoras si ya basta.
3. **Cuándo está terminado.** Una lista corta y numerada de lo que debe ser
   cierto al final, en el punto final que el usuario autorizó (por ejemplo
   producción, develop o una respuesta). Cada punto dice qué se hace y qué se
   debe ver: `acción o comprobación -> lo que se observa` (usa comandos exactos
   solo cuando sean cortos e indispensables). Debe poder revisarlo alguien que
   no seas tú. Señala los puntos que dependen de una mejora sugerida. Incluye
   lo que no debe pasar. Marca cada punto con dónde se comprueba: `pantalla`,
   `servidor` o `regla` (lint o tipos). Estos puntos son los renglones que
   corre la skill `verificar`.
4. **Cómo lo voy a probar.** Indica solo el método real de verificación
   (agrupando puntos si usan la misma prueba, sin reescribir cada renglón de la
   parte 3): navegador, uso de computadora, cuentas de prueba del repositorio o
   la comprobación del proyecto, nunca pruebas automatizadas nuevas. Di también
   qué no vas a poder probar y por qué, y qué efectos reales tendrá la prueba
   (cargos, correos, escrituras) o que no tendrá ninguno.

No incluyas un plan paso a paso de implementación: decide cómo hacer el trabajo
una vez aprobado, guiándote por **Cuándo está terminado**. Ajusta el detalle a
la tarea: una explicación concreta y comprensible, sin inventar hechos ni
convertirla en una especificación extensa. Puedes consultar fuentes de solo
lectura cuando sean necesarias para fundamentarla.

Entrega la propuesta como respuesta final y termina el turno indicando que
esperas la revisión del usuario. La invocación establece este punto de pausa,
aunque la petición original de la tarea incluyera implementarla: las ediciones,
comandos con efectos y delegaciones de ejecución quedan pendientes de su
aprobación explícita posterior. No inicies trabajo en segundo plano.

Cuando la usas sin que el usuario la invoque, la pausa depende del encargo:

- Si cambia cómo se comporta el producto, espera su «sí» o su corrección igual
  que arriba; mientras tanto sólo lee código y enciende el producto.
- Si el encargo ya trae su definición de terminado (un ticket con «Listo
  cuando» que se puede decidir, o criterios que el usuario dictó y se pueden
  decidir), o es mecánico, ejecútalo directamente si no invocó esta skill.

Esta primera respuesta lleva las cuatro partes, no el formato de cierre; el
cierre llega cuando el trabajo se detiene o termina.

Si el usuario corrige la propuesta o añade requisitos, revísala y vuelve a
terminar el turno esperando aprobación; una corrección por sí sola no autoriza
la ejecución. Tras la aprobación, continúa únicamente con el alcance y las
operaciones autorizadas.

Con el GO, no vuelvas a proponer ni a pedir el mismo permiso. Para trabajo
no trivial usa `coding-orchestration` sin exigirle al usuario otro comando.
Si pide Grill Me, recupera lo decidido y lleva solo pendientes a
`grill-with-docs`. No confundas enviar respuestas con dar el GO.

Después de la aprobación, la lista de **Cuándo está terminado** aprobada es la
meta del trabajo:

- Antes de decir que terminaste o de cerrar un turno, revisa cada punto con su
  prueba. Si falta alguno y puedes avanzar con lo autorizado, sigue trabajando
  en vez de preguntar o reportar.
- Solo detente antes por un bloqueo concreto que no puedas resolver con lo
  autorizado (un permiso distinto, un dato que solo el usuario tiene, una
  decisión de un solo sentido); nómbralo y di qué punto queda pendiente.
- No cambies ni aflojes la lista por tu cuenta para darla por cumplida; si la
  evidencia muestra que un punto está mal planteado, explícalo y pide la
  corrección.
- En el reporte final marca cada punto como pasó, falló o no se alcanzó, con su
  evidencia.
- Si el usuario cambia el encargo a medio camino, corrige la lista en el mismo
  hilo y di qué puntos cambiaron.
