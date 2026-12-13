'use strict';
const config=JSON.parse(document.querySelector('#question-data').textContent);
const questions=config.questions;
const form=document.querySelector('#questionnaire');
const storageKey='grill:'+config.sessionId+':'+config.questionnaireHash+':'+config.draftNamespace;
const answersEndpoint=new URL('answers',location.href).href;
const draftEndpoint=new URL('draft',location.href).href;
const mobile=matchMedia('(max-width:600px)');
let manualMode=false;
let draftKey=storageKey;
try{let tabKey=sessionStorage.getItem(storageKey+':tab');if(!tabKey){tabKey=crypto.randomUUID();sessionStorage.setItem(storageKey+':tab',tabKey);}draftKey=storageKey+':draft:'+tabKey;}catch{}
const statusEl=document.querySelector('#status');
const draftStatus=document.querySelector('#draft-status');
const sections=[...document.querySelectorAll('.question')];
let draftRevision=0, pendingId=null;
let deferred=new Set(), serverRevision=0, mode='all', active=0, updatedAt='', edited=false, dirty=false, recovery=null;
function message(text,kind=''){statusEl.textContent=text;statusEl.className='status '+kind;}
function collect(){return {sessionId:config.sessionId,version:config.version,questionnaireHash:config.questionnaireHash,updatedAt,answers:questions.map(q=>({id:q.id,title:q.title,options:q.options,choice:form.querySelector('input[name="answer-'+q.id+'"]:checked')?.value||'',note:document.getElementById('note-'+q.id).value,deferred:deferred.has(q.id)})),generalNotes:document.querySelector('#general-notes').value,questions:window.reportQuestions.snapshot()};}
function answered(a){return !a.deferred&&Boolean(a.choice||a.note.trim());}
function meaningful(data){return data.answers.some(a=>a.choice||a.note.trim()||a.deferred)||Boolean(data.generalNotes.trim())||Boolean(data.questions?.length);}
function normalize(data){
  if(!data||data.sessionId!==config.sessionId||data.version!==config.version||!Array.isArray(data.answers))throw new Error('El archivo no corresponde a esta sesión.');
  if(data.questionnaireHash!==config.questionnaireHash||data.answers.length!==questions.length||typeof data.generalNotes!=='string'||data.generalNotes.length>12000)throw new Error('El archivo tiene un formato no válido.');
  const ids=new Set();
  for(const a of data.answers){if(!a||typeof a.id!=='string'||ids.has(a.id)||typeof a.note!=='string'||a.note.length>6000||typeof a.choice!=='string'||typeof a.deferred!=='boolean')throw new Error('Hay una respuesta con formato no válido.');ids.add(a.id);const q=questions.find(q=>q.id===a.id);if(!q||(a.choice&&!Object.hasOwn(q.options,a.choice)))throw new Error('Hay una opción que requiere revisión.');}
  return {...data,questions:window.reportQuestions.normalize(Object.hasOwn(data,'questions')?data.questions:[])};
}
function hydrate(raw){
  const data=normalize(raw);copySnapshot=null;document.querySelector('#copy-fallback').hidden=true;document.querySelector('#copy-status').textContent='';form.reset();deferred=new Set();
  for(const a of data.answers){if(!questions.some(q=>q.id===a.id))continue;if(a.choice)form.querySelector('input[name="answer-'+a.id+'"][value="'+a.choice+'"]').checked=true;document.getElementById('note-'+a.id).value=a.note;document.getElementById('details-'+a.id).open=Boolean(a.note)||!Object.keys(questions.find(q=>q.id===a.id).options).length;if(a.deferred)deferred.add(a.id);}
  document.querySelector('#general-notes').value=data.generalNotes;document.querySelector('#general-notes').closest('details').open=Boolean(data.generalNotes);window.reportQuestions.hydrate(data.questions);updatedAt=data.updatedAt||'';render();
}
function render(){
  const data=collect();const count=data.answers.filter(answered).length;const open=data.answers.filter(a=>a.deferred).length;
  document.querySelectorAll('.count').forEach(e=>e.textContent=count+' de '+questions.length+' respondidas');document.querySelector('progress').max=questions.length;document.querySelector('progress').value=count;
  const pending=data.answers.map((answer,index)=>({answer,index})).filter(({answer})=>!answered(answer));
  const pendingList=document.querySelector('#pending-list');pendingList.replaceChildren();
  document.querySelector('#pending-heading').textContent=pending.length?pending.length+' '+(pending.length===1?'pregunta pendiente':'preguntas pendientes'):'Sin preguntas pendientes';
  document.querySelector('#pending-explanation').textContent=pending.length?'Estas son las preguntas sin respuesta o dejadas para después. Pulsa una para continuar.':'Las '+questions.length+' preguntas tienen respuesta. Esto no confirma que los últimos cambios estén enviados; revisa el estado de guardado.';
  pending.forEach(({answer:a,index:i})=>{const li=document.createElement('li');const link=document.createElement('a');link.href='#q-'+a.id;link.textContent=(i+1)+'. '+questions[i].title+(a.deferred?' — Para después':' — Sin responder');link.addEventListener('click',event=>{event.preventDefault();showMode(mode,i,true);});li.append(link);pendingList.append(li);});
  data.answers.forEach(a=>{const link=document.querySelector('.nav a[href="#q-'+a.id+'"]');if(!link)return;let badge=link.querySelector('.nav-answer-status');if(!badge){badge=document.createElement('small');badge.className='nav-answer-status';link.append(badge);}const done=answered(a);badge.textContent=done?'✓':a.deferred?'Después':'Pendiente';badge.setAttribute('aria-label',done?'Respondida':a.deferred?'Pendiente, para después':'Sin responder');link.dataset.answerStatus=done?'answered':'pending';});
  const summary=document.querySelector('#answer-summary');summary.replaceChildren();
  data.answers.forEach((a,i)=>{const q=questions[i];const state=a.deferred?'Para después':answered(a)?a.choice?'Opción '+a.choice+' elegida':'Respuesta escrita':'Sin responder';document.getElementById('state-'+a.id).textContent=state;document.querySelector('[data-defer="'+a.id+'"]').setAttribute('aria-pressed',String(a.deferred));const li=document.createElement('li');const title=document.createElement('strong');title.textContent=q.title;li.append(title);const answer=document.createElement('p');answer.textContent=a.choice?a.choice+'. '+q.options[a.choice]:state;li.append(answer);if(a.deferred&&a.choice){const pending=document.createElement('small');pending.textContent='Decisión para después; elección conservada como referencia.';li.append(pending);}if(a.note){const note=document.createElement('p');note.textContent=a.note;li.append(note);}summary.append(li);});
  document.querySelector('#save-feedback').textContent=open?open+' decisiones para después. Puedes guardar aunque falten respuestas.':'';
}
const syncEl=document.querySelector('#sync-status'), noticeEl=document.querySelector('#draft-notice');
function notice(text){noticeEl.hidden=!text;noticeEl.firstElementChild.textContent=text||'';}
function sync(state,text){syncEl.textContent=text;syncEl.className='status '+(state==='saved'?'success':state==='offline'||state==='conflict'?'error':'');}
let storageBlocked=false;
function storeDraft(){try{localStorage.setItem(draftKey,JSON.stringify({...collect(),draftDirty:dirty,baseRevision:serverRevision,draftRevision,pendingId}));localStorage.setItem(storageKey+':latest',draftKey);draftStatus.textContent='Borrador guardado en este navegador. Pulsa «Enviar» para compartirlo aquí.';if(storageBlocked){storageBlocked=false;notice('');}}catch{storageBlocked=true;notice('Este navegador bloquea el almacenamiento local: recargar esta página no conservará el borrador. Usa «Exportar borrador» para no perder lo escrito.');draftStatus.textContent='Este navegador no permite guardar el borrador. Guarda en la sesión o descarga una copia.';}}
function scheduleDraft(){sync('local',storageBlocked?'Exporta para conservar los cambios.':'Solo en este navegador hasta que pulses Enviar.');}
function exportDraft(){const payload={kind:'grill-draft',draftNamespace:config.draftNamespace,sessionId:config.sessionId,questionnaireHash:config.questionnaireHash,baseRevision:draftRevision,baseSubmission:serverRevision,exportedAt:new Date().toISOString(),data:collect()};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=config.sessionId+'-borrador.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Borrador exportado. Impórtalo en la página nueva con «Importar borrador».','success');}
document.querySelector('#export-draft').addEventListener('click',()=>{window.reportQuestions.flush();exportDraft();});
document.querySelector('#import-draft').addEventListener('click',()=>document.querySelector('#import-draft-file').click());
document.querySelector('#import-draft-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{
  if(file.size>2000000)throw new Error('El archivo es demasiado grande.');
  const payload=JSON.parse(await file.text());
  if(!payload||payload.kind!=='grill-draft'||(payload.draftNamespace&&payload.draftNamespace!==config.draftNamespace)||payload.sessionId!==config.sessionId||payload.questionnaireHash!==config.questionnaireHash||!Number.isInteger(payload.baseSubmission))throw new Error('El archivo no es un borrador de este cuestionario.');
  if(payload.baseSubmission<serverRevision)throw new Error('Importación rechazada: ya existe un envío (revisión '+serverRevision+') posterior a este borrador. Los envíos no se sobrescriben.');
  const data=normalize(payload.data);
  if(meaningful(collect())&&!confirm('Importar reemplazará el borrador visible. Exporta antes una copia si quieres conservarlo. ¿Continuar?'))return;
  hydrate(data);change();resumePosition();message('Borrador importado. Revisa antes de enviar.','success');
}catch(error){message(error.message||'No se pudo importar el borrador.','error');}finally{event.target.value='';}});
function change(){pendingId=null;copySnapshot=null;document.querySelector('#copy-fallback').hidden=true;document.querySelector('#copy-status').textContent='';edited=true;dirty=true;updatedAt=new Date().toISOString();render();storeDraft();scheduleDraft();if(statusEl.classList.contains('success'))message('Tienes cambios nuevos. Vuelve a guardar cuando quieras.');}
document.addEventListener('report-questions-change',change);
form.addEventListener('input',event=>{if(event.target.closest('.ask-composer,.report-question-note'))return;const section=event.target.closest('.question');if(section)deferred.delete(section.dataset.questionId);change();});
form.addEventListener('click',event=>{const button=event.target.closest('button');if(!button)return;if(button.dataset.defer){const id=button.dataset.defer;deferred.has(id)?deferred.delete(id):deferred.add(id);change();}if(button.dataset.clear){const id=button.dataset.clear;form.querySelectorAll('input[name="answer-'+id+'"]').forEach(i=>i.checked=false);deferred.delete(id);change();}});
function showMode(nextMode,index=active,focus=false){mode=nextMode;active=Math.min(Math.max(index,0),questions.length-1);sections.forEach((section,i)=>section.hidden=mode==='one'&&i!==active);document.querySelector('.focus-controls').hidden=mode!=='one';document.querySelector('#all-mode').setAttribute('aria-pressed',String(mode==='all'));document.querySelector('#one-mode').setAttribute('aria-pressed',String(mode==='one'));document.querySelector('#previous').disabled=active===0;document.querySelector('#next-question').disabled=active===questions.length-1;document.querySelector('#position').textContent=(active+1)+' / '+questions.length;if(focus){sections[active].focus({preventScroll:true});sections[active].scrollIntoView({block:'start',behavior:'instant'});}}
document.querySelector('#all-mode').addEventListener('click',()=>{manualMode=true;showMode('all');});
document.querySelector('#one-mode').addEventListener('click',()=>{manualMode=true;showMode('one',active,true);});
document.querySelector('#previous').addEventListener('click',()=>showMode('one',active-1,true));
document.querySelector('#next-question').addEventListener('click',()=>showMode('one',active+1,true));
document.querySelector('#next-open').addEventListener('click',()=>{const answers=collect().answers;let index=answers.findIndex((a,i)=>i>active&&!answered(a)&&!a.deferred);if(index<0)index=answers.findIndex(a=>!answered(a)&&!a.deferred);if(index<0)index=answers.findIndex(a=>a.deferred);if(index<0){message('Todas las preguntas tienen respuesta. Puedes revisarlas y guardar.','success');document.querySelector('#respuestas').scrollIntoView();return;}showMode(mode,index,true);});
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',()=>{const index=questions.findIndex(q=>'#q-'+q.id===link.getAttribute('href'));if(index>=0)showMode(mode,index);else if(link.getAttribute('href')==='#questions')showMode('all');}));
function asText(data){return ['Grill with Docs — '+config.title,'Cuestionario: '+config.sessionId,...data.answers.map((a,i)=>`${i+1}. ${a.title}\n${a.deferred?'Para después\n':''}${a.choice?a.choice+'. '+a.options[a.choice]:'Sin elección'}${a.note?'\nComentario: '+a.note:''}`),'Notas generales:\n'+data.generalNotes,...(data.questions||[]).map(q=>'Pregunta sobre '+(q.section||q.blockId||'el cuestionario')+'\n'+(q.excerpt?q.excerpt+'\n':'')+q.question)].join('\n\n');}
document.querySelector('#download').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(collect(),null,2)],{type:'application/json;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download=config.sessionId+'-respuestas.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Copia preparada. Puedes importarla aquí para recuperar tus respuestas.','success');});
let copySnapshot=null;
let copyAttempt=0;
function copyAnswers(snapshot){
  const attempt=++copyAttempt;
  copySnapshot=snapshot;
  const text=asText(snapshot), promise=window.reportQuestions.copyText(text);
  document.querySelector('#copy-status').textContent='Copiando para el chat…';
  return promise.then(ok=>{
    if(attempt!==copyAttempt||copySnapshot!==snapshot)return ok;
    document.querySelector('#copy-status').textContent=ok?'Respuestas copiadas. Pégalas en el chat.':'No se pudo copiar. Selecciona el texto o vuelve a copiar.';
    document.querySelector('#copy-status').className='status '+(ok?'success':'error');
    document.querySelector('#copy-fallback').hidden=ok;
    document.querySelector('#copy-text').value=text;
    return ok;
  }).catch(()=>{if(attempt===copyAttempt&&copySnapshot===snapshot){document.querySelector('#copy-status').textContent='No se pudo copiar. Selecciona el texto o vuelve a copiar.';document.querySelector('#copy-fallback').hidden=false;document.querySelector('#copy-text').value=text;}return false;});
}
document.querySelector('#copy').addEventListener('click',()=>{window.reportQuestions.flush();copyAnswers(structuredClone(collect()));});
document.querySelector('#retry-copy').addEventListener('click',()=>{if(copySnapshot)copyAnswers(copySnapshot);});
document.querySelector('#copy-text').addEventListener('click',event=>event.target.select());
document.querySelector('#import').addEventListener('click',()=>document.querySelector('#import-file').click());
document.querySelector('#import-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{if(file.size>2000000)throw new Error('El archivo es demasiado grande.');const data=normalize(JSON.parse(await file.text()));if(meaningful(collect())&&!confirm('Importar reemplazará el borrador visible. Descarga una copia antes si quieres conservarlo. ¿Continuar?'))return;hydrate(data);change();message('Respuestas importadas. Revisa el resumen y guarda en la sesión.','success');}catch(error){message(error.message||'No se pudo importar el archivo.','error');}finally{event.target.value='';}});
const send=document.querySelector('#send');
async function getState(url){
  const response=await fetch(url,{signal:AbortSignal.timeout(7000),cache:'no-store'});
  if(!response.ok)throw new Error('Sin acceso a la sesión.');
  const state=await response.json();
  if(!Number.isSafeInteger(state.revision)||state.revision<0)throw new Error('Revisión no válida.');
  if(state.data)normalize(state.data);
  return state;
}
function acknowledge(saved){
  serverRevision=saved.revision;
  dirty=signature(collect())!==signature(saved.data);
  pendingId=null;
  storeDraft();
  sync('saved','Recibo: '+saved.receipt+' · revisión '+saved.revision+'.');
  message(dirty?'Envío confirmado. Los cambios posteriores siguen en este navegador.':'Respuestas guardadas. Recibo: '+saved.receipt,'success');
}
function reconcile(saved,data){
  if(saved.data&&signature(data)===signature(saved.data)){acknowledge(saved);return true;}
  if(saved.revision!==serverRevision){
    if(saved.data)offerRecovery(saved);
    else message('No encontramos la revisión anterior. Exporta tu borrador antes de cambiar de sesión.','error');
    return true;
  }
  return false;
}
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(send.disabled||event.submitter!==send)return;
  if(recovery){message('Elige una versión antes de enviar.','error');recoveryBox.scrollIntoView({block:'center'});return;}
  window.reportQuestions.flush();
  const data=structuredClone(collect());
  if(!meaningful(data)){message('Elige una opción o deja un comentario antes de enviar.','error');return;}
  if(location.protocol==='file:'){message('Abre el enlace de la sesión o descarga tus respuestas.','error');return;}
  send.disabled=true;send.textContent='Guardando…';
  message('Confirmando la última revisión…');
  try{
    void copyAnswers(data);
    const expectedRevision=serverRevision;
    const submissionId=pendingId??=crypto.randomUUID().replaceAll('-','');
    storeDraft();
    // Never POST on load or after an uncertain reply. A manual retry checks the receipt first.
    if(reconcile(await getState(answersEndpoint),data))return;
    const response=await fetch(answersEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({expectedRevision,data,draftRevision,submissionId}),signal:AbortSignal.timeout(10000)});
    const result=await response.json();
    if(response.status===409&&reconcile(await getState(answersEndpoint),data))return;
    if(!response.ok){message(result.error||'No se pudo guardar.','error');return;}
    if(result.submissionId!==submissionId||result.revision!==expectedRevision+1)throw new Error();
    acknowledge(result);
  }catch{
    try{if(reconcile(await getState(answersEndpoint),data))return;}catch{}
    message('No se confirmó el envío. Exporta tu borrador o pulsa Enviar para comprobar el recibo y reintentar.','error');
  }finally{send.disabled=false;send.textContent='Enviar';}
});
const recoveryBox=document.querySelector('#recovery');
function offerRecovery(saved){recovery=saved;recoveryBox.hidden=false;sync('conflict','Elige qué versión conservar antes de enviar.');message('Hay otra versión guardada. Elige cuál conservar.','error');recoveryBox.scrollIntoView({block:'center'});draftStatus.textContent='Hay una versión guardada diferente. Tu borrador se conserva; elige qué versión continuar.';}
document.querySelector('#keep-draft').addEventListener('click',()=>{if(!recovery)return;const draftKind=recovery.kind==='draft';if(draftKind)draftRevision=recovery.revision;else serverRevision=recovery.revision;pendingId=null;dirty=true;storeDraft();recovery=null;recoveryBox.hidden=true;notice('');scheduleDraft();message('Conservamos tu borrador. Al guardar, crearás una nueva versión en la sesión.');});
document.querySelector('#use-saved').addEventListener('click',()=>{if(!recovery)return;try{localStorage.setItem(draftKey+':recovery',JSON.stringify(collect()));}catch{message('No se pudo respaldar tu borrador. Descárgalo antes de cambiar de versión.','error');return;}if(recovery.kind==='draft')draftRevision=recovery.revision;else serverRevision=recovery.revision;hydrate(recovery.data);resumePosition();dirty=recovery.kind==='draft';pendingId=null;storeDraft();recovery=null;recoveryBox.hidden=true;notice('');sync('saved',dirty?'Borrador recuperado. Revisa antes de enviar.':'Respuestas recuperadas.');document.querySelector('#download-recovery').hidden=false;message('Recuperamos las respuestas guardadas. El borrador anterior sigue disponible para descargar.');});
document.querySelector('#download-recovery').addEventListener('click',()=>{try{const raw=localStorage.getItem(draftKey+':recovery');if(!raw)return;const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download=config.sessionId+'-borrador-anterior.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{message('No se pudo recuperar la copia anterior.','error');}});
function signature(d){return JSON.stringify([d.answers.map(a=>[a.id,a.choice,a.note,a.deferred]),d.generalNotes,d.questions||[]]);}
try{
  const latest=localStorage.getItem(storageKey+':latest');
  const raw=localStorage.getItem(draftKey)||(latest?.startsWith(storageKey+':draft:')&&localStorage.getItem(latest));
  if(raw){
    const data=JSON.parse(raw);hydrate(data);dirty=data.draftDirty!==false;
    serverRevision=Number.isSafeInteger(data.baseRevision)?data.baseRevision:0;
    pendingId=/^[a-f0-9]{32}$/.test(data.pendingId)?data.pendingId:null;
    draftStatus.textContent='Borrador recuperado de este navegador.';
  }
  document.querySelector('#download-recovery').hidden=!localStorage.getItem(draftKey+':recovery');
}catch{notice('No se pudo recuperar el borrador local. Puedes importar una copia.');}
render();
function resumePosition(){
  const first=collect().answers.findIndex(a=>!answered(a)&&!a.deferred);
  showMode(manualMode?mode:mobile.matches?'one':'all',Math.max(first,0));
}
resumePosition();
mobile.addEventListener('change',()=>{
  if(manualMode)return;
  const current=sections.indexOf(document.activeElement?.closest('.question'));
  if(current>=0)showMode(mobile.matches?'one':'all',current);
  else if(edited)showMode(mobile.matches?'one':'all',active);
  else resumePosition();
});
(async()=>{
  if(location.protocol==='file:'){sync('offline','Archivo sin servidor. Puedes exportar el borrador.');return;}
  send.disabled=true;
  try{
    const [saved,stored]=await Promise.all([getState(answersEndpoint),getState(draftEndpoint)]);
    if(saved.revision!==stored.submissionRevision)throw new Error();
    draftRevision=stored.revision;
    if(saved.data&&signature(collect())===signature(saved.data)&&!stored.data){acknowledge(saved);return;}
    if(saved.data&&saved.revision!==serverRevision&&(dirty||edited)){offerRecovery(saved);return;}
    if(!saved.data&&serverRevision){sync('conflict','Sesión sin el envío anterior. Exporta tu borrador.');return;}
    serverRevision=saved.revision;
    const legacy=stored.data&&stored.baseSubmission===serverRevision;
    if(!legacy&&saved.data&&signature(collect())===signature(saved.data)){acknowledge(saved);return;}
    if(legacy&&saved.data&&!dirty&&!edited)hydrate(saved.data);
    if(legacy&&(edited||dirty||saved.data)){
      offerRecovery({kind:'draft',revision:stored.revision,data:stored.data});return;
    }
    if(!edited&&!dirty&&(saved.data||legacy)){
      hydrate(legacy?stored.data:saved.data);resumePosition();
      if(!legacy){acknowledge(saved);return;}
      dirty=true;storeDraft();
    }
    scheduleDraft();
  }catch{sync('offline','Sin conexión. Antes de cambiar de enlace, exporta tu borrador.');}
  finally{send.disabled=false;}
})();
