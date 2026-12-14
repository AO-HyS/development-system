# Del pedido al resultado observado

El dueño dicta una necesidad o comparte un ticket de Linear. El responsable de
integrar el cambio identifica a quién beneficia, qué decisión hay que tomar y
qué comportamiento sería suficiente para decidir si vale la pena continuar.
Escribe los casos antes de tocar el código. Si el dueño ya los definió,
consérvalos. La skill `in-your-own-words` determina cuándo esperar.

## Qué guía se está usando

En el repositorio de Development System, el agente usa la versión de ese
checkout para las guías del proyecto y los diagnósticos de lectura. Desde
la raíz de confianza, `./bin/development-system contexto --guia coding-orchestration`
localiza una sola guía por nombre de catálogo. Comprueba la huella del
catálogo y la de toda la carpeta antes de dar la referencia relativa al
paquete. Compara por separado el archivo SKILL.md de cada copia legible.
Un enlace no leído sigue sin confirmar. Si hay dudas sobre la procedencia
del checkout, no ejecutes su código. Usa la instalación de confianza.

En Pi con T3 usa la herramienta de lectura con la ruta absoluta de la guía.
Un `contexto --hilo` posterior distingue la petición al archivo del paquete
que ejecuta el diagnóstico de una ruta relativa de raíz incierta. Un cambio
de paquete o checkout puede impedir la atribución retrospectiva. El recibo
no identifica el contenido devuelto, ni prueba que se aplicara. No se
interpretan comandos de shell o llamadas internas de Code Mode. No se
recogen conversaciones. En los demás proyectos rigen sus propias reglas
y la instalación activa. Los permisos y las protecciones siguen intactos.

Una lectura P0/P1 contrasta una versión fija con un lector independiente.
`./bin/development-system ruta --tarea revision --autor astra` filtra el
catálogo por familia y esfuerzo. Admite `codex`, `astra`, `neon` o `claude`.
Sin autor muestra el inventario. Con `--interrumpido` primero se concilia el
último efecto, sin elegir lector. El comando nunca inicia una sesión ni
concede permiso para usar otro proveedor.

Si escribió Neon o Claude, revisa Astra 6.3 en Codex con esfuerzo xhigh.
Si escribió Codex o Astra, revisa Neon High. Una pasada independiente busca
daño P0 o P1 demostrable. La relectura se limita al arreglo y sus posibles
regresiones. Conserva la huella y el modelo observado en el turno.

Para el apartado visual usa `ruta --tarea visual --autor neon`. Opus 5.5
High mira las imágenes originales y el objetivo acordado. Si el autor fue
Opus o Claude, lo hace Neon High. Una preferencia de estilo se comunica por
separado de un impedimento para completar el flujo. Verifica el resultado
con los papeles reales del producto. Por ejemplo, contrasta la reserva del
cliente con la cita que ve el profesional. Graba el recorrido en un entorno
con datos ficticios y conserva las pausas necesarias para leer el resultado.

## Después del GO

Una petición inequívoca y pequeña se ejecuta directamente. Para una decisión
de producto, conserva el dictado, las cuatro partes breves y el GO. Grill Me
es opcional: no preguntes de nuevo lo resuelto. El cuestionario móvil conserva
el borrador en ese navegador. Solo Enviar lo comparte; antes de cambiar de
enlace hay que exportarlo. Tras un corte consulta el recibo, nunca repitas
a ciegas. Una entrega de respuestas no constituye autorización.

El agente elegido conserva la dirección. `development-system ruta --tarea
logica` propone trabajo directo. Para aislar un bloque indica `--separable`;
añade `--paralelo` solo con responsables, archivos y dependencias disjuntos.
Compara `--directo <s> --delegado <s> --fuente <referencia>` para el mismo
resultado comprobado. Son segundos de pared, no suma de tiempos simultáneos.
Incluye preparación, espera, correcciones, integración y verificación; compara
también omisiones e intervenciones. Sin una ventaja medida conserva el trabajo
directo. La independencia necesaria no se compra con rapidez.

