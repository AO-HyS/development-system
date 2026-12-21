# Grabación opcional de audio en T3 (Google Drive)

Aplica **únicamente** cuando el dueño pide expresamente un audio («hazme un audio», «dame un audio», «agrega una grabación»). «Al terminar, dame un audio» aplica solo al cierre de ese encargo. Una pregunta sobre el lector, cita de ejemplo o pedido previo no la activan.

1. Conserva la respuesta escrita completa. Prepara su versión hablada con los mismos hechos, límites y decisión, excluyendo secretos, datos de terceros, direcciones privadas, instrucciones de herramientas e historiales. No leas enlaces en voz alta.
2. En `~/Movies/Entrega-ID` (modo 700) escribe `Resumen.txt` (modo 600), nombres solo ASCII/números/guiones, de 1 a 16 párrafos de hasta 1.200 caracteres separados por línea vacía.
3. Antes de sintetizar, confirma inclusión o crédito/prepago activo (sin cobertura confirmada, conserva el texto y pide autorización antes de gastar). Usa por defecto `GEMINI_API_KEY` (Llavero macOS vía `~/.zshenv`):
   `python3 -I scripts/grabar.py ~/Movies/Entrega-ID/Resumen.txt --grabar --proveedor google`
   (o `--proveedor openrouter` solo si se eligió OpenRouter con saldo verificado; voz predeterminada `Sulafat`). Comprueba el audio, inicio, cierre y correspondencia con el guion.
4. En Code Mode de T3 con el conector Google Drive llama `entregarVoz` de `scripts/entregar-en-T3.mjs` con `{archivo, huella, grabacionPedida: true}` (ruta absoluta y `mp3_sha256` del recibo). Verifica nombre, tipo, acceso privado y bytes en Mi unidad e incluye el enlace verificado antes del cierre.
5. Si hay un corte, conserva `.en-proceso` o `.drive-pendiente` y comprueba `idExistente` antes de reintentar; nunca sintetices ni subas a ciegas. Si falta conector, saldo o comprobación, conserva el texto y el archivo local e informa el límite.
