'use strict';
const config=JSON.parse(document.querySelector('#question-data').textContent);
const questions=config.questions;
const form=document.querySelector('#questionnaire');
const storageKey='grill:'+config.sessionId+':'+config.questionnaireHash+':'+config.draftNamespace;
const answersEndpoint=new URL('answers',location.href).href;
const draftEndpoint=new URL('draft',location.href).href;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let draftKey=storageKey;
try{let tabKey=sessionStorage.getItem(storageKey+':tab');if(!tabKey){tabKey=crypto.randomUUID();sessionStorage.setItem(storageKey+':tab',tabKey);}draftKey=storageKey+':draft:'+tabKey;}catch{}
const statusEl=document.querySelector('#status');
const draftStatus=document.querySelector('#draft-status');
const sections=[...document.querySelectorAll('.question')];
const reviewStage=document.querySelector('#respuestas');
const focusControls=document.querySelector('#focus-controls');
const stepper=document.querySelector('#stepper');
const modeSeg=document.querySelector('#mode-seg');
const progressFill=document.querySelector('#progress-fill');
const dockStatus=document.querySelector('#dock-status');
const reviewBadge=document.querySelector('#review-badge');
const kbdHint=document.querySelector('#kbd-hint');
const nextStepBtn=document.querySelector('#next-step');
const nextStepLabel=document.querySelector('#next-step-label');
const backToQuestions=document.querySelector('#back-to-questions');
const toolsBtn=document.querySelector('#tools-btn');
const toolsPop=document.querySelector('#tools-pop');
const toastEl=document.querySelector('#toast');
let draftRevision=0, pendingId=null, activeAnim=null, toastTimer=null;
let deferred=new Set(), serverRevision=0, mode='one', active=0, updatedAt='', edited=false, dirty=false, recovery=null;

