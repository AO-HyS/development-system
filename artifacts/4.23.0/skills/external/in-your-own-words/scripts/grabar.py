#!/usr/bin/env python3
"""Convierte un guion aprobado en MP3. Requiere Python 3.10+, FFmpeg y ffprobe.
No lee hilos, no guarda claves, no cambia de proveedor y no publica el audio.
T3 recibe el comprobante y se ocupa de Drive con su conector autorizado.
Ejemplo: python3 -I grabar.py ~/Movies/Entrega/Resumen.txt --grabar
"""
import argparse, base64, hashlib, json, os, re, shutil, stat, subprocess, sys
from pathlib import Path
from urllib import request, error

MODEL = "gemini-3.1-flash-tts-preview"
STYLE = ("Español de México, voz cálida y natural. Como una nota de voz a una sola "
         "persona. Dicción clara, ritmo conversacional y pausas breves. Sin música. "
         "Lee el guion fielmente, sin anunciarlo ni añadir comentarios.")
RATE = 24000
def sha(data):
    return hashlib.sha256(data).hexdigest()

def save(p, data):
    with p.open("xb") as out:
        out.write(data)
        out.flush()
        os.fsync(out.fileno())

def read_private(path, limit):
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as f:
        st = os.fstat(f.fileno())
        if (not stat.S_ISREG(st.st_mode) or st.st_nlink != 1 or st.st_uid != os.getuid()
                or st.st_mode & 0o077 or not 0 < st.st_size <= limit):
            sys.exit("Usa un archivo privado, regular y sin enlaces.")
        data = f.read(limit + 1)
        if len(data) != st.st_size or os.fstat(f.fileno()).st_ctime_ns != st.st_ctime_ns:
            sys.exit("El archivo cambió durante la lectura.")
        return data

