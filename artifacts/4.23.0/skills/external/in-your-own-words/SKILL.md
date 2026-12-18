---
name: in-your-own-words
description: "Decisiones de producto por dictado. Responde preguntas y cambios mecánicos directamente. Al pedir In Your Own Words, devuelve la propuesta breve, cuándo está terminada y cómo comprobarla. Tras el GO conserva el acuerdo y trabaja sin reabrirlo."
---

## Primero distingue qué te pidió

Leer esta guía, tenerla instalada o ver su nombre en instrucciones internas
no significa que el dueño invocó la propuesta. La invoca en su petición,
también con /in-your-own-words, $in-your-own-words o al dictar su nombre.

- **Pregunta sin invocación.** Responde al principio. Da el hecho que lo
  respalda y el límite que cambia la conclusión. Termina ahí. En una duda
  puntual bastan dos frases. Sin plantilla, auditoría ofrecida ni espera.
- **Edición cerrada sin invocación.** Hazla y comprueba lo que cambió.
  Si pidió un texto listo para copiar, entrega únicamente ese texto,
  respetando literalmente lo que dejó fijado. Sin introducción ni cierre.
- **GO ya dado.** Reanuda en el último efecto comprobado. Una aclaración
  compatible se incorpora sin pedir otro sí. Una explicación del acuerdo
  anterior no reinicia el trabajo. Si pide expresamente revisar otra
  propuesta, la pausa cubre lo que queda por decidir.
- **Invocación explícita o encargo abierto de producto.** Devuelve una
  propuesta como se indica abajo. Sin invocación, si ya hay criterios
  decidibles en el dictado o el «Listo cuando» del ticket, actúa directamente.

## Una propuesta que quepa en el celular

Recupera el hilo y la tarjeta si existe. Respeta sus decisiones. Usa su idioma,
la voz de `memo-editorial`, frases normales y bloques breves. No abras Grill Me
por la longitud del dictado. Corrige ruido evidente. Si una palabra cambia
el resultado, señala la diferencia y pregunta solo lo que la resuelve.
Puedes consultar fuentes en modo de lectura para fundamentar la respuesta.

Para una decisión apunta a **100–180 palabras** si hay un solo actor; si
hay varios involucrados, casos de ruptura o mejoras técnicas relevantes, agrupa
por resultado en bloques breves sin paja. Primero recorta saludos, repeticiones
y explicación del proceso. Nunca recortes un involucrado afectado, un caso para
romper el flujo o la UI, una mejora senior real, un riesgo ni un límite de
autorización por encajar en un número.

Escribe estas cuatro partes en orden. Usa rótulos breves en negrita, sin
subapartados, tablas, hashes ni comandos largos.

1. **Entendí.** El problema y el resultado visible, fiel al dictado. Expón
   supuestos solo si alteran la decisión.
2. **Mejoraría.** Ponte en el rol senior que mejor corresponda al encargo
   (Senior/Lead Software Developer, Staff Architect, Product Designer, etc.,
   según el dominio) y lista **todas** las mejoras concretas que valgan la
   pena, **sin tope artificial** (no te limites a una sola). Cada mejora indica
   qué resuelve y su contrapartida real; cero relleno ni tareas inventadas. Si
   todo está decidido y no ves mejoras reales, basta «Conservaría lo acordado».
   Contrasta internamente práctica profesional, material original, método y
   evidencia independiente sin publicar esa lista.
3. **Terminado.** Deriva dinámicamente en este encargo **todos los involucrados
   afectados** a partir del cambio mismo (sin listas estáticas por repositorio
   que caduquen): quién opera o configura, el cliente o usuario final, otros
   roles del equipo, quien recibe el correo, enlace, WhatsApp o archivo, y
   variantes de plan o estado (p. ej. Gratis vs Pro, con sesión vs sin sesión).
   Numera criterios `acción → qué se observa` en el destino autorizado, marca
   `pantalla`, `servidor` o `regla` y nombra al involucrado en cada línea.
   Incluye siempre el caso que no debe ocurrir, el efecto real del otro lado
   (BD, correo, enlace, metadatos o mensaje) y **casos para romper el flujo y
   la UI** (entradas vacías o extremas, recarga en medio del paso, atrás/adelante,
   doble envío, plan/rol equivocado o estado vencido). Distingue mejoras aún
   por aceptar. Estas líneas son el contrato ejecutable para la revisión
   funcional real de `verificar`.