function showToast(text){
  if(!toastEl||!text)return;
  toastEl.textContent=text;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>toastEl.classList.remove('is-visible'),2200);
}
function autoGrow(el){
  if(!el)return;
  el.style.height='auto';
  el.style.height=Math.min(el.scrollHeight,240)+'px';
}
function closePop(){
  toolsPop.classList.remove('is-open');
  toolsBtn.setAttribute('aria-expanded','false');
}
function message(text,kind=''){statusEl.textContent=text;statusEl.className='status '+kind;}
function optionChoices(q){
  const keys=Object.keys(q.options);
  const checked=new Set([...form.querySelectorAll('input[name="answer-'+q.id+'"]:checked')].map(i=>i.value));
  return keys.filter(k=>checked.has(k));
}
function collect(){
  return {
    sessionId:config.sessionId,
    version:config.version,
    questionnaireHash:config.questionnaireHash,
    updatedAt,
    answers:questions.map(q=>{
      const choices=optionChoices(q);
      const entry={
        id:q.id,
        title:q.title,
        options:q.options,
        choice:q.multiple?choices.join(', '):(choices[0]||''),
        note:document.getElementById('note-'+q.id).value,
        deferred:deferred.has(q.id)
      };
      if(q.multiple)entry.choices=choices;
      return entry;
    }),
    generalNotes:document.querySelector('#general-notes').value,
    questions:window.reportQuestions.snapshot()
  };
}
function answeredChoices(a){
  if(Array.isArray(a.choices))return a.choices;
  return a.choice?[a.choice]:[];
}
function answered(a){return !a.deferred&&Boolean(answeredChoices(a).length||a.note.trim());}
function meaningful(data){return data.answers.some(a=>answeredChoices(a).length||a.note.trim()||a.deferred)||Boolean(data.generalNotes.trim())||Boolean(data.questions?.length);}
function normalize(data){
  if(!data||data.sessionId!==config.sessionId||data.version!==config.version||!Array.isArray(data.answers))throw new Error('El archivo no corresponde a esta sesión.');
  if(data.questionnaireHash!==config.questionnaireHash||data.answers.length!==questions.length||typeof data.generalNotes!=='string'||data.generalNotes.length>12000)throw new Error('El archivo tiene un formato no válido.');
  const ids=new Set();
  const normalizedAnswers=[];
  for(const a of data.answers){
    if(!a||typeof a.id!=='string'||ids.has(a.id)||typeof a.note!=='string'||a.note.length>6000||typeof a.choice!=='string'||typeof a.deferred!=='boolean')throw new Error('Hay una respuesta con formato no válido.');
    ids.add(a.id);
    const q=questions.find(q=>q.id===a.id);
    if(!q)throw new Error('Hay una pregunta que requiere revisión.');
    if(q.multiple){
      let rawChoices;
      if(Array.isArray(a.choices)){
        rawChoices=a.choices;
      }else if(a.choice){
        rawChoices=a.choice.split(',').map(s=>s.trim()).filter(Boolean);
      }else{
        rawChoices=[];
      }
      const seenChoices=new Set();
      for(const c of rawChoices){
        if(typeof c!=='string'||!Object.hasOwn(q.options,c)||seenChoices.has(c))throw new Error('Hay una opción múltiple que requiere revisión.');
        seenChoices.add(c);
      }
      const orderedChoices=Object.keys(q.options).filter(k=>seenChoices.has(k));
      normalizedAnswers.push({id:a.id,title:q.title,options:q.options,choice:orderedChoices.join(', '),choices:orderedChoices,note:a.note,deferred:a.deferred});
    }else{
      if(a.choice&&!Object.hasOwn(q.options,a.choice))throw new Error('Hay una opción que requiere revisión.');
      if(a.choices!==undefined){
        if(!Array.isArray(a.choices)||a.choices.length>1||(a.choices.length===1&&a.choices[0]!==a.choice))throw new Error('Hay una opción que requiere revisión.');
      }
      normalizedAnswers.push({id:a.id,title:q.title,options:q.options,choice:a.choice,note:a.note,deferred:a.deferred});
    }
  }
  return {...data,answers:normalizedAnswers,questions:window.reportQuestions.normalize(Object.hasOwn(data,'questions')?data.questions:[])};
}
function hydrate(raw){
  const data=normalize(raw);
  copySnapshot=null;
  document.querySelector('#copy-fallback').hidden=true;
  document.querySelector('#copy-status').textContent='';
  form.reset();
  deferred=new Set();
  for(const a of data.answers){
    const q=questions.find(item=>item.id===a.id);
    if(!q)continue;
    const selected=new Set(answeredChoices(a));
    form.querySelectorAll('input[name="answer-'+a.id+'"]').forEach(input=>{input.checked=selected.has(input.value);});
    const noteEl=document.getElementById('note-'+a.id);
    noteEl.value=a.note;
    autoGrow(noteEl);
    if(a.deferred)deferred.add(a.id);
  }
  document.querySelector('#general-notes').value=data.generalNotes;
  window.reportQuestions.hydrate(data.questions);
  updatedAt=data.updatedAt||'';
  render();
}
function animateEntrance(el,direction){
  if(reducedMotion.matches||!el)return;
  if(activeAnim){try{activeAnim.cancel();}catch{}activeAnim=null;}
  const dy=direction>0?14:direction<0?-14:6;
  activeAnim=el.animate(
    [{opacity:0,transform:`translateY(${dy}px)`,filter:'blur(2px)'},{opacity:1,transform:'translateY(0)',filter:'blur(0px)'}],
    {duration:220,easing:'cubic-bezier(0.23, 1, 0.32, 1)',fill:'none'}
  );
}
function updateKbdHint(){
  if(mode!=='one'||active>=questions.length){kbdHint.textContent='';return;}
  const keys=Object.keys(questions[active].options);
  kbdHint.replaceChildren();
  if(keys.length>=2&&keys.every(k=>/^[A-Za-z0-9]$/.test(k))){
    const first=document.createElement('span');first.className='kbd';first.textContent=keys[0];
    const last=document.createElement('span');last.className='kbd';last.textContent=keys[keys.length-1];
    const enter=document.createElement('span');enter.className='kbd';enter.textContent='Enter ↵';
    kbdHint.append(first,'–',last,' marcar · ',enter);
  }else if(keys.length){
    const enter=document.createElement('span');enter.className='kbd';enter.textContent='Enter ↵';
    kbdHint.append(enter,' siguiente');
  }else{
    const mod=document.createElement('span');mod.className='kbd';mod.textContent='⌘/Ctrl';
    const enter=document.createElement('span');enter.className='kbd';enter.textContent='Enter ↵';
    kbdHint.append('Escribe arriba · ',mod,' + ',enter);
  }
}
function render(){
  const data=collect();
  const count=data.answers.filter(answered).length;
  const open=data.answers.filter(a=>a.deferred).length;
  const pendingCount=questions.length-count;
  const pct=questions.length?count/questions.length:0;

  document.body.dataset.mode=mode;
  modeSeg.dataset.mode=mode;
  document.querySelector('#all-mode').setAttribute('aria-pressed',String(mode==='all'));
  document.querySelector('#one-mode').setAttribute('aria-pressed',String(mode==='one'));
  progressFill.style.transform=`scaleX(${Math.max(pct,mode==='one'?((active+1)/(questions.length+1))*0.16:0)})`;

  document.querySelectorAll('.count').forEach(e=>e.textContent=count+' de '+questions.length);
  reviewBadge.textContent=count+' de '+questions.length+' respondidas';
  reviewBadge.dataset.tone=count===questions.length?'answered':'';
  const progress=document.querySelector('progress');
  progress.max=questions.length;progress.value=count;

  dockStatus.replaceChildren();
  const dockStrong=document.createElement('strong');
  dockStrong.textContent=pendingCount?pendingCount+' '+(pendingCount===1?'pendiente':'pendientes'):'Todas respondidas';
  dockStatus.append(dockStrong,pendingCount?' · borrador local':' · listo para enviar');

  const pending=data.answers.map((answer,index)=>({answer,index})).filter(({answer})=>!answered(answer));
  const pendingList=document.querySelector('#pending-list');pendingList.replaceChildren();
  document.querySelector('#pending-heading').textContent=pending.length?pending.length+' '+(pending.length===1?'pregunta pendiente':'preguntas pendientes'):'Sin preguntas pendientes';
  document.querySelector('#pending-explanation').textContent=pending.length?'Estas son las preguntas sin respuesta o dejadas para después. Pulsa una para continuar.':'Las '+questions.length+' preguntas tienen respuesta. Esto no confirma que los últimos cambios estén enviados; revisa el estado de guardado.';
  pending.forEach(({answer:a,index:i})=>{
    const li=document.createElement('li');
    const link=document.createElement('a');
    link.href='#q-'+a.id;
    link.textContent=(i+1)+'. '+questions[i].title+(a.deferred?' — Para después':' — Sin responder');
    link.addEventListener('click',event=>{event.preventDefault();closePop();showMode(mode,i,true);});
    li.append(link);pendingList.append(li);
  });

  data.answers.forEach(a=>{
    const link=document.querySelector('.nav a[href="#q-'+a.id+'"]');
    if(!link)return;
    let badge=link.querySelector('.nav-answer-status');
    if(!badge){badge=document.createElement('small');badge.className='nav-answer-status';link.append(badge);}
    const done=answered(a);
    badge.textContent=done?'✓':a.deferred?'Después':'Pendiente';
    badge.setAttribute('aria-label',done?'Respondida':a.deferred?'Pendiente, para después':'Sin responder');
    link.dataset.answerStatus=done?'answered':'pending';
  });

  stepper.replaceChildren();
  data.answers.forEach((a,i)=>{
    const btn=document.createElement('button');
    btn.type='button';
    btn.className='step-item';
    btn.dataset.step=String(i);
    btn.dataset.state=a.deferred?'deferred':answered(a)?'answered':'open';
    if(mode==='one'&&active===i)btn.setAttribute('aria-current','step');
    btn.title=questions[i].title;
    const dot=document.createElement('span');dot.className='step-dot';dot.setAttribute('aria-hidden','true');
    btn.append(dot,String(i+1));
    stepper.append(btn);
  });
  const revBtn=document.createElement('button');
  revBtn.type='button';
  revBtn.className='step-item';
  revBtn.dataset.step=String(questions.length);
  revBtn.dataset.state=count===questions.length?'answered':'open';
  if(mode==='one'&&active===questions.length)revBtn.setAttribute('aria-current','step');
  const revDot=document.createElement('span');revDot.className='step-dot';revDot.setAttribute('aria-hidden','true');
  revBtn.append(revDot,'Enviar');
  stepper.append(revBtn);

  const summary=document.querySelector('#answer-summary');summary.replaceChildren();
  data.answers.forEach((a,i)=>{
    const q=questions[i];
    const chosen=answeredChoices(a);
    const stateEl=document.getElementById('state-'+a.id);
    let stateText='';
    if(a.deferred){stateText='Para después';stateEl.dataset.tone='deferred';}
    else if(chosen.length){stateText=chosen.length===1?'Opción '+chosen[0]:'Opciones '+chosen.join(', ');stateEl.dataset.tone='answered';}
    else if(a.note.trim()){stateText='Respondida';stateEl.dataset.tone='answered';}
    else{stateText='Sin responder';stateEl.dataset.tone='';}
    stateEl.textContent=stateText;
    document.querySelector('[data-defer="'+a.id+'"]').setAttribute('aria-pressed',String(a.deferred));

    const li=document.createElement('li');li.className='summary-item';
    const num=document.createElement('span');num.className='sum-num';num.textContent=String(i+1);
    const body=document.createElement('div');
    const title=document.createElement('p');title.className='sum-title';title.textContent=q.title;
    const ans=document.createElement('p');ans.className='sum-ans'+((!chosen.length&&!a.note.trim())?' empty':'');
    ans.textContent=chosen.length?chosen.map(k=>k+'. '+q.options[k]).join('\n'):stateText;
    body.append(title,ans);
    if(a.deferred&&chosen.length){
      const pendingNote=document.createElement('p');pendingNote.className='sum-note';
      pendingNote.textContent='Marcada para después; elección conservada como referencia.';
      body.append(pendingNote);
    }
    if(a.note.trim()){
      const note=document.createElement('p');note.className='sum-note';
      note.textContent=(chosen.length?'Nota: ':'')+a.note.trim();
      body.append(note);
    }
    const editBtn=document.createElement('button');editBtn.type='button';editBtn.className='sum-edit';editBtn.textContent='Editar';
    editBtn.addEventListener('click',()=>showMode(mode,i,true));
    li.append(num,body,editBtn);
    summary.append(li);
  });

  const onReview=mode==='one'&&active===questions.length;
  sections.forEach((section,i)=>{section.hidden=mode==='one'&&i!==active;});
  reviewStage.hidden=mode==='one'&&!onReview;
  focusControls.hidden=mode==='all'||onReview;
  backToQuestions.hidden=mode!=='one'||!onReview;
  document.querySelector('#previous').disabled=active<=0;
  document.querySelector('#next-question').disabled=active>=questions.length;
  nextStepLabel.textContent=active>=questions.length-1?'Revisar y enviar':'Siguiente';
  document.querySelector('#position').textContent=onReview?'Revisar y enviar':(active+1)+' / '+questions.length;
  updateKbdHint();
  const extraFeedback=[];
  if(open)extraFeedback.push(open+' '+(open===1?'decisión':'decisiones')+' para después. Puedes enviar aunque falten respuestas.');
  if(serverRevision>0&&dirty)extraFeedback.push('Hay cambios nuevos sin enviar desde la revisión '+serverRevision+'.');
  document.querySelector('#save-feedback').textContent=extraFeedback.join(' ');
}

