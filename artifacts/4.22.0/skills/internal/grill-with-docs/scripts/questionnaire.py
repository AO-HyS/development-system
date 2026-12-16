#!/usr/bin/env python3
"""Render the shared grill template, serve one questionnaire, save literal answers."""
import argparse
import base64
import fcntl
from datetime import datetime, timezone
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import html
import json
import os
from pathlib import Path
import re
import secrets
import signal
import shutil
import subprocess
import sys
import tempfile
import threading
from urllib.parse import urlsplit

ASSETS = Path(__file__).resolve().parent.parent / 'assets'
READER = ASSETS / 'reader'
FONTS = ASSETS / 'fonts'
EMBEDDED_FONTS = (
    (
        'Geist',
        'geist-latin-ext.woff2',
        'font-style:normal;font-weight:100 900;unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF',
    ),
    (
        'Geist',
        'geist-latin.woff2',
        'font-style:normal;font-weight:100 900;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
    ),
)
SAFE_ID = re.compile(r'[A-Za-z][A-Za-z0-9_-]{0,79}\Z')
MAX_BODY = 2_000_000
MAX_IMAGE_BYTES = 5_000_000
MAX_MEDIA_BYTES = 12_000_000


def text(value, label, limit=12000, required=False):
    if not isinstance(value, str) or len(value) > limit or (required and not value.strip()):
        raise ValueError(f'{label}: expected {"nonempty " if required else ""}text up to {limit} characters')
    return value


def identifier(value, label):
    if not isinstance(value, str) or not SAFE_ID.fullmatch(value):
        raise ValueError(f'{label}: use a letter followed by letters, numbers, hyphens or underscores')
    return value


def raster_data(path, label):
    if path.is_symlink() or not path.is_file():
        raise ValueError(f'{label}: expected a regular local raster image')
    data = path.read_bytes()
    if not data or len(data) > MAX_IMAGE_BYTES:
        raise ValueError(f'{label}: image must contain 1–{MAX_IMAGE_BYTES} bytes')
    if data.startswith(b'\x89PNG\r\n\x1a\n'):
        mime = 'image/png'
    elif data.startswith(b'\xff\xd8\xff'):
        mime = 'image/jpeg'
    elif data.startswith((b'GIF87a', b'GIF89a')):
        mime = 'image/gif'
    elif len(data) >= 12 and data[:4] == b'RIFF' and data[8:12] == b'WEBP':
        mime = 'image/webp'
    else:
        raise ValueError(f'{label}: only PNG, JPEG, GIF or WebP raster images are allowed')
    return f'data:{mime};base64,{base64.b64encode(data).decode()}', len(data)


def normalize_reference(raw, label, source_directory, embed_media=True):
    if not isinstance(raw, dict):
        raise ValueError(f'{label}: expected an object')
    image = text(raw.get('imagePath'), f'{label}.imagePath', 2000, True)
    path = Path(image).expanduser()
    source_url = text(raw.get('sourceUrl', ''), f'{label}.sourceUrl', 2000)
    if source_url and urlsplit(source_url).scheme not in ('http', 'https'):
        raise ValueError(f'{label}.sourceUrl: use an http or https URL')
    reference = dict(id=identifier(raw.get('id'), f'{label}.id'),
                     title=text(raw.get('title', ''), f'{label}.title', 200),
                     alt=text(raw.get('alt'), f'{label}.alt', 500, True),
                     caption=text(raw.get('caption', ''), f'{label}.caption', 2000),
                     function=text(raw.get('function'), f'{label}.function', 500, True),
                     sourceUrl=source_url, sourceName=path.name)
    if not embed_media:
        return reference, 0
    if not path.is_absolute():
        if source_directory is None:
            raise ValueError(f'{label}.imagePath: relative paths require the question JSON directory')
        path = source_directory / path
    reference['dataUrl'], byte_count = raster_data(path, f'{label}.imagePath')
    return reference, byte_count


