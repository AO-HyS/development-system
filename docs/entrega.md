# Del pedido al resultado observado

El dueño dicta una necesidad o comparte un ticket de Linear. El responsable de
integrar el cambio identifica a quién beneficia, qué decisión hay que tomar y
qué comportamiento sería suficiente para decidir si vale la pena continuar.
Escribe los casos antes de tocar el código. Si el dueño ya los definió,
consérvalos. La skill `in-your-own-words` determina cuándo esperar.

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

Cambiar el contrato exige volver a comprobarlo. Retirar una obligación pendiente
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

## Dos desafíos para el responsable de producto

**Día 10.** Con una idea inédita y un operador, presentar un recorrido utilizable
en móvil y escritorio, con datos sintéticos, desde una petición sin solución
prediseñada. Definir beneficiario, alternativa actual, hipótesis, señal de valor,
presupuesto de cuota incluida y límites antes de empezar. Un verificador ajeno
al cambio intenta completar el recorrido sin instrucciones. Si no lo logra,
registrar dónde se detuvo. Límite de diez días naturales desde ese pedido.

**Día 20.** Sobre el mismo producto, aceptar una regla imprevista, demostrar
dos acciones concurrentes, una interrupción y recuperación, y volver atrás sin
perder datos válidos. Repetir el recorrido original y el nuevo. Mostrar evidencia
antes y después, tiempo, costes y decisiones de ingeniería. Si no se observó
adopción real, dejarla pendiente. Tope acumulado de veinte días y cero gasto
adicional sin autorización. Parar la operación afectada ante riesgo a datos o
cuota agotada. No contactar usuarios ni publicar para completar la demostración.