const syncEl=document.querySelector('#sync-status'), noticeEl=document.querySelector('#draft-notice');
function notice(text){noticeEl.hidden=!text;noticeEl.firstElementChild.textContent=text||'';}
function sync(state,text){syncEl.textContent=text;syncEl.className='status '+(state==='saved'?'success':state==='offline'||state==='conflict'?'error':'');}
let storageBlocked=false;
function storeDraft(){
  try{
    localStorage.setItem(draftKey,JSON.stringify({...collect(),draftDirty:dirty,baseRevision:serverRevision,draftRevision,pendingId}));
    localStorage.setItem(storageKey+':latest',draftKey);
    draftStatus.textContent='Borrador guardado en este navegador. Pulsa «Enviar» para compartirlo.';
    if(storageBlocked){storageBlocked=false;notice('');}
  }catch{
    storageBlocked=true;
    notice('Este navegador bloquea el almacenamiento local: recargar esta página no conservará el borrador. Usa «Exportar borrador» para no perder lo escrito.');
    draftStatus.textContent='Este navegador no permite guardar el borrador. Guarda en la sesión o descarga una copia.';
  }
}
function scheduleDraft(){sync('local',storageBlocked?'Exporta para conservar los cambios.':'Solo en este navegador hasta que pulses Enviar.');}
function exportDraft(){
  const payload={kind:'grill-draft',draftNamespace:config.draftNamespace,sessionId:config.sessionId,questionnaireHash:config.questionnaireHash,baseRevision:draftRevision,baseSubmission:serverRevision,exportedAt:new Date().toISOString(),data:collect()};
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=config.sessionId+'-borrador.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  message('Borrador exportado. Impórtalo en la página nueva con «Importar borrador».','success');
  showToast('Borrador exportado');
}
document.querySelector('#export-draft').addEventListener('click',()=>{closePop();window.reportQuestions.flush();exportDraft();});
document.querySelector('#import-draft').addEventListener('click',()=>{closePop();document.querySelector('#import-draft-file').click();});
document.querySelector('#import-draft-file').addEventListener('change',async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    if(file.size>2000000)throw new Error('El archivo es demasiado grande.');
    const payload=JSON.parse(await file.text());
    if(!payload||payload.kind!=='grill-draft'||(payload.draftNamespace&&payload.draftNamespace!==config.draftNamespace)||payload.sessionId!==config.sessionId||payload.questionnaireHash!==config.questionnaireHash||!Number.isInteger(payload.baseSubmission))throw new Error('El archivo no es un borrador de este cuestionario.');
    if(payload.baseSubmission<serverRevision)throw new Error('Importación rechazada: ya existe un envío (revisión '+serverRevision+') posterior a este borrador. Los envíos no se sobrescriben.');
    const data=normalize(payload.data);
    if(meaningful(collect())&&!confirm('Importar reemplazará el borrador visible. Exporta antes una copia si quieres conservarlo. ¿Continuar?'))return;
    hydrate(data);change();resumePosition();message('Borrador importado. Revisa antes de enviar.','success');showToast('Borrador importado');
  }catch(error){message(error.message||'No se pudo importar el borrador.','error');showToast('No se pudo importar');}
  finally{event.target.value='';}
});

