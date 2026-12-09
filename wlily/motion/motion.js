const $ = (q) => document.querySelector(q);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let viewer=null, viewerPromise=null, characters=[], selected=null, generation=0, wireframe=false;
let clipName='Walk_Loop', cameraView='front';
const state={status:'loading',selected:null,error:null};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const friendly={Idle_Loop:'Idle',Walk_Loop:'Walk',Jog_Fwd_Loop:'Jog',Sprint_Loop:'Sprint',Dance_Loop:'Dance'};
function status(info) {
  state.status=info.state;state.error=info.state==='error'?info.message:null;
  $('#stage').dataset.state=info.state;
  $('#status').textContent=info.message;
  $('#fallback').hidden=info.state==='ready';
  $('#retry').hidden=info.state!=='error';
  document.querySelectorAll('[data-control]').forEach(e=>e.disabled=info.state!=='ready');
}
function animationOptions(list) {
  $('#clip').replaceChildren();
  list.forEach(a=>$('#clip').add(new Option(`${friendly[a.name] || a.name} · ${a.duration.toFixed(2)} s`,a.name)));
  if(list.some(a=>a.name===clipName))$('#clip').value=clipName;
  else if(list.length)clipName=$('#clip').value=list[0].name;
}
async function getViewer(){
  if(viewer)return viewer;
  if(!viewerPromise)viewerPromise=import('./animation-viewer.js').then(({createViewer})=>createViewer($('#canvas-mount'),{onStatus:status,onAnimations:animationOptions})).then(v=>{viewer=v;v.setBackground('#211b2c');return v;}).catch(e=>{viewerPromise=null;throw e;});
  return viewerPromise;
}
function refreshClock(){
  if(!viewer||document.hidden)return;
  const a=viewer.getState().animation;
  if(!a)return;
  const time=Number(a.time)||0,duration=Number(a.duration)||0;
  if(document.activeElement!==$('#timeline'))$('#timeline').value=time;
  $('#timeline').max=duration||1;
  $('#clock').textContent=`${time.toFixed(2)} / ${duration.toFixed(2)} s`;
  $('#play-state').textContent=a.name?`${a.playing?'Playing':'Paused'} · ${friendly[a.name]||a.name} · ${Number(a.speed??1).toFixed(2)}×`:'Original pose · no animation applied';
  $('#play').classList.toggle('active',Boolean(a.playing));
}
async function select(id,{updateHash=true,play=!reduced.matches}={}){
  const e=characters.find(e=>e.id===id);if(!e)return false;
  selected=e;state.selected=id;const token=++generation;
  $('#character').value=id;$('#character-name').textContent=e.display_name;$('#selected-label').textContent=e.display_name;
  $('#original-link').href='../#'+encodeURIComponent(id);$('#original-download').href=e.original;
  $('#model-download').href=e.model.file;$('#model-download').download=id+'-quaternius-demo.glb';
  $('#fallback').src=e.preview;$('#fallback').alt=e.display_name+' original preview while the model loads';
  const warnings=[];
  if(e.missing_godot_required?.length)warnings.push('Original rig has no mapped shoulder bones. A shared Godot animation library needs per-target review; the baked demo is a separate route.');
  if(id==='dona')warnings.push('The authored hips mapping is Armature; it has not been silently renamed.');
  if(e.visual_caveat)warnings.push(e.visual_caveat);
  $('#model-warning').hidden=!warnings.length;$('#model-warning').textContent=warnings.join(' ');
  document.querySelectorAll('[data-character]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.character===id)));
  if(updateHash)history.replaceState(null,'','#'+encodeURIComponent(id));
  status({state:'loading',message:`Loading ${e.display_name} and its baked clips…`});
  try{
    const v=await getViewer();if(token!==generation)return false;
    await v.loadModel(e.model);if(token!==generation)return false;
    animationOptions(v.getAnimations());
    v.setWireframe(wireframe);v.setAnimationSpeed(Number($('#speed').value));cameraView='front';
    if(play)v.playAnimation(clipName);
    status({state:'ready',message:`${e.display_name} · five real source motions`});refreshClock();
    return true;
  }catch(e){if(token!==generation)return false;console.error(e);status({state:'error',message:`Could not load 3D: ${e.message}. Downloads and the guide still work.`});return false;}
}
$('#play').addEventListener('click',()=>{viewer?.playAnimation(clipName);refreshClock();});
$('#pause').addEventListener('click',()=>{viewer?.pauseAnimation();refreshClock();});
$('#original-pose').addEventListener('click',()=>{viewer?.stopAnimation();refreshClock();});
$('#clip').addEventListener('change',()=>{clipName=$('#clip').value;viewer?.playAnimation(clipName);refreshClock();});
$('#speed').addEventListener('change',()=>{viewer?.setAnimationSpeed(Number($('#speed').value));refreshClock();});
$('#timeline').addEventListener('input',()=>{if(!viewer)return;if(!viewer.getState().animation?.name)viewer.playAnimation(clipName);viewer.pauseAnimation();viewer.setAnimationTime(Number($('#timeline').value));refreshClock();});
$('#timeline').addEventListener('change',()=>$('#timeline').blur());
$('#camera-reset').addEventListener('click',()=>{viewer?.setView('front');cameraView='front';});
$('#wireframe').addEventListener('click',()=>{wireframe=!wireframe;viewer?.setWireframe(wireframe);$('#wireframe').setAttribute('aria-pressed',String(wireframe));});
$('#character').addEventListener('change',()=>select($('#character').value));
$('#retry').addEventListener('click',()=>select(selected.id));
$('#snapshot').addEventListener('click',()=>{try{const a=document.createElement('a');a.href=viewer.screenshot();a.download=`${selected.id}-${clipName}.png`;a.click();}catch(e){$('#status').textContent=e.message;}});
$('#canvas-mount').addEventListener('keydown',e=>{
  if(!viewer)return;const views=['front','right','back','left'];
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home',' '].includes(e.key))e.preventDefault();
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){cameraView=views[(views.indexOf(cameraView)+(e.key==='ArrowRight'?1:3))%4];viewer.setView(cameraView);}
  if(['+','=','ArrowUp'].includes(e.key))viewer.zoom(1.18);
  if(['-','ArrowDown'].includes(e.key))viewer.zoom(.85);
  if(e.key==='Home'){viewer.setView('front');cameraView='front';}
  if(e.key===' '){if(viewer.getState().animation?.playing)viewer.pauseAnimation();else viewer.playAnimation(clipName);refreshClock();}
});
window.motionDemo={select,get viewer(){return viewer;},get state(){return {...state,clip:clipName,viewer:viewer?.getState()??null};},get characters(){return characters;}};
try{
  const response=await fetch('./data/characters.json');if(!response.ok)throw new Error('Character manifest '+response.status);
  characters=(await response.json()).characters;
  characters.forEach(e=>$('#character').add(new Option(e.display_name+' · '+e.id,e.id)));
  $('#character-picks').innerHTML=characters.map(e=>`<button type="button" data-character="${esc(e.id)}" aria-pressed="false" aria-label="Animate ${esc(e.display_name)}"><img src="${esc(e.preview)}" alt="" loading="lazy"><span>${esc(e.display_name)}</span></button>`).join('');
  document.querySelectorAll('[data-character]').forEach(b=>b.addEventListener('click',()=>select(b.dataset.character)));
  const hash=decodeURIComponent(location.hash.slice(1));
  await select(characters.some(e=>e.id===hash)?hash:'djkst',{updateHash:false});
  setInterval(refreshClock,150);
}catch(e){status({state:'error',message:`Cannot start the demonstration: ${e.message}. The guide and original archive remain available.`});}