def normalize_questions(raw, source_directory=None, embed_media=True):
    if not isinstance(raw, dict):
        raise ValueError('Questions must be a JSON object')
    key = identifier(raw.get('id'), 'id')
    title = text(raw.get('title'), 'title', 200, True)
    questions = raw.get('questions')
    if not isinstance(questions, list) or not 1 <= len(questions) <= 200:
        raise ValueError('Provide 1–200 questions')
    seen = set()
    media_bytes = 0
    normalized = []
    for q in questions:
        if not isinstance(q, dict):
            raise ValueError('Each question must be an object')
        ident = identifier(q.get('id'), 'question.id')
        if ident in seen:
            raise ValueError(f'Duplicate question: {ident}')
        seen.add(ident)
        options = q.get('options', {})
        if not isinstance(options, dict) or len(options) > 12:
            raise ValueError(f'{ident}: options must be an object with up to 12 entries')
        options = {identifier(k, 'option key'): text(v, 'option', 3000, True) for k, v in options.items()}
        multiple = q.get('multiple', False)
        if not isinstance(multiple, bool):
            raise ValueError(f'{ident}: multiple must be a boolean')
        if multiple and not options:
            raise ValueError(f'{ident}: multiple requires at least one option')
        raw_references = q.get('references', [])
        if not isinstance(raw_references, list) or len(raw_references) > 8:
            raise ValueError(f'{ident}: references must be an array with up to 8 entries')
        references = []
        reference_ids = set()
        for index, raw_reference in enumerate(raw_references, 1):
            reference, byte_count = normalize_reference(raw_reference, f'{ident}.references[{index}]', source_directory, embed_media)
            if reference['id'] in reference_ids:
                raise ValueError(f'{ident}: duplicate reference {reference["id"]}')
            reference_ids.add(reference['id'])
            media_bytes += byte_count
            if media_bytes > MAX_MEDIA_BYTES:
                raise ValueError(f'Questionnaire images exceed {MAX_MEDIA_BYTES} bytes')
            references.append(reference)
        normalized_question = dict(id=ident, title=text(q.get('text'), 'question.text', 1000, True),
                                   group=text(q.get('group', 'Preguntas'), 'group', 120, True),
                                   context=text(q.get('context', ''), 'context', 6000), options=options,
                                   recommendation=text(q.get('recommendation', ''), 'recommendation', 6000))
        # Preserve canonical hash shape when a question has no media or uses single-select.
        if multiple:
            normalized_question['multiple'] = True
        if references:
            normalized_question['references'] = references
        normalized.append(normalized_question)
    config = dict(version=1, sessionId=key, title=title,
                  productName=text(raw.get('productName', 'Grill with Docs'), 'productName', 100, True),
                  introduction=text(raw.get('introduction', 'Lee, elige y añade tus comentarios. Después de enviar, vuelve al chat y avisa que ya contestaste.'), 'introduction'),
                  questions=normalized)
    config['questionnaireHash'] = hashlib.sha256(json.dumps(config, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    return config


def reader_style():
    """Offline embedded Geist variable font plus Studio Flow questionnaire stylesheet."""
    faces = ''.join(
        f'@font-face{{font-family:"{family}";src:url(data:font/woff2;base64,{base64.b64encode((FONTS / name).read_bytes()).decode()}) format("woff2");{style};font-display:swap}}\n'
        for family, name, style in EMBEDDED_FONTS)
    return faces + (ASSETS / 'questionnaire.css').read_text()


def render(config):
    esc = html.escape
    nav, sections, groups = [], [], set()
    total = len(config['questions'])
    check_svg = '<svg class="chk" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 9.5 7 13 14.5 5"/></svg>'
    ask_svg = '<svg width="15" height="15" aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5H9l-3.5 3v-3H4A1.5 1.5 0 0 1 2.5 13V6A1.5 1.5 0 0 1 4 4.5z"/></svg>'
    plus_svg = '<svg width="17" height="17" aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M8 3.5v9M3.5 8h9"/></svg>'
    for i, q in enumerate(config['questions'], 1):
        ident = q['id']
        is_multi = bool(q.get('multiple'))
        input_type = 'checkbox' if is_multi else 'radio'
        if q['group'] not in groups:
            nav.append(f'<a href="#q-{ident}"><span class="toc-num">{i:02}</span><span class="toc-label">{esc(q["group"])}</span></a>')
            groups.add(q['group'])
        options = ''.join(
            f'<label class="option opt"><input type="{input_type}" name="answer-{ident}" value="{k}"><span class="letter key" aria-hidden="true">{k}</span><span class="opt-body">{esc(v)}</span>{check_svg}</label>'
            for k, v in q['options'].items())
        legend_text = 'Elige una o varias opciones o escribe tu propia respuesta.' if is_multi else 'Elige una opción o escribe tu propia respuesta.'
        choice_field = f'<fieldset><legend>{legend_text}</legend><div class="options opts" data-multi="{"true" if is_multi else "false"}">{options}</div></fieldset>' if q['options'] else ''
        clear_choice = f'<button type="button" class="compact-action" data-clear="{ident}">Limpiar</button>'
        multi_pill = '<span class="q-multi">Opción múltiple</span>' if is_multi else ''
        recommendation = f'<p class="recommendation rec"><strong class="rec-key">Sugerencia: </strong>{esc(q["recommendation"])}</p>' if q['recommendation'] else ''
        note_rows = '1' if q['options'] else '3'
        note_placeholder = 'Escribe un comentario o agrega tu propia opción…' if q['options'] else 'Escribe tu respuesta aquí…'
        references = []
        for reference in q.get('references', []):
            title = f'<strong>{esc(reference["title"])}</strong>' if reference['title'] else ''
            caption = f'<p>{esc(reference["caption"])}</p>' if reference['caption'] else ''
            source = f'<a href="{esc(reference["sourceUrl"], quote=True)}" target="_blank" rel="noreferrer">Abrir fuente</a>' if reference['sourceUrl'] else ''
            references.append(f'''<figure class="visual-reference" data-reference-id="{esc(reference['id'], quote=True)}">
<img src="{esc(reference['dataUrl'], quote=True)}" alt="{esc(reference['alt'], quote=True)}" loading="lazy"><figcaption>{title}{caption}<p class="reference-function"><span>Qué aporta</span>{esc(reference['function'])}</p>{source}</figcaption></figure>''')
        reference_gallery = f'<div class="reference-gallery" aria-label="Referencias visuales">{"".join(references)}</div>' if references else ''
        sections.append(f'''<section class="question q brief-section" id="q-{ident}" data-question-id="{ident}" aria-labelledby="title-{ident}" tabindex="-1">
<div class="q-meta"><span class="q-num">{i} de {total}</span><span class="q-sep q-num-sep" aria-hidden="true">·</span><span>{esc(q['group'])}</span>{multi_pill}<span class="answer-state" id="state-{ident}">Sin responder</span></div>
<h2 class="q-title" id="title-{ident}">{esc(q['title'])}</h2>
<p class="question-context" data-q="context-{ident}" data-section="{esc(q['group'], quote=True)}">{esc(q['context'])}</p>{reference_gallery}{choice_field}
<label class="inline-write" for="note-{ident}"><span class="write-icon" aria-hidden="true">{plus_svg}</span><span class="sr-only">Comentario: {esc(q['title'])}</span><textarea id="note-{ident}" name="note-{ident}" rows="{note_rows}" maxlength="6000" placeholder="{note_placeholder}"></textarea></label>{recommendation}
<div class="q-ask-host" data-q="question-{ident}" data-section="{esc(q['group'], quote=True)}" data-section-title="{esc(q['title'], quote=True)}"><div class="question-actions"><button type="button" class="section-ask" data-section-ask aria-label="Preguntar sobre esta pregunta">{ask_svg}<span>Preguntar</span></button><button type="button" class="compact-action" data-defer="{ident}" aria-pressed="false">Para después</button>{clear_choice}</div></div></section>''')
    data = json.dumps(config, ensure_ascii=False).replace('<', '\\u003c').replace('&', '\\u0026')
    values = dict(TITLE=esc(config['title']), PRODUCT=esc(config['productName']), ID=esc(config['sessionId']),
                  INTRO=esc(config['introduction']), COUNT=str(total),
                  NAV=''.join(nav), QUESTIONS=''.join(sections), DATA=data, STYLE=reader_style(),
                  SCRIPT=(READER / 'report-notebook.js').read_text() + '\n' + (ASSETS / 'client.js').read_text())
    # Single substitution pass: question text cannot introduce template directives.
    return re.sub(r'@@([A-Z]+)@@', lambda m: values[m[1]], (ASSETS / 'questionnaire.html').read_text())


def regular(path):
    if path.is_symlink() or (path.exists() and (not path.is_file() or path.stat().st_nlink != 1)):
        raise ValueError(f'Refusing non-regular file: {path}')
    return path


def write_json(path, data):
    regular(path)
    fd, temp = tempfile.mkstemp(prefix='.saving-', dir=path.parent)
    try:
        with os.fdopen(fd, 'w') as handle:
            json.dump(data, handle, ensure_ascii=False, indent=2)
            handle.write('\n')
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def question_definition(config):
    definition = {key: config[key] for key in ['version', 'sessionId', 'title', 'productName', 'introduction']}
    definition['questions'] = []
    for question in config['questions']:
        item = {key: question[key] for key in ['id', 'title', 'group', 'context', 'options', 'recommendation']}
        if question.get('multiple'):
            item['multiple'] = True
        if question.get('references'):
            item['references'] = [
                {key: reference[key] for key in ['id', 'title', 'alt', 'caption', 'function', 'sourceUrl', 'sourceName']}
                for reference in question['references']
            ]
        definition['questions'].append(item)
    return definition


def prepare(raw, home, source_directory=None):
    definition = normalize_questions(raw, source_directory, embed_media=False)
    key = definition['sessionId']
    directory = home.resolve()
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    for name in ['.development-system', 'private', 'questionnaires', key]:
        directory = directory / name
        if directory.is_symlink():
            raise ValueError(f'Refusing symlinked questionnaire directory: {directory}')
        directory.mkdir(mode=0o700, exist_ok=True)
    canonical = regular(directory / 'questions.json')
    if canonical.exists():
        config = json.loads(canonical.read_text())
        if question_definition(config) != question_definition(definition):
            raise ValueError('This questionnaire ID already has different questions. Use a new id for a new round.')
    else:
        config = normalize_questions(raw, source_directory, embed_media=True)
    # Stable across restarts, unlike the access URL. Two directories with the same
    # questions must not restore each other's browser state when a port is reused.
    if 'draftNamespace' not in config:
        config['draftNamespace'] = secrets.token_hex(16)
        write_json(canonical, config)
    regular(directory / 'index.html').write_text(render(config))
    return directory, config


def normalize_report_questions(raw):
    if not isinstance(raw, list) or len(raw) > 200:
        raise ValueError('Preguntas adicionales: usa hasta 200 entradas.')
    seen, result = set(), []
    for item in raw:
        if not isinstance(item, dict):
            raise ValueError('Pregunta adicional no válida.')
        entry = {key: text(item.get(key), 'Pregunta adicional.' + key, limit, key in ('id', 'blockId', 'question'))
                 for key, limit in [('id', 160), ('blockId', 120), ('section', 240), ('excerpt', 240), ('question', 2000), ('createdAt', 80), ('updatedAt', 80)]}
        if entry['id'] in seen:
            raise ValueError('Pregunta adicional duplicada.')
        seen.add(entry['id'])
        result.append(entry)
    return result


def validate_answers(data, config, require_content=True):
    if not isinstance(data, dict) or any(data.get(k) != config[k] for k in ['sessionId', 'version', 'questionnaireHash']):
        raise ValueError('Las respuestas corresponden a otro cuestionario.')
    answers = data.get('answers')
    if not isinstance(answers, list) or len(answers) != len(config['questions']):
        raise ValueError('Faltan entradas del cuestionario; las respuestas pueden quedar vacías.')
    questions = {q['id']: q for q in config['questions']}
    seen, normalized = set(), []
    for a in answers:
        if not isinstance(a, dict) or not isinstance(a.get('id'), str) or a['id'] not in questions or a['id'] in seen:
            raise ValueError('Pregunta no válida o duplicada.')
        q = questions[a['id']]
        seen.add(a['id'])
        note = text(a.get('note'), 'Comentario', 6000)
        if not isinstance(a.get('deferred'), bool):
            raise ValueError('Estado de respuesta no válido.')
        if q.get('multiple'):
            raw_choices = a.get('choices')
            choice_str = a.get('choice', '')
            if not isinstance(choice_str, str):
                raise ValueError('Opción no válida.')
            if raw_choices is None:
                raw_choices = [part.strip() for part in choice_str.split(',') if part.strip()] if choice_str else []
            if not isinstance(raw_choices, list):
                raise ValueError('Opciones múltiples no válidas.')
            chosen_set = set()
            for item in raw_choices:
                if not isinstance(item, str) or item not in q['options'] or item in chosen_set:
                    raise ValueError('Opción no válida.')
                chosen_set.add(item)
            ordered_choices = [k for k in q['options'] if k in chosen_set]
            expected_str = ', '.join(ordered_choices)
            if choice_str and choice_str != expected_str:
                parsed_str = [part.strip() for part in choice_str.split(',') if part.strip()]
                if set(parsed_str) != chosen_set or len(parsed_str) != len(chosen_set):
                    raise ValueError('Opción no válida.')
            normalized.append(dict(id=a['id'], title=q['title'], options=q['options'],
                                   choice=expected_str, choices=ordered_choices, note=note, deferred=a['deferred']))
        else:
            choice = a.get('choice')
            if not isinstance(choice, str) or (choice and choice not in q['options']):
                raise ValueError('Opción no válida.')
            if 'choices' in a and a['choices'] is not None:
                raw_single = a['choices']
                if not isinstance(raw_single, list) or len(raw_single) > 1 or (len(raw_single) == 1 and raw_single[0] != choice):
                    raise ValueError('Opción no válida.')
            normalized.append(dict(id=a['id'], title=q['title'], options=q['options'], choice=choice, note=note, deferred=a['deferred']))
    notes = text(data.get('generalNotes'), 'Notas generales')
    additional = normalize_report_questions(data.get('questions', []))
    if require_content and not any(a['choice'] or a.get('choices') or a['note'].strip() or a['deferred'] for a in normalized) and not notes.strip() and not additional:
        raise ValueError('Todavía no hay respuestas que guardar.')
    return dict(sessionId=config['sessionId'], version=config['version'], questionnaireHash=config['questionnaireHash'],
                answers=normalized, generalNotes=notes, questions=additional)


def stable_port(key):
    """Deterministic loopback port per questionnaire id, so a relaunch keeps the origin."""
    return 20000 + int(hashlib.sha256(key.encode()).hexdigest(), 16) % 20000


def bind_server(directory, config, preferred):
    """Bind the questionnaire's stable port, or the next free one; return (server, fell_back)."""
    for offset in range(50):
        port = 20000 + (preferred - 20000 + offset) % 20000
        try:
            return make_server(directory, config, port), offset > 0
        except OSError:
            continue
    return make_server(directory, config, 0), True


def make_server(directory, config, port=0):
    prefix = '/s/' + secrets.token_urlsafe(24) + '/'
    origins, lock = set(), threading.Lock()
    def state():
        path = regular(directory / 'responses.json')
        return json.loads(path.read_text()) if path.exists() else dict(revision=0, data=None)
    def draft_state():
        path = regular(directory / 'draft.json')
        return json.loads(path.read_text()) if path.exists() else dict(revision=0, baseSubmission=0, data=None)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass
        def send(self, status, body, mime='application/json; charset=utf-8'):
            raw = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            for k, v in {'Content-Type': mime, 'Content-Length': str(len(raw)), 'Cache-Control': 'no-store',
                         'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer',
                         'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"}.items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(raw)
        def trusted_host(self):
            return self.headers.get('Host') in (f'127.0.0.1:{self.server.server_port}', f'localhost:{self.server.server_port}')
        def do_GET(self):
            if not self.trusted_host():
                return self.send(403, dict(error='Host no permitido.'))
            path = urlsplit(self.path).path
            if path == prefix:
                return self.send(200, (directory / 'index.html').read_bytes(), 'text/html; charset=utf-8')
            if path == prefix + 'answers':
                with lock:
                    return self.send(200, state())
            if path == prefix + 'draft':
                with lock:
                    return self.send(200, dict(draft_state(), submissionRevision=state()['revision']))
            self.send(404, dict(error='Ruta no disponible.'))
        def do_POST(self):
            if not self.trusted_host() or self.headers.get('Origin') not in origins:
                return self.send(403, dict(error='Origen no permitido.'))
            if self.path != prefix + 'answers':
                return self.send(404, dict(error='Ruta no disponible.'))
            if self.headers.get_content_type() != 'application/json':
                return self.send(415, dict(error='Formato no permitido.'))
            try:
                size = int(self.headers.get('Content-Length', '0'))
                if not 0 < size <= MAX_BODY:
                    return self.send(413, dict(error='Respuesta demasiado grande.'))
                self.connection.settimeout(15)
                payload = json.loads(self.rfile.read(size))
                if not isinstance(payload, dict) or type(payload.get('expectedRevision')) is not int:
                    raise ValueError('Revisión no válida.')
                key = payload.get('submissionId')
                if not isinstance(key, str) or not re.fullmatch(r'[a-f0-9]{32}', key):
                    raise ValueError('Identificador de envío no válido. Recarga el cuestionario.')
                data = validate_answers(payload.get('data'), config)
                with lock:
                    current = state()
                    # responses.json is the commit point. Retrying a lost reply is read-only.
                    if current.get('submissionId') == key:
                        if data != current['data'] or payload['expectedRevision'] != current['revision'] - 1:
                            return self.send(409, dict(error='El identificador ya corresponde a otro envío.'))
                        return self.send(200, current)
                    if payload['expectedRevision'] != current['revision']:
                        return self.send(409, dict(error='Otra pestaña guardó respuestas. Conserva tu borrador o recupera la copia guardada.'))
                    receipt = 'envio-' + key
                    draft = draft_state()
                    claimed = payload.get('draftRevision')
                    # The receipt names the draft revision this submission came from.
                    draft_revision = claimed if type(claimed) is int and 0 <= claimed <= draft['revision'] else draft['revision']
                    result = dict(revision=current['revision'] + 1, receipt=receipt, draftRevision=draft_revision, submissionId=key,
                                  receivedAt=datetime.now(timezone.utc).isoformat(), data=data)
                    receipts = directory / 'submissions'
                    if receipts.is_symlink():
                        raise ValueError('Directorio de respuestas no válido.')
                    receipts.mkdir(mode=0o700, exist_ok=True)
                    archive = regular(receipts / (receipt + '.json'))
                    if archive.exists():
                        prior = json.loads(archive.read_text())
                        if prior['revision'] != result['revision'] or prior['data'] != data:
                            return self.send(409, dict(error='Este envío ya se utilizó. Recupera las respuestas.'))
                        result = prior
                    else:
                        write_json(archive, result)
                    write_json(directory / 'responses.json', result)
                self.send(200, result)
            except (ValueError, TypeError, UnicodeDecodeError) as error:
                self.send(400, dict(error=str(error)))
            except OSError:
                self.send(500, dict(error='No se pudo guardar. Tu borrador sigue disponible para descargar.'))
    server = ThreadingHTTPServer(('127.0.0.1', port), Handler)
    server.daemon_threads = True
    server.allowed_origins = origins
    server.prefix = prefix
    origins.update({f'http://127.0.0.1:{server.server_port}', f'http://localhost:{server.server_port}'})
    return server


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', type=Path, required=True, help='JSON with id, title and questions')
    parser.add_argument('--home', type=Path, default=Path.home(), help='Storage home; use an isolated directory for QA')
    parser.add_argument('--build-only', action='store_true', help='Generate files without starting a server')
    parser.add_argument('--tunnel', action='store_true', help='Share this questionnaire through installed cloudflared')
    args = parser.parse_args()
    os.umask(0o077)
    if args.tunnel and args.build_only:
        parser.error('--tunnel and --build-only cannot be combined')
    if args.tunnel and not shutil.which('cloudflared'):
        parser.error('cloudflared is not installed; run without --tunnel for a local link')
    if args.input.stat().st_size > MAX_BODY:
        parser.error('Question JSON is too large')
    directory, config = prepare(json.loads(args.input.read_text()), args.home, args.input.resolve().parent)
    output = dict(id=config['sessionId'], htmlPath=str(directory / 'index.html'),
                  questionsPath=str(directory / 'questions.json'), responsesPath=str(directory / 'responses.json'))
    if args.build_only:
        print(json.dumps(dict(event='built', **output)), flush=True)
        return
    # One server owns this answer file; tab revisions alone cannot coordinate processes.
    instance = regular(directory / 'server.lock').open('a')
    try:
        fcntl.flock(instance, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise ValueError('This questionnaire already has a server. Reuse its runtime.json link.')
    def stop(*_):
        raise KeyboardInterrupt
    signal.signal(signal.SIGTERM, stop)
    server, fell_back = bind_server(directory, config, stable_port(config['sessionId']))
    origin = f'http://127.0.0.1:{server.server_port}'
    output.update(localUrl=origin + server.prefix, pid=os.getpid(), draftPath=str(directory / 'draft.json'),
                  stablePort=not fell_back)
    if fell_back:
        print(f'Stable port {stable_port(config["sessionId"])} is busy; using {server.server_port}. The browser origin changed: export the draft and import it on the new page.', file=sys.stderr, flush=True)
    write_json(directory / 'runtime.json', output)
    print(json.dumps(dict(event='ready', **output)), flush=True)
    tunnel = None
    if args.tunnel:
        tunnel = subprocess.Popen(['cloudflared', 'tunnel', '--no-autoupdate', '--url', origin, '--http-host-header', f'127.0.0.1:{server.server_port}'],
                                  stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
        def tunnel_log():
            with regular(directory / 'tunnel.log').open('w') as log:
                for line in tunnel.stdout:
                    log.write(line)
                    log.flush()
                    match = re.search(r'https://[a-z0-9-]+\.trycloudflare\.com', line)
                    if match:
                        public_origin = match[0]
                        server.allowed_origins.add(public_origin)
                        output['publicUrl'] = public_origin + server.prefix
                        write_json(directory / 'runtime.json', output)
                        print(json.dumps(dict(event='shared', **output)), flush=True)
            print(json.dumps(dict(event='tunnel-closed', returncode=tunnel.wait(), localUrl=output['localUrl'])), flush=True)
        threading.Thread(target=tunnel_log, daemon=True).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        if tunnel:
            tunnel.terminate()
            try:
                tunnel.wait(timeout=5)
            except subprocess.TimeoutExpired:
                tunnel.kill()
                tunnel.wait()
        instance.close()


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError) as error:
        print(f'Questionnaire error: {error}', file=sys.stderr)
        sys.exit(1)