function change(){
  pendingId=null;copySnapshot=null;
  document.querySelector('#copy-fallback').hidden=true;
  document.querySelector('#copy-status').textContent='';
  edited=true;dirty=true;updatedAt=new Date().toISOString();
  render();storeDraft();scheduleDraft();
  if(statusEl.classList.contains('success'))message('Tienes cambios nuevos. Vuelve a guardar cuando quieras.');
}
document.addEventListener('report-questions-change',change);
form.addEventListener('input',event=>{
  if(event.target.closest('.ask-composer,.report-question-note'))return;
  if(event.target.matches('.inline-write textarea'))autoGrow(event.target);
  const section=event.target.closest('.question');
  if(section)deferred.delete(section.dataset.questionId);
  change();
});
form.addEventListener('click',event=>{
  const button=event.target.closest('button');if(!button)return;
  if(button.dataset.defer){
    const id=button.dataset.defer;
    deferred.has(id)?deferred.delete(id):deferred.add(id);
    change();
    if(deferred.has(id))showToast('Marcada para después');
  }
  if(button.dataset.clear){
    const id=button.dataset.clear;
    form.querySelectorAll('input[name="answer-'+id+'"]').forEach(i=>i.checked=false);
    const noteEl=document.getElementById('note-'+id);
    if(noteEl){noteEl.value='';autoGrow(noteEl);}
    deferred.delete(id);
    change();
    showToast('Pregunta limpiada');
  }
});

