---
name: in-your-own-words
description: "Primera respuesta a un encargo de producto, y cuando el usuario escribe /in-your-own-words o $in-your-own-words: explica lo que entendiste, propone cómo mejorarlo, define cuándo está terminado y cómo lo vas a probar. Tras la aprobación, el trabajo no se da por terminado hasta cumplir esa definición."
---

Úsala cuando el usuario la invoque y, sin que la invoque, como primera
respuesta a un encargo que cambia un producto. Su mensaje ya es la petición.
Prepara una propuesta revisable en su idioma con cuatro partes, en este orden:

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
2. **Cómo mejorarla.** Sobre esa petición entendida, sintetiza en 1 línea breve
   cada criterio senior antes de listar las mejoras sugeridas:
   - Qué haría aquí un profesional de primer nivel en este campo que no se está
     pidiendo.
   - De qué material crudo partiría (código, datos, registros, la fuente
     original) en lugar de resúmenes ya digeridos.
   - Qué métodos y herramientas concretas usaría.
   - Qué evidencia, aparte del usuario o de ti, demostraría que el resultado es
     correcto.

   Con esas respuestas, lista las mejoras que de verdad sirven a su objetivo,
   marcadas como sugeridas para que el usuario las acepte o las quite. No
   amplíes el alcance con trabajo que no sirve a su objetivo ni decidas lo que es
   suyo. Si hay un camino claramente más simple, pregúntalo en una línea:
   «¿seguro que quieres X? Sería mucho más simple Y».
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
  decidir) o es mecánico, muestra las cuatro partes con sus palabras y sigue
  trabajando sin esperar.

Esta primera respuesta lleva las cuatro partes, no el formato de cierre; el
cierre llega cuando el trabajo se detiene o termina.

Si el usuario corrige la propuesta o añade requisitos, revísala y vuelve a
terminar el turno esperando aprobación; una corrección por sí sola no autoriza
la ejecución. Tras la aprobación, continúa únicamente con el alcance y las
operaciones autorizadas.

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