4. **Comprobación.** Método real en el producto vivo (por involucrado y casos
   para romper flujo/UI), entorno, efectos y límites sin repetir los criterios.
   No afirmes resultados aún no observados.

La propuesta es la respuesta final. Termina con «Espero tu revisión» sin
añadir un plan de implementación o un segundo resumen. La invocación
explícita pausa las acciones del nuevo encargo aunque también haya pedido
implementarlo. En un cambio de producto abierto sin invocación espera
igualmente su sí. Mientras tanto solo lee, sin ediciones, efectos,
delegación de ejecución ni trabajo en segundo plano. Una corrección durante
la revisión actualiza la propuesta y conserva la pausa.

## Después del GO

Con su sí, usa lo aprobado sin pedirlo otra vez. Para trabajo no trivial
carga `coding-orchestration` sin exigir otro comando. Si pide Grill Me,
lleva solo decisiones pendientes a `grill-with-docs`. Enviar el formulario
no autoriza ejecutar. Respeta siempre las autorizaciones específicas.

Contrasta cada resultado contra la lista acordada antes de detenerte.
Mientras quede una acción autorizada, trabaja. Si cambió el pedido, conserva
las decisiones e historial y señala qué cambió en el mismo hilo. No rebajes
ni elimines criterios por tu cuenta. Si hay un bloqueo concreto, explica qué
falta y qué afecta. Al final informa por criterio de lo que pasó, falló o
no se alcanzó con su evidencia.

## Grabación opcional en T3

Frases explícitas como «hazme un audio», «dame un audio» o «agrega una
grabación» piden el texto completo más una copia privada del audio en Google
Drive. «Al terminar, dame un audio / agrega una grabación» aplica solo al
cierre de ese encargo. Una pregunta sobre el lector, una cita de ejemplo, el
nombre de la guía o un pedido previo no activan el envío. Ante duda deja el
texto. La petición de voz autoriza preparar esa explicación durante la pausa.
El trabajo propuesto sigue esperando el GO.

1. Conserva la respuesta escrita completa. Prepara su versión hablada con los
   mismos hechos, límites y decisión. Excluye secretos, datos de terceros,
   direcciones privadas, instrucciones de herramientas e historiales. Revisa
   el texto antes de enviarlo. No leas enlaces en voz alta.
2. Usa la carpeta verificada de esta guía del paquete de confianza. En una
   carpeta propia `~/Movies/Entrega-ID` con modo 700 escribe un `Resumen.txt`
   de modo 600. Solo letras ASCII, números, guiones o guiones bajos en nombres.
   Usa de 1 a 16 párrafos de hasta 1.200 caracteres con línea vacía entre ellos.
3. Antes de sintetizar, comprueba que la cuenta y el modelo tengan inclusión o
   crédito/prepago activo (sin cobertura confirmada, conserva el texto y pide
   autorización antes de gastar). Usa por defecto la clave directa
   `GEMINI_API_KEY` (cargada desde el Llavero de macOS vía `~/.zshenv`):
   `python3 -I scripts/grabar.py ~/Movies/Entrega-ID/Resumen.txt --grabar --proveedor google`.
   Solo si se eligió OpenRouter con saldo verificado, usa `--proveedor openrouter`
   y `OPENROUTER_API_KEY`. La voz predeterminada es Sulafat. No reveles claves
   ni cambies de proveedor automáticamente. Comprueba el audio, inicio, cierre
   y correspondencia con el guion.
4. En Code Mode de T3 con el conector Google Drive carga la función
   `entregarVoz` de `scripts/entregar-en-T3.mjs` de esta misma copia verificada.
   Pasa `tools` y `{archivo,huella,grabacionPedida:true}` con ruta absoluta
   al MP3 y su `mp3_sha256` del recibo. El script usa Mi unidad, conserva el
   identificador y exige que coincidan nombre, tipo, acceso privado y bytes.
   Incluye el enlace comprobado junto al texto antes del cierre requerido.
5. Si hay un corte, conserva `.en-proceso` o `.drive-pendiente`. Revisa el
   último efecto. Si ya existe el MP3 en Drive, comprueba su ID mediante
   `idExistente`. Nunca vuelvas a sintetizar o subir a ciegas. Si falta
   conector, saldo o comprobación, conserva el texto y el archivo local
   disponible. Indica el límite sin afirmar que se entregó en Drive.