function showMode(nextMode,index=active,focus=false,animate=false){
  const prevIndex=active;
  const prevMode=mode;
  mode=nextMode;
  active=Math.min(Math.max(index,0),questions.length);
  const dir=active-prevIndex;
  render();
  if(mode==='one'){
    const target=active===questions.length?reviewStage:sections[active];
    if(animate)animateEntrance(target,prevMode==='one'?dir:0);
    const activePill=stepper.querySelector('[aria-current="step"]');
    if(activePill)activePill.scrollIntoView({behavior:reducedMotion.matches?'instant':'smooth',inline:'center',block:'nearest'});
    if(focus&&target){target.focus({preventScroll:true});}
    if(prevMode==='all')window.scrollTo({top:0,behavior:'instant'});
  }else if(focus||prevMode==='one'){
    const target=active===questions.length?reviewStage:sections[active];
    if(target)requestAnimationFrame(()=>{
      target.scrollIntoView({block:'start',behavior:reducedMotion.matches?'instant':'smooth'});
      if(focus)target.focus({preventScroll:true});
    });
  }
}

document.querySelector('#all-mode').addEventListener('click',()=>showMode('all',active,false,false));
document.querySelector('#one-mode').addEventListener('click',()=>showMode('one',Math.min(active,questions.length),false,true));
stepper.addEventListener('click',event=>{
  const btn=event.target.closest('[data-step]');
  if(btn)showMode('one',Number(btn.dataset.step),false,true);
});
document.querySelector('#previous').addEventListener('click',()=>showMode('one',active-1,false,true));
document.querySelector('#next-question').addEventListener('click',()=>showMode('one',active+1,false,true));
nextStepBtn.addEventListener('click',()=>showMode('one',active+1,false,true));
backToQuestions.addEventListener('click',()=>showMode('one',questions.length-1,false,true));