`--tarea navegar` distingue al operador del navegador de `--tarea visual`.
Comprueba foco y selección con el árbol, no con una captura; para recortes,
jerarquía y movimiento usa píxeles. En elementos fijos contrasta el clic de
referencia con uno en el punto visible antes de atribuir un salto al producto.
`--interrumpido` detiene la propuesta hasta reconciliar último efecto y
responsable. No cambia cuentas ni proveedores, no acredita saldo ni despacha.

El dueño informó el 12 de diciembre de 2026 dos vencimientos de Devin: 18
y 30 del mismo mes, sin vincularlos a cuentas. No hay rotación permanente.
Coteja inclusión, cuenta y capacidad al decidir. El primer día ya no presupongas
ninguna cuenta; después del segundo exige renovación. No deduzcas cuotas
independientes de dos conectores ni coste cero de una mensualidad.

El [piloto de Google AI Ultra](https://blog.google/innovation-and-ai/technology/developers-tools/google-ai-ultra-eligible-coding-agents/)
anuncia una cuota mensual de Gemini 4 para agentes compatibles como Pi y
OpenCode, separada de Antigravity. Dos clientes no acreditan dos saldos.
Comprueba la cuenta elegida. Desde el 9 de enero de 2027 UTC revalida también
la vigencia del programa. No pases automáticamente al consumo por API.

En el menú móvil de NutriPlan, tres recorridos por ruta en T3 Preview
detectaron los mismos dos fallos. La mediana fue 45.66 s con Terra y
104.33 s con Go GLM-5.3-Flash. Usa esa referencia solo para un alcance
equivalente. Conserva los intentos interrumpidos y las diferencias de
entorno. Una ruta rápida para navegar no acredita criterio visual.

## Retomar sin pedir otra explicación

Al recibir un relevo, consulta `development-system retomar --id <tarjeta>`.
Recupera la cola por superficie, la última indicación, las decisiones explícitas
y los cambios al contrato. La persona que integra deja el dato una sola vez
en la tarjeta abierta, no en un segundo informe. Ejemplo para una cita:

```sh
development-system tarjeta bitacora --id turno-libre --clase decision \
  --fuente 'Dueño, propuesta aprobada' --texto 'Mantener la confirmación del cliente.'
development-system tarjeta bitacora --id turno-libre --clase siguiente --n R2 \
  --fuente 'Relevo de servidor' --texto 'Consultar la cita antes de reintentar.'
development-system retomar --id turno-libre --repo . --json
```

Usa `avance` para el último efecto observado y `siguiente` para la siguiente
acción. Las entradas se agregan, no reemplazan decisiones ni cambian la
aceptación. Una corrección del contrato se registra con `tarjeta terminado`.
Sin registro se muestra la ausencia, nunca se infiere del texto de T3. La
última propuesta puede haber caducado: contrástala con la cola antes de actuar.

En `tarjeta renglon`, `--revision <SHA completo> --entorno <etiqueta>` son
opcionales y van juntos. Son declaraciones del verificador. Un recibo local
que ya no se encuentra vuelve a la cola de seguimiento sin reescribir el
resultado original. Un enlace no se descarga. Ninguna de las dos referencias
acredita por sí sola la revisión actual. Para examinar el recibo original
usa `tarjeta ver --id …` en privado. Para integrar sigue mandando `listo`.

Los conteos de `retomar` son los veredictos del contrato actual; los intentos
históricos no suman como pases. La cola incluye enlaces sin consultar y
archivos desaparecidos. Con `--revision <SHA> --entorno <etiqueta>` también
incluye evidencia sin datos o con declaraciones distintas. Una coincidencia
no valida el contenido. `tarjeta balance` y el cierre no cuentan como pase
comprobable un enlace sin consultar ni un archivo ausente.

`retomar` admite los argumentos de contexto e inventarios descritos abajo.
La carpeta consultada y la tarjeta se muestran por separado. El comando no
ejecuta scripts del repo, no publica estados y no funciona como gate.
`--html` escribe una instantánea sin JavaScript por salida estándar.
El texto libre, identificadores de pantallas y fuentes pueden ser privados:
no incluyas rutas, enlaces firmados ni datos de personas en ellos. Guarda la
salida en un archivo nuevo, dentro de una carpeta privada fuera del repo:

```sh
(umask 077; set -C; development-system retomar --id turno-libre --html > "$DIRECTORIO_PRIVADO/turno-libre.html")
```

### Consulta rápida en T3 para Mac

Con la instalación compartida 4.15.0 o 4.16.x, ejecuta
`node scripts/estado-t3.mjs --id turno-libre --hilo <id>`.
Los parches 4.16.x mantienen el contrato 4.16.0. El acceso comprueba la
ruta y el lanzador de la versión exacta del paquete instalado.
Usa `--ejecucion 3` para elegir otro turno. Por defecto lee el último.
La tarjeta y el hilo se eligen por separado. Los pendientes son de la tarjeta
actual. La lista de agentes solo cubre las delegaciones directas de ese turno.
Cada modelo indica si consta en el turno, el consumo, el reporte, la ficha
nativa o solo la solicitud. Si un agente recibió más de un turno, se omite
la atribución. Un encargo terminado no acredita calidad ni costo.

En NutriPlan, Barber y Planeta Aula distingue si Codex y Claude mencionan
el control de edición y si el archivo local coincide con `origin/develop`.
Usa `--productos <carpeta>` si están fuera de `~/Documents/AO`.
No actualiza referencias ni ejecuta los controles. `--home <carpeta>`
cambia el origen de los datos, nunca el ejecutable. Si falta la instalación
prevista o no hay datos del turno, muestra lo disponible y sale con código 2.

## Qué hay que guardar

Abre una sola tarjeta por pedido, incluso si termina mal o requiere varios PR.
Usa el instante del primer pedido si existe un registro fiable. Una fecha
inventada sería peor que omitir el argumento. Las fechas van en UTC con Z.
Elige una clase de trabajo estable en el equipo. Si hay un ticket, añade
`--ticket`. Evita datos de clientes, expedientes, credenciales y enlaces firmados.

```sh
development-system tarjeta abrir --id turno-libre --repo equipo/agenda \
  --pedido "Recuperar una cita cancelada sin doble reserva" \
  --pedido-en 2026-12-10T19:32:00Z --tipo producto \
  --meta 'velocidad=primera evidencia completa en 1 día' \
  --meta 'fiabilidad=1 reserva válida y 0 duplicados' \
  --renglon 'R1 pantalla: dos personas aceptan -> solo una recibe confirmación' \
  --renglon 'R2 servidor: releer después del segundo intento -> una sola cita'
```

El ejemplo ilustra la sintaxis. Sustituye los datos por los del encargo.
Registra el consentimiento real con `tarjeta si` o explica la vía sin espera.
La tarjeta no expide permisos. Para los cambios críticos, sigue los controles de
`listo`, `registro` y `smoke` del repositorio. Una solicitud de publicación en
producción sigue requiriendo la autorización correspondiente.

- **Cambio pequeño.** El responsable resuelve directamente el problema. Reutiliza
  primitivas y herramientas locales. Separa revisión y autoría cuando corresponda.
- **Trabajo complejo.** Divide solo obligaciones independientes. Pasa a cada
  colaborador la fuente necesaria, el alcance, las prohibiciones y el resultado.
  El responsable resuelve contradicciones, integra y responde por el conjunto.
- **Antes de escalar.** Identifica qué limita la entrega. Si el problema es un
  permiso, una cuota o un dato ausente, un modelo más potente no lo resuelve.
  Si el cuello de botella es juicio, compara el resultado con un caso nuevo.
- **Demostración.** Conserva estado inicial, acción y observación. En operaciones
  sensibles comprueba también el rechazo, la ausencia de escritura o envío y
  un ejemplo vecino permitido. Ante un timeout consulta el estado antes de
  reintentar. Si falta prueba, registra NO ALCANZADO y el motivo.

Usa un archivo regular fuera de carpetas de secretos, sin enlaces simbólicos
en la ruta, o un enlace HTTP(S) sin credenciales. El comando valida la referencia
sin leer el contenido ni visitar el enlace. Quien comprueba la entrega debe
abrir el recibo y confirmar su alcance. En macOS se normalizan únicamente los
alias del sistema `/tmp` y `/var` a sus rutas en `/private`. Para conservar
evidencia usa un directorio privado estable fuera del área temporal.

```sh
development-system tarjeta renglon --id turno-libre --n R1 --veredicto pasa --recibo "$CAPTURA"
development-system tarjeta renglon --id turno-libre --n R2 --veredicto pasa --recibo "$LECTURA"
development-system tarjeta observar --id turno-libre --dimension fiabilidad \
  --dato 'dos intentos, una reserva, cero duplicados en entorno local' \
  --veredicto pasa --recibo "$LECTURA"
development-system tarjeta cerrar --id turno-libre --pr 'equipo/agenda#42' --correcciones 1
development-system tarjeta balance --id turno-libre
development-system tarjeta balance --repo equipo/agenda --desde 2026-12-01T00:00:00Z --hasta 2027-01-01T00:00:00Z --json
```

Las variables representan rutas reales a las pruebas de pantalla y servidor.
`tarjeta ver --id … --json` conserva el detalle privado. El balance individual
muestra metas y datos. El de grupo omite el texto del pedido, los enlaces y el
contenido de las notas. Las fechas filtran la apertura, incluyendo el inicio y
excluyendo el límite final. El estado de las tarjetas se lee al consultar.

## Cuándo se merece un 10

Antes de comparar, fija una población, ventana de observación, presupuesto y
objetivos por dimensión. Define el límite con la mejor versión anterior y una
alternativa simple sobre trabajo de dificultad similar. Para una capacidad
nueva utiliza un resultado de usuario concreto. El responsable independiente
comprueba el recibo y los casos adversos. No se asignan notas por defecto.

- **velocidad** · Cumplir la mediana y el percentil 90 acordados desde el pedido
  hasta disponer de todas las pruebas vigentes. Mostrar abandonos y tiempos sin
  terminar. Si desconocemos el inicio, informar solo desde apertura.
- **fiabilidad** · Completar lo prometido, con cero fallos graves en la ventana
  definida. Mostrar regresiones, reintentos, operaciones duplicadas y correcciones.
- **coste** · Cumplir el máximo por entrega válida sumando intentos fallidos,
  agentes, cuotas prorrateadas, infraestructura y tiempo humano según la base
  acordada. Separar consumo incluido y cargo incremental. Si falta un componente,
  informar el subtotal y la ausencia con `no-alcanzado`.
- **autonomia** · Mantener las intervenciones evitables bajo el tope acordado.
  Separar decisiones de producto y autorizaciones que sí corresponden al dueño.
- **ingenieria** · Resolver un cambio imprevisto dentro del límite acordado,
  conservando contratos, tipos, límites de módulos y reversibilidad.
- **diseno** · Una revisión ciega compara contra la mejor versión. Usar los
  mismos dispositivos, pantallas, estados y jueces aptos. Ninguna pantalla
  crítica puede retroceder. Ausencia de un voto deja la ronda incompleta.
- **producto** · Un usuario objetivo completa la tarea sin instrucción añadida
  y mejora la medida de valor elegida. Una demo no demuestra ingresos.
- **seguridad** · El caso permitido funciona y el prohibido no expone datos
  ni causa efectos. Exigir evidencia del servidor y revisión independiente.
- **operacion** · Demostrar detección y recuperación en el tiempo acordado,
  preservando trabajo válido, y medir retrabajo después de entregar.
- **aprendizaje** · La corrección evita repetir la causa en un encargo nuevo,
  sin pistas. Guardar también el ejemplo legítimo que debe seguir funcionando.

No hay promedio. No conceder un 10 con evidencia parcial, objetivos ajustados
después, controles críticos pendientes o comparaciones incompatibles. Un pase
de dimensión describe una observación declarada por el responsable. No equivale
a certificación, permiso ni nota máxima. Las dimensiones sin datos quedan visibles.

## Interpretar el balance y mejorar

Los grupos separan repo, tipo, versión al abrir y origen del reloj. La mediana
y el p90 por rango más próximo usan segundos hasta el primer conjunto de pases
de la secuencia vigente. Se muestran con su cobertura. Una línea de servidor o
pantalla es necesaria. Los fallos y retiros sin pase no aportan muestras exitosas.
Registro, recepción de evidencia, fusión, despliegue y adopción son hitos distintos.

En 4.12 un cambio de texto o superficie del mismo identificador abre un
nuevo tramo sin heredar el pase. Repetir la misma definición no lo altera.
Actualiza también los criterios dependientes cuando cambie su alcance; no
se infieren dependencias. La primera edición conserva el corte global de las
tarjetas antiguas. Un nuevo sí conserva las respuestas previas. No registres
el consentimiento anterior para el nuevo alcance. Retirar una obligación pendiente
deja una marca hasta que se reincorpore y se compruebe. Las tarjetas anteriores
con señales de edición sin historial se identifican como incompletas. No se puede
reescribir un cierre. Se puede anexar una observación posterior, incluso una
regresión. Un recibo de línea posterior deja desactualizadas las dimensiones
anteriores. Usa `tarjeta ver` para investigar el historial y comparar con el cierre.

Al terminar una tanda, escoge la mayor pérdida de tiempo o el error repetido de
más impacto. Conserva el mismo caso de referencia y reserva uno nuevo sin pistas.
Prueba una mejora acotada en un entorno aislado. Cuenta todos los intentos y
las intervenciones. Para adoptar, busca al menos cinco resultados válidos por
opción, alterna el orden y compara la dispersión. Una prueba corta solo orienta.
Si el resultado es incierto o algo crítico empeora, conserva la versión anterior.
Guarda la evidencia mínima y retira solo los recursos creados para la tanda.

## Comprobar si sirvió el arreglo

Guarda un comprobante privado distinto de cada observación. Usa la misma
causa, control y revisión del arreglo durante todo el seguimiento.
Por ejemplo, a partir de la tarjeta abierta de un problema de reservas,
con `REV` igual al identificador completo del cambio y `DIR` una carpeta
de recibos en `~/.development-system/private/`, registra lo visto.

```sh
development-system tarjeta contraste --id turno-libre --causa hora-ocupada --control pedir-otra-hora --revision "$REV" --caso cambio --resultado ajuste --recibo "$DIR/cambio.txt"
development-system tarjeta contraste --id turno-libre --causa hora-ocupada --control pedir-otra-hora --revision "$REV" --caso turno-tomado --resultado bloqueado --recibo "$DIR/rechazo.json"
development-system tarjeta contraste --id turno-libre --causa hora-ocupada --control pedir-otra-hora --revision "$REV" --caso turno-disponible --resultado valido --recibo "$DIR/agenda.png"
development-system aprender --repo equipo/agenda --json
```

Usa `recaida` si el problema se repite, `falsa-alarma` si se frena un
caso legítimo y `sin-verificar` si falta observación. Cuando ocurra otro
caso comparable, anótalo en su nueva tarjeta sin volver a dar de alta
el ajuste. Una evidencia repetida, ausente o cambiada impide dar por
confirmada la mejora. La misma tarjeta nunca cuenta como próximo encargo.

El informe distingue oportunidades de tarjetas. Cuenta tiempo y peticiones
de ayuda una vez por tarjeta si están medidos. Los parecidos del historial
son candidatos para investigar. La revisión semanal existente conserva
los antecedentes, descarta las coincidencias de nombre sin causa común
y busca un caso real antes de acreditar una mejora.

### Cuando el arreglo pertenece a otro producto

En una tarjeta de varios proyectos, indica `--repo owner/repo` en cada
`tarjeta contraste` del otro producto. Usa el mismo destino para toda la
historia de la causa, el control y la revisión. Solo se permiten cruces
entre los proyectos de la lista de Development Steward. Si ya registraste
el grupo sin destino, todavía puedes vincularlo con la tarjeta abierta.

```sh
development-system tarjeta vincular-control --id turno-libre --repo AO-HyS/the-barber-central --causa hora-ocupada --control pedir-otra-hora --revision "$REV"
```

El comando comprueba todos los recibos del grupo antes de guardar el vínculo.
Repetirlo con el mismo destino conserva las fechas y los recuentos. Los tiempos
y las intervenciones del encargo general se quedan en la tarjeta de origen.
`aprender --repo` y el cierre de una tarjeta del producto encuentran el ajuste,
incluso si se registró desde otro proyecto.

El informe semanal solo incluye evidencia cruzada si ambos proyectos están en
su alcance. Si el lote omite `repositories`, se toman los proyectos de las
sesiones admitidas, recomendaciones válidas y recibos aceptados en esa
llamada. Una lista explícita vacía deja fuera los controles. El historial
previo nunca añade proyectos, permisos ni propuestas de cambio.

### Cómo conservar una revisión personal de guías

Tras cotejar una guía ajena al catálogo, conserva el registro de instalación
intacto. El comprobante opcional `~/.development-system/private/revisiones-de-guias.json`
es un archivo propio de modo 600, de hasta 64 KiB. Tiene `schema` igual a 1 y
`revisiones` con hasta 64 entradas únicas. Cada entrada lleva los campos
`name`, `repository`, `path` y `latest` de la comparación de `skills-upstream --json`,
`folderHash` con el árbol Git original del registro, `adaptada` como booleano
y `sha256` de la carpeta personal revisada. Para la huella usa las rutas
relativas ordenadas, cada una seguida de un byte cero, el contenido y otro
byte cero. Incluye todos los archivos de texto, también `SKILL.md`.

El diagnóstico distingue `revisada` de `al-dia`. Si cambia la fuente, el árbol
registrado o el contenido local, el comprobante deja de justificar la revisión.
Con `--lock` explícito se usa únicamente ese registro. El cotejo no instala
archivos ni acredita que un agente haya usado la guía.

## De idea a primer uso

No hay días de espera. Aprovecha el historial antes de encargar otra comparación.
Para una idea nueva, fija a quién le sirve, qué problema concreto resuelve y
qué acción demostraría valor. Registra el pedido y su hora original. La meta
es completar el primer recorrido vendible en menos de siete días. Conserva
por separado el tiempo hasta la primera versión utilizable y hasta el efecto
real en producción, incluidas esperas y correcciones. Si falta el inicio o el
resultado final, falta la medición.

Prueba en un entorno aislado con datos sintéticos. Un verificador independiente
intenta llegar al resultado en móvil y escritorio. Ante una escritura crítica,
comprueba el efecto en el servidor, el segundo actor, la recuperación tras
un corte y la vuelta atrás sin pérdida de datos. Una confirmación simulada
acredita solo ese recorrido. La producción requiere la autorización específica
y comprobar la misma versión en pantalla y servidor. Mantén separados primer
uso, cobro y adopción. No publiques, contactes clientes ni hagas cargos para
completar una demostración. Ante una cuota agotada o un riesgo para los datos,
detén esa operación y continúa con lo independiente.


## Qué recibió el agente

Usa `development-system contexto --repo .` si cambia el entorno o hay dos
copias. Compara el paquete que ejecutaste, la instalación, los archivos
legibles y los scripts declarados. No ejecuta código del proyecto. El catálogo
instalado define los procedimientos compartidos. Las reglas del producto,
su diseño y la CLI fijada por el repositorio conservan su ámbito.

La fuente de AGENTS.md de Pi distingue archivo propio y enlace legible a
Codex. No implica inclusión en el contexto. `respuestasDirectas` por skill
cuenta lecturas con respuesta. No acredita ejecución correcta, influencia ni
utilidad. El valor null significa que no se consultó el hilo. No retires una herramienta por
ausencia de observaciones.

Añade `--hilo <id> --json` para ver la última ejecución en la base local de T3.
Usa el identificador, sin el prefijo del enlace. Se consulta solo ese hilo
en modo lectura. Distingue modelo pedido, modelo de ejecución y modelos por
turno. La ausencia de una señal no equivale a un fallo. La salida expone
ordinales de llamadas conocidas, sin mensajes, entradas ni resultados crudos.
El límite es de 2.000 llamadas y el campo `truncado` indica si faltan más.
Cuando T3 ofrece `T3CODE_THREAD_ID`, el agente lo puede usar con
`--hilo "$T3CODE_THREAD_ID"` sin intervención del dueño. El origen que
muestra `fuentes` es la ruta solicitada en esa llamada, comparada con el
HOME y el repo indicados, o Executor. Una lectura por «otra ruta» queda
sin atribuir. No se deduce qué versión devolvió a partir de la ruta.

En `contexto` y `retomar`, añade `--ejecucion 1` junto con `--hilo` para
fijar el primer turno de ese hilo cuando ya hubo otro. Sin número se toma el
último. Esto selecciona la observación de T3, sin cambiar el historial ni el
estado actual de la tarjeta. Sin `--hilo` no se abre ninguna sesión.

La duración va de solicitud a cierre, incluida la cola. El consumo corresponde
solo al agente principal. Se exige un intento y un turno terminados. En T3 se
lee el recibo completo de un solo modelo. Su identificador de consumo se
conserva separado del solicitado y del reportado por el motor. Si Pi carece de
ese dato, se cotejan las referencias nativas fuertes de sesión y turno. La
lectura del archivo local de Pi v3 (máximo 32 MiB, sin enlaces) solo proyecta
cifras desde la entrada identificada hasta la respuesta final de la misma
cadena. No se muestran ni guardan mensajes, rutas de sesiones o argumentos.
Si los registros faltan, discrepan o son ambiguos, el consumo queda desconocido.

Una ejecución larga de Pi puede incluir otros avisos como entradas de usuario
o una compactación. Si la cadena completa está enlazada, `tramos` separa las
llamadas observadas de cada parte, hasta 64. `consumo` queda en null. No se
atribuye el coste de compactar ni se presupone una intervención del dueño.
No sumes estos segmentos como el precio o consumo completo del encargo.
Un resumen de rama, un mensaje inyectado por una extensión, un cambio de
modelo, un tipo de registro desconocido o una entrada después del cierre
dentro de la misma ventana impiden atribuir el consumo de Pi.

La entrada incluye la caché. La salida ya incluye el razonamiento que el
proveedor haya contado. Un precio de catálogo de Pi en USD es una estimación.
Solo se muestra un importe comunicado por el proveedor si consta en todas las
llamadas. Un cero sin precio atribuible se deja desconocido. Ninguna de estas
cifras demuestra el cargo en la factura, la capacidad disponible o el coste
de toda la entrega. No sumes duraciones de trabajos solapados.

- **Anunciado** significa que se encontró una declaración.
- **Llamada con respuesta** requiere un evento de herramienta completado
  con respuesta. Para decir **cargado** comprueba además el contenido
  devuelto en el recibo original. Una respuesta puede ser un error.
- **No registrado por el host** incluye llamadas internas de Code Mode,
  reglas de inicio y hooks que T3 no expone por separado. Nunca los infieras
  de una instalación correcta.

Para comparar Executor, usa `--executor huellas.json`. El archivo privado
contiene `consultadoEn` en UTC y `skills`, una lista de `name`, `sha256` y
`revision` opcional. Para cada lectura de `ao-skills` calcula SHA-256 sobre
`content.replaceAll("\r\n", "\n").trim()` en UTF-8. No envíes el texto del
proyecto. Una entrada ausente queda sin comparar. Las huellas cubren
`SKILL.md`. Los scripts y referencias se validan con el catálogo. Si falta
Impeccable en los hooks, usa la CLI y registra su versión por separado.

En Pi, `piGuarda.sha256` identifica los bytes del archivo local
`.pi/agent/extensions/ds-guardrails.ts` bajo el HOME elegido, hasta 256 KiB.
Una huella nula deja su presencia sin confirmar. Ni el archivo ni un evento
previo a la herramienta prueban el lint posterior. A falta de ese recibo
ejecuta el lint del proyecto sobre los archivos que cambiaste.

## Qué falta en el recorrido

`development-system cobertura --base original.json --actual actual.json`
compara dos inventarios privados de `ui-flow-map`. Admite el inventario
anterior con `group`, `routeCoverage` y capturas en `shots/`. Usa `--json`
para obtener capítulos, estados y transiciones. Añade `--archivo ruta` por
cada componente compartido. Marca referencias directas en cualquiera de los
dos mapas y transiciones adyacentes. Revisa también los consumidores que
no tengan referencia en el inventario.

Para retomar una versión concreta añade los dos argumentos juntos.

```sh
development-system cobertura --base original.json --actual actual.json \
  --revision "$SHA_PRODUCTO" --entorno local-t3 --archivo src/menu.tsx
```

Cada estado observado y cada transición observada lleva su propia
`revision` (SHA completo de Git en minúsculas) y `entorno` (1–60 letras
ASCII, dígitos, puntos, guiones o guiones bajos). Cada estado con captura
lleva además `imageSha256` con los 64 dígitos hexadecimales en minúsculas del
archivo final ya anonimizado. Anota la compilación que realmente sirvió
la pantalla. Nunca actualices una captura anterior con los datos del nuevo
despliegue. El mapa base preserva el inventario histórico. El mapa actual
sin estos campos sigue visible y pendiente. Se leen hasta 10 MiB por
captura, con un máximo de 256 MiB de lecturas completas por comparación.

El mismo par en `retomar` se aplica al contrato y al mapa. Si corresponden a
productos o revisiones distintos, consulta cada mapa con `cobertura` por
separado. El campo `ok` de `retomar` indica que se pudo leer la información.
Revisa `cobertura.inventarioCompleto`, `faltantes` y `transiciones`. Sin el
par solo ves el inventario histórico. Incluso con huellas idénticas hay que
mirar los píxeles y el foco cuando termina el movimiento. Conserva un
intento en blanco y comprueba la causa sin repetir ninguna escritura.

Conserva el primer mapa. Mantén IDs estables y distingue ruta, estado, rol,
datos y tamaño de pantalla. Nuevos pasos nunca compensan pérdidas. Las
capturas deben quedar dentro de la carpeta de su mapa. Se comprueba ruta,
tamaño y firma del archivo. Un encabezado válido no prueba contenido,
vigencia ni éxito. Una transición requiere `verified: true` y ambos extremos
con captura. Los faltantes quedan abiertos hasta resolverlos en el producto
o acordar un cambio de alcance.

La salida 2 indica huecos, la 1 indica una entrada inválida y la 0 solo
significa que este inventario no muestra huecos. No se publica ningún estado,
no se abre un navegador y no se marca ningún renglón como aprobado.
