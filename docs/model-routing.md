# Modelos y evidencia de uso

El perfil de esta versión figura en [el contrato](../artifacts/4.16.0/model-routing.md).
La sesión conserva al responsable elegido. Las rutas sugeridas están en
[el roster](../config/agent-roster.json). Para cada trabajo, distingue la
selección del usuario, la capacidad anunciada, la configuración solicitada y
lo que efectivamente reportó el proveedor.

- Una sesión que selecciona explícitamente `gpt-6.3-astra` puede dirigir y
  escribir cambios. Su promoción a valor predeterminado sigue provisional.
  El piloto de respuestas breves no mide la entrega de una aplicación.
- La coordinación sugerida por la versión conserva Neon Medium, con High
  para riesgo crítico o arquitectura. La revisión técnica independiente
  corresponde a Astra 6.3 xhigh en Codex si escribe Claude o Neon y a Neon High si
  escribe Codex, incluido Astra en Pi. Se elige por autor, independientemente
  de la aplicación en la que trabajó. Con una ruta de Pi autorizada, Neon
  puede aparecer como `google-ai-ultra/gemini-4-neon`. Antes de llamarlo,
  comprueba el esfuerzo, la capacidad y las condiciones de esa cuenta.
- Opus 5.5 High revisa la interfaz ya renderizada. Si el autor es Claude,
  la revisa Neon High. El lector debe ver los píxeles en contexto nuevo. La verificación funcional
  requiere usar el producto. Respeta la ruta de navegador del repositorio.
- No sustituir en silencio modelos o cuentas. La cuota depende del proveedor
  y de la cuenta. Un catálogo accesible no confirma el saldo disponible.

`development-system roster-audit --days 21 --json` permite localizar ejecuciones
sin identificación. Lee intentos y turnos de T3, agrupa por ejecución y conserva
los modelos solicitados aparte. El esfuerzo es el solicitado. El rol se infiere
por el título y la relación con el hilo principal. Un aviso coteja el perfil
actual con el periodo consultado, sin juzgar retrospectivamente la autorización
que rigió cada día. Ningún recuento mide por sí mismo la calidad del producto.

Para comparar por resultado usa [la guía de entrega](entrega.md). Los controles
de fusión se describen en [listo](listo.md).

En la revisión de un PR indica la familia con `review brief --pr <ref> --autor
codex|astra|neon|claude`. Para guardar la ronda, `review record` exige el
mismo autor, `--observed-model` y `--observed-effort`. Contrasta el resultado
del proveedor con el encargo antes de registrar. La herramienta valida la
coherencia de lo declarado. Una reserva o un modelo solicitado por sí solos
dejan la lectura pendiente. La política de Claude conserva el guardián
opcional sin conectar automáticamente sus hooks.