document.querySelector('#next-open').addEventListener('click',()=>{
  const answers=collect().answers;
  let index=answers.findIndex((a,i)=>i>active&&!answered(a)&&!a.deferred);
  if(index<0)index=answers.findIndex(a=>!answered(a)&&!a.deferred);
  if(index<0)index=answers.findIndex(a=>a.deferred);
  if(index<0){
    message('Todas las preguntas tienen respuesta. Puedes revisarlas y guardar.','success');
    showToast('Todas están respondidas');
    showMode(mode,questions.length,true,true);
    return;
  }
  showMode(mode,index,true,true);
});
document.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',event=>{
  const href=link.getAttribute('href');
  if(href==='#respuestas'){
    if(mode==='one'){event.preventDefault();showMode('one',questions.length,false,true);}
    return;
  }
  const index=questions.findIndex(q=>'#q-'+q.id===href);
  if(index>=0){event.preventDefault();closePop();showMode(mode,index,true,true);}
  else if(href==='#questions'){event.preventDefault();showMode('all',0,true,false);}
}));

toolsBtn.addEventListener('click',event=>{
  event.stopPropagation();
  const open=!toolsPop.classList.contains('is-open');
  toolsPop.classList.toggle('is-open',open);
  toolsBtn.setAttribute('aria-expanded',String(open));
});
document.addEventListener('click',event=>{
  if(!toolsPop.contains(event.target)&&event.target!==toolsBtn)closePop();
});

