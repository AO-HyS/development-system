// Para Code Mode de Codex en T3 con el conector Google Drive.
// La llamada se hace solo para un MP3 aprobado. Si falta el conector, conserva el archivo.
// archivo = ruta absoluta dentro de ~/Movies/<carpeta privada>/<nombre>.mp3
// huella = mp3_sha256 de grabar.py. idExistente permite comprobar una subida ya hecha.
async function entregarVoz(tools, {archivo, huella, grabacionPedida=false, idExistente=""}) {
  if (grabacionPedida !== true) return {estado:"solo texto"};
  if (typeof archivo !== "string" || typeof huella !== "string" || typeof idExistente !== "string"
      || !/^\/Users\/[A-Za-z0-9_-]+\/Movies\/[A-Za-z0-9_-]{1,100}\/[A-Za-z0-9_-]{1,100}\.mp3$/.test(archivo)
      || !/^[a-f0-9]{64}$/.test(huella) || (idExistente&&!/^[a-zA-Z0-9_-]{10,180}$/.test(idExistente)))
    throw Error("Ruta, huella o ID inválidos.");
  const local=async (op,id="")=>{
    if (!/^[a-zA-Z0-9_-]{0,180}$/.test(id)) throw Error("Identificador inválido.");
    const r=await tools.exec_command({cmd:"python3 -I - '"+archivo+"' '"+huella+"' '"+op+"' '"+id+"' <<'PY'\n"+[
      "import hashlib,stat,sys,os,json,re",
      "from pathlib import Path",
      "os.umask(0o077)",
      "_,f,h,op,i=sys.argv",
      "p=Path(f)",
      "if p.resolve()!=p or p.parent.parent!=Path.home()/'Movies': sys.exit(2)",
      "s=p.parent.stat()",
      "if s.st_uid!=os.getuid() or s.st_mode&0o077: sys.exit(2)",
      "def read(path,limit):",
      "    with os.fdopen(os.open(path,os.O_NOFOLLOW|os.O_RDONLY|os.O_NONBLOCK),'rb') as src:",
      "        s=os.fstat(src.fileno())",
      "        if not stat.S_ISREG(s.st_mode) or s.st_nlink!=1 or s.st_uid!=os.getuid() or s.st_mode&0o077 or not 0<s.st_size<=limit: sys.exit(2)",
      "        data=src.read(limit+1)",
      "        if len(data)!=s.st_size or os.fstat(src.fileno()).st_ctime_ns!=s.st_ctime_ns: sys.exit(2)",
      "        return data",
      "if hashlib.sha256(read(p,80_000_000)).hexdigest()!=h: sys.exit(2)",
      "receipt=json.loads(read(p.with_suffix('.recibo.json'),65536))",
      "if receipt['mp3_sha256']!=h or receipt['origen']['texto_sha256']!=hashlib.sha256(read(p.with_suffix('.txt'),24000)).hexdigest(): sys.exit(2)",
      "if os.path.lexists(p.with_suffix('.en-proceso')): sys.exit(2)",
      "lock=p.with_suffix('.drive-pendiente')",
      "done=p.with_suffix('.drive-id')",
      "def write(path,value):",
      "    with path.open('x') as out:",
      "        out.write(value); out.flush(); os.fsync(out.fileno())",
      "if os.path.lexists(done):",
      "    old=read(done,300).decode().split()",
      "    if len(old)!=2 or old[0]!=h or not re.fullmatch('[a-zA-Z0-9_-]{10,180}',old[1]) or (i and i!=old[1]): sys.exit(2)",
      "    print(old[1])",
      "elif op=='comprobar':",
      "    if i: print(i)",
      "    elif os.path.lexists(lock): sys.exit(3)",
      "    else: write(lock,h); print('NUEVO')",
      "else:",
      "    if os.path.lexists(lock) and read(lock,100).decode()!=h: sys.exit(3)",
      "    write(done,h+' '+i)",
      "    if os.path.lexists(lock): lock.unlink()",
      "    print(i)"
    ].join("\n")+"\nPY"});
    if(r.exit_code!==0) throw Error("Comprueba la copia local y el envío anterior. No repitas la subida.");
    return r.output.trim();
  };
  if (typeof tools.mcp__codex_apps__google_drive_get_file_metadata !== "function" ||
      typeof tools.mcp__codex_apps__google_drive_upload_file !== "function")
    throw Error("Conector de Drive ausente. Conserva el MP3 local.");
  let id=await local("comprobar",idExistente);
  if (id==="NUEVO"){
    const enviado=await tools.mcp__codex_apps__google_drive_upload_file({
      file_uri:archivo, file_name:archivo.split("/").pop(), mime_type:"audio/mpeg"
    });
    id=enviado.structuredContent?.id;
  }
  if(typeof id!=="string" || !/^[a-zA-Z0-9_-]{10,180}$/.test(id))
    throw Error("Falta el ID. Reconciliar en Mi unidad antes de volver a enviar.");
  const data=await tools.mcp__codex_apps__google_drive_get_file_metadata({
    fileId:id, fields:"id,name,mimeType,webViewLink,shared,size,sha256Checksum,trashed"
  });
  const m=data.structuredContent;
  if (!m || m.id!==id || m.shared!==false || m.trashed===true || m.sha256_checksum!==huella || m.mime_type!=="audio/mpeg"
      || m.title!==archivo.split("/").pop() || !m.url?.startsWith("https://drive.google.com/"))
    throw Error("Comprobar acceso privado, audio y huella en Drive. ID "+id+". No volver a subir.");
  await local("registrar",id);
  return {estado:"copia privada comprobada",url:m.url,sha256:m.sha256_checksum};
}
export { entregarVoz };