class DirectOnly(request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def speech(text, provider, voice, key):
    if provider == "google":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent"
        headers = {"x-goog-api-key":key}
        config = {"voiceConfig":{"prebuiltVoiceConfig":{"voiceName":voice}}}
        body = {"contents":[{"parts":[{"text":STYLE+"\n\n"+text}]}],
                "generationConfig":{"responseModalities":["AUDIO"],"speechConfig":config}}
    else:
        url = "https://openrouter.ai/api/v1/audio/speech"
        headers = {"Authorization":"Bearer "+key}
        body = {"model":"google/"+MODEL,"voice":voice,"input":text,
                "instructions":STYLE,"response_format":"pcm"}
    headers["Content-Type"] = "application/json"
    req = request.Request(url, json.dumps(body).encode(), headers)
    with request.build_opener(DirectOnly()).open(req, timeout=150) as res:
        if res.status != 200:
            raise ValueError()
        raw = res.read(16_000_001)
        if len(raw)>16_000_000:
            raise ValueError()
        if provider == "google":
            data = json.loads(raw)["candidates"][0]
            if data.get("finishReason") != "STOP":
                raise ValueError()
            part = data["content"]["parts"][0]["inlineData"]
            if not re.fullmatch(
                r"audio/l16;(?:(?:\s*codec=pcm;)?\s*rate=24000(?:\s*;\s*channels=1)?|\s*channels=1;\s*rate=24000)",
                part["mimeType"].lower(),
            ):
                raise ValueError()
            raw = base64.b64decode(part["data"],validate=True)
        elif (res.headers.get_content_type() in ("application/json","text/plain","text/html")
              or raw[:4] in (b"RIFF",b"OggS",b"fLaC") or raw.startswith(b"ID3")):
            raise ValueError()
    if not 12000 <= len(raw) <= 48000*150 or len(raw) % 2:
        raise ValueError()
    return raw

def main():
    os.umask(0o077)
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("guion",type=Path)
    p.add_argument("--grabar",action="store_true",help="Enviar este texto a síntesis de voz.")
    p.add_argument("--proveedor",choices=("google","openrouter"),default="google")
    p.add_argument("--voz",default="Sulafat",choices=("Sulafat","Kore","Puck","Achernar","Aoede"))
    opts=p.parse_args()
    if not opts.grabar:
        sys.exit("Sin --grabar se conserva solo el texto. No se envió nada.")
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        sys.exit("Falta FFmpeg o ffprobe.")
    src=opts.guion.absolute()
    if (src.resolve(strict=True)!=src or src.parent.parent != Path.home()/"Movies"
            or not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", src.parent.name)
            or not re.fullmatch(r"[A-Za-z0-9_-]{1,100}\.txt", src.name)):
        sys.exit("Usa ~/Movies/Carpeta/Guion.txt sin enlaces y con nombres simples.")
    folder=src.parent
    fs=folder.stat()
    if fs.st_uid!=os.getuid() or fs.st_mode & 0o077:
        sys.exit("Usa una carpeta propia con modo 700.")
    raw=read_private(src, 24000)
    texts=[v.strip() for v in re.split(r"\n\s*\n",raw.decode("utf-8-sig")) if v.strip()]
    if not 1<=len(texts)<=16 or any(len(t)>1200 for t in texts):
        sys.exit("Usa de 1 a 16 párrafos de hasta 1200 caracteres, separados por línea vacía.")
    spec={"texto_sha256":sha(raw),"modelo":MODEL,"proveedor":opts.proveedor,
          "voz":opts.voz,"estilo_sha256":sha(STYLE.encode())}
    dest=src.with_suffix(".mp3")
    info=src.with_suffix(".recibo.json")
    work=src.with_suffix(".en-proceso")
    if not os.path.lexists(work) and os.path.lexists(info) and os.path.lexists(dest):
        receipt=json.loads(read_private(info,65536))
        if (receipt.get("origen")==spec
                and sha(read_private(dest,80_000_000))==receipt.get("mp3_sha256")):
            print(info)
            return
    if any(os.path.lexists(path) for path in (dest,info,work,src.with_suffix(".drive-id"),
                                              src.with_suffix(".drive-pendiente"))):
        sys.exit("Existe audio, recibo o envío anterior. Comprueba su estado antes de repetir.")
    key=os.environ.get("GEMINI_API_KEY" if opts.proveedor=="google" else "OPENROUTER_API_KEY")
    if not key:
        sys.exit("Falta la clave del proveedor elegido. No se envió nada.")
    work.mkdir(mode=0o700)
    save(work/"origen.json",json.dumps(spec).encode())
    clips=[]
    with (work/"voz.pcm").open("xb") as out:
        for i,t in enumerate(texts):
            mark=work/f"{i+1:02d}.pendiente"
            save(mark,sha(t.encode()).encode())
            b=speech(t,opts.proveedor,opts.voz,key)
            if i:
                out.write(bytes(2*round(RATE*.36)))
            clips.append({"segundo":out.tell()/48000,"duracion":len(b)/48000,"pcm_sha256":sha(b)})
            out.write(b)
            out.flush()
            os.fsync(out.fileno())
            mark.rename(mark.with_suffix(".recibido"))
            print(f"Voz {i+1}/{len(texts)} · {len(b)/48000:.1f} s",flush=True)
    temp=work/"voz.mp3"
    env={"PATH":os.environ["PATH"],"LANG":"C"}
    subprocess.run(["ffmpeg","-nostdin","-v","error","-f","s16le","-ar","24000","-ac","1",
                    "-i",str(work/"voz.pcm"),"-af","loudnorm=I=-16:TP=-1.8:LRA=8",
                    "-ar","24000","-ac","1","-c:a","libmp3lame","-b:a","128k",str(temp)],
                   env=env,check=True)
    duration=float(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration",
                   "-of","csv=p=0",str(temp)],env=env))
    if abs(duration-(clips[-1]["segundo"]+clips[-1]["duracion"]))>.5:
        sys.exit("Revisar duración en la carpeta de trabajo.")
    if read_private(src,24000)!=raw:
        sys.exit("El guion cambió. Conciliar el envío, sin repetirlo.")
    receipt={"origen":spec,"mp3_sha256":sha(read_private(temp,80_000_000)),"segundos":duration,
             "partes":clips,"cobro":None,"drive":"pendiente del conector de T3"}
    os.link(temp,dest)
    save(info,(json.dumps(receipt,indent=2,ensure_ascii=False)+"\n").encode())
    shutil.rmtree(work)
    print(info)

if __name__=="__main__":
    try:
        main()
    except error.HTTPError as ex:
        sys.exit(f"Respuesta HTTP {ex.code}. No se reintentó ni se cambió de proveedor.")
    except Exception as ex:
        sys.exit("No se confirmó el audio. Revisa el último envío antes de repetir. "+type(ex).__name__)