function asText(data){
  return [
    'Grill with Docs — '+config.title,
    'Cuestionario: '+config.sessionId,
    ...data.answers.map((a,i)=>{
      const chosen=answeredChoices(a);
      const choiceText=chosen.length?chosen.map(k=>k+'. '+a.options[k]).join('\n'):'Sin elección';
      return `${i+1}. ${a.title}\n${a.deferred?'Para después\n':''}${choiceText}${a.note?'\nComentario: '+a.note:''}`;
    }),
    'Notas generales:\n'+data.generalNotes,
    ...(data.questions||[]).map(q=>'Pregunta sobre '+(q.section||q.blockId||'el cuestionario')+'\n'+(q.excerpt?q.excerpt+'\n':'')+q.question)
  ].join('\n\n');
}
document.querySelector('#download').addEventListener('click',()=>{
  closePop();
  const url=URL.createObjectURL(new Blob([JSON.stringify(collect(),null,2)],{type:'application/json;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download=config.sessionId+'-respuestas.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  message('Copia preparada. Puedes importarla aquí para recuperar tus respuestas.','success');
  showToast('Respuestas descargadas');
});

let copySnapshot=null, copyAttempt=0;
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
  }).catch(()=>{
    if(attempt===copyAttempt&&copySnapshot===snapshot){
      document.querySelector('#copy-status').textContent='No se pudo copiar. Selecciona el texto o vuelve a copiar.';
      document.querySelector('#copy-fallback').hidden=false;
      document.querySelector('#copy-text').value=text;
    }
    return false;
  });
}
document.querySelector('#copy').addEventListener('click',()=>{closePop();window.reportQuestions.flush();copyAnswers(structuredClone(collect())).then(ok=>showToast(ok?'Respuestas copiadas':'Revisa el recuadro para copiar'));});
document.querySelector('#retry-copy').addEventListener('click',()=>{if(copySnapshot)copyAnswers(copySnapshot);});
document.querySelector('#copy-text').addEventListener('click',event=>event.target.select());
document.querySelector('#import').addEventListener('click',()=>{closePop();document.querySelector('#import-file').click();});
document.querySelector('#import-file').addEventListener('change',async event=>{
  const file=event.target.files[0];if(!file)return;
  try{
    if(file.size>2000000)throw new Error('El archivo es demasiado grande.');
    const data=normalize(JSON.parse(await file.text()));
    if(meaningful(collect())&&!confirm('Importar reemplazará el borrador visible. Descarga una copia antes si quieres conservarlo. ¿Continuar?'))return;
    hydrate(data);change();message('Respuestas importadas. Revisa el resumen y guarda en la sesión.','success');showToast('Respuestas importadas');
  }catch(error){message(error.message||'No se pudo importar el archivo.','error');}
  finally{event.target.value='';}
});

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
  render();
  sync('saved',dirty?'Recibo: '+saved.receipt+' · revisión '+saved.revision+' (cambios nuevos sin enviar).':'Recibo: '+saved.receipt+' · revisión '+saved.revision+'.');
  message(dirty?'Envío confirmado (recibo '+saved.receipt+'). Los cambios posteriores siguen en este navegador sin enviar.':'Respuestas guardadas. Recibo: '+saved.receipt,'success');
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
  if(send.disabled||event.submitter!==send||reviewStage.hidden)return;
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
    if(reconcile(await getState(answersEndpoint),data))return;
    const response=await fetch(answersEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({expectedRevision,data,draftRevision,submissionId}),signal:AbortSignal.timeout(10000)});
    const result=await response.json();
    if(response.status===409&&reconcile(await getState(answersEndpoint),data))return;
    if(!response.ok){message(result.error||'No se pudo guardar.','error');return;}
    if(result.submissionId!==submissionId||result.revision!==expectedRevision+1)throw new Error();
    acknowledge(result);
    showToast(dirty?'Envío confirmado; tienes cambios nuevos sin enviar':'Respuestas guardadas');
  }catch{
    try{if(reconcile(await getState(answersEndpoint),data))return;}catch{}
    message('No se confirmó el envío. Exporta tu borrador o pulsa Enviar para comprobar el recibo y reintentar.','error');
  }finally{send.disabled=false;send.textContent='Enviar';}
});

const recoveryBox=document.querySelector('#recovery');
function offerRecovery(saved){
  recovery=saved;recoveryBox.hidden=false;
  sync('conflict','Elige qué versión conservar antes de enviar.');
  message('Hay otra versión guardada. Elige cuál conservar.','error');
  recoveryBox.scrollIntoView({block:'center'});
  draftStatus.textContent='Hay una versión guardada diferente. Tu borrador se conserva; elige qué versión continuar.';
}
document.querySelector('#keep-draft').addEventListener('click',()=>{
  if(!recovery)return;
  const draftKind=recovery.kind==='draft';
  if(draftKind)draftRevision=recovery.revision;else serverRevision=recovery.revision;
  pendingId=null;dirty=true;storeDraft();recovery=null;recoveryBox.hidden=true;notice('');scheduleDraft();
  message('Conservamos tu borrador. Al guardar, crearás una nueva versión en la sesión.');
});
document.querySelector('#use-saved').addEventListener('click',()=>{
  if(!recovery)return;
  try{localStorage.setItem(draftKey+':recovery',JSON.stringify(collect()));}catch{message('No se pudo respaldar tu borrador. Descárgalo antes de cambiar de versión.','error');return;}
  if(recovery.kind==='draft')draftRevision=recovery.revision;else serverRevision=recovery.revision;
  hydrate(recovery.data);resumePosition();dirty=recovery.kind==='draft';pendingId=null;storeDraft();recovery=null;recoveryBox.hidden=true;notice('');
  sync('saved',dirty?'Borrador recuperado. Revisa antes de enviar.':'Respuestas recuperadas.');
  document.querySelector('#download-recovery').hidden=false;
  message('Recuperamos las respuestas guardadas. El borrador anterior sigue disponible para descargar.');
});
document.querySelector('#download-recovery').addEventListener('click',()=>{
  closePop();
  try{
    const raw=localStorage.getItem(draftKey+':recovery');if(!raw)return;
    const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    const link=document.createElement('a');link.href=url;link.download=config.sessionId+'-borrador-anterior.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{message('No se pudo recuperar la copia anterior.','error');}
});

// Keyboard-first shortcuts (automatically paused while typing or in popovers/composers)
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&toolsPop.classList.contains('is-open')){
    event.preventDefault();closePop();toolsBtn.focus({preventScroll:true});return;
  }
  const el=document.activeElement;
  const isChoiceInput=el&&el.tagName==='INPUT'&&(el.type==='radio'||el.type==='checkbox');
  const typing=el&&(el.tagName==='TEXTAREA'||el.isContentEditable||(el.tagName==='INPUT'&&!isChoiceInput&&!['button','submit','reset'].includes(el.type)));
  if(typing){
    if(event.key==='Enter'&&(event.metaKey||event.ctrlKey)&&mode==='one'&&active<questions.length&&!el.closest('.ask-composer')){
      event.preventDefault();showMode('one',active+1,false,true);
    }
    return;
  }
  // Never let Enter on a focused radio/checkbox trigger implicit form submission.
  if(event.key==='Enter'&&isChoiceInput){
    event.preventDefault();
    if(mode==='one'&&active<questions.length&&!toolsPop.classList.contains('is-open')&&!document.querySelector('.ask-composer')){
      showMode('one',active+1,false,true);
    }
    return;
  }
  if(event.metaKey||event.ctrlKey||event.altKey)return;
  if(toolsPop.classList.contains('is-open')||document.querySelector('.ask-composer'))return;
  if(mode!=='one')return;

  if(event.key==='ArrowDown'||event.key==='ArrowRight'){
    if(active<questions.length){event.preventDefault();showMode('one',active+1,false,true);}
    return;
  }
  if(event.key==='ArrowUp'||event.key==='ArrowLeft'){
    if(active>0){event.preventDefault();showMode('one',active-1,false,true);}
    return;
  }
  if(event.key==='Enter'&&active<questions.length&&!el?.closest('button,a')){
    event.preventDefault();showMode('one',active+1,false,true);return;
  }
  if(active<questions.length&&event.key.length===1){
    const q=questions[active];
    const matchKey=Object.keys(q.options).find(k=>k.length===1&&k.toUpperCase()===event.key.toUpperCase());
    if(matchKey){
      event.preventDefault();
      const input=form.querySelector(`input[name="answer-${q.id}"][value="${CSS.escape(matchKey)}"]`);
      if(input){
        const row=input.closest('.opt');
        if(row){row.classList.add('is-pressed');setTimeout(()=>row.classList.remove('is-pressed'),120);}
        if(q.multiple)input.checked=!input.checked;
        else input.checked=true;
        deferred.delete(q.id);
        change();
      }
    }
  }
});

function signature(d){return JSON.stringify([d.answers.map(a=>[a.id,a.choice,answeredChoices(a),a.note,a.deferred]),d.generalNotes,d.questions||[]]);}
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
  showMode(mode,first>=0?first:questions.length,false,false);
}
resumePosition();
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
