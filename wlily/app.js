const data = JSON.parse(document.querySelector('#collection-data').textContent);
const entries = data.characters;
const $ = (selector) => document.querySelector(selector);
const fmt = (n) => n >= 1e6 ? `${(n / 1e6).toFixed(2)} MB` : `${(n / 1e3).toFixed(1)} kB`;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let viewer = null, viewerPromise = null, selected = null, selectionToken = 0;
let rotate = false, wireframe = false, grid = false;
let initError = null;
let cameraView = 'front';
const diagnostic = {selected: null, status:'initializing', error:null, loads:[]};

function status({state, message, id}) {
  diagnostic.status = state;
  if (state === 'error') diagnostic.error = message;
  $('#stage').dataset.state = state;
  $('#viewer-status').textContent = message;
  $('#stage-fallback').hidden = state === 'ready';
  $('#retry').hidden = state !== 'error';
  document.querySelectorAll('[data-viewer-control]').forEach((e) => { e.disabled = state !== 'ready'; });
  if (state === 'ready') diagnostic.error = null;
}
function expressions(list) {
  const selector = $('#expression');
  selector.replaceChildren(new Option('Neutral / reset',''));
  list.forEach(({name, preset}) => selector.add(new Option(name + (preset && preset !== 'unknown' && preset.toLowerCase() !== name.toLowerCase() ? ` · ${preset}` : ''), name)));
  selector.value = '';
  $('#expression-weight').value = '1';
  $('#expression-value').textContent = '100%';
}
async function getViewer() {
  if (viewer) return viewer;
  if (!viewerPromise) {
    viewerPromise = import('./viewer.js').then(({createViewer}) => createViewer($('#canvas-mount'), {onStatus:status, onExpressions:expressions})).then((v) => {
      viewer = v; initError = null;
      v.setBackground($('#background').value);
      return v;
    }).catch((e) => {initError = e; viewerPromise = null; throw e;});
  }
  return viewerPromise;
}
function populate(entry) {
  const m = entry.models[0];
  $('#character-name').textContent = entry.display_name;
  $('#character-file').textContent = entry.archive_name;
  $('#character-caption').textContent = entry.caption;
  $('#stage-position').textContent = `${String(entries.indexOf(entry)+1).padStart(2,'0')} / ${entries.length} · ${entry.display_name}`;
  $('#stage-fallback').src = entry.thumbnail;
  $('#stage-fallback').alt = `${entry.alt} — source preview while the 3D model loads`;
  $('#canvas-mount').setAttribute('aria-label', `${entry.display_name}, interactive 3D character. Drag to orbit, scroll to zoom. Keyboard arrow keys turn, plus and minus zoom, Home resets.`);
  $('#model-stats').innerHTML = [['Triangles',m.stats.triangles.toLocaleString()],['Meshes',m.stats.mesh_count],['Textures',m.stats.texture_count],['VRM',fmt(m.bytes)]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('#zip-download').href = entry.archive;
  $('#zip-download').textContent = `Original ZIP · ${fmt(entry.archive_source.bytes)} ↓`;
  $('#vrm-download').href = m.file;
  $('#vrm-download').download = m.source_member.split('/').at(-1);
  const blend = entry.members.find((f)=> f.path.toLowerCase().endsWith('.blend'));
  $('#blend-download').href = blend.file;
  $('#blend-download').download = blend.path.split('/').at(-1);
  $('#license-summary').innerHTML = m.meta.licenseName === 'CC0' ? 'Embedded licence: <strong>CC0</strong>. <a href="#sources">Read the source trail ↓</a>' : 'Embedded licence: <strong>Other</strong>, with a permissive VRoid URL. OpenGameArt labels the collection CC0. <a href="#story">See the distinction ↓</a>';
  $('#character-note').textContent = entry.notes.join(' ');
  $('#character-note').hidden = entry.notes.length === 0;
  $('#name-basis').textContent = `${entry.display_name}: ${entry.name_basis}`;
  const boothRecord = document.getElementById('files-'+entry.id).querySelector('details');
  $('#booth-context').replaceChildren(...[...boothRecord.children].filter(n=>n.tagName!=='SUMMARY').map(n=>n.cloneNode(true)));
  $('#selected-files').innerHTML = '<table class="file-table"><thead><tr><th>Original member / download</th><th>Size</th></tr></thead><tbody>' + entry.members.map((f)=>`<tr><td><a href="${esc(f.file)}" download>${esc(f.path)}</a></td><td>${fmt(f.bytes)}</td></tr>`).join('') + '</tbody></table>';
  $('#archive-hash').textContent = `Original ZIP SHA-256: ${entry.archive_source.sha256}`;
  $('#source-images').innerHTML = entry.members.filter((f)=>f.path.toLowerCase().endsWith('.png')).map((f)=>`<figure><a href="${esc(f.file)}" target="_blank" rel="noopener"><img src="${esc(f.file)}" alt="Original image asset ${esc(f.path)}" loading="lazy"></a><figcaption>${esc(f.path.split('/').at(-1))}${f.dimensions ? `<br>${f.dimensions.join(' × ')} px` : ''}</figcaption></figure>`).join('');
  $('#raw-meta').textContent = JSON.stringify(m.meta,null,2);
  $('#tech-meta').textContent = JSON.stringify({source_member:m.source_member,sha256:m.sha256,vrm_version:m.vrm_version,asset:m.gltf_asset,stats:m.stats,extensions_used:m.extensions_used,blendshape_groups:m.blendshape_groups},null,2);
  document.querySelectorAll('[data-character]').forEach((card)=>card.classList.toggle('selected',card.dataset.character === entry.id));
  document.querySelectorAll('[data-select]').forEach((a)=>{if(a.dataset.select===entry.id)a.setAttribute('aria-current','true');else a.removeAttribute('aria-current');});
}
async function select(id, {updateHash=true,scroll=false}={}) {
  const entry = entries.find((e)=>e.id === id);
  if (!entry) return false;
  const token = ++selectionToken;
  selected = entry; diagnostic.selected = entry.id;
  populate(entry); expressions([]);
  if(updateHash) history.replaceState(null,'',`#${encodeURIComponent(entry.id)}`);
  if(scroll) $('#viewer').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
  status({state:'loading',message:`Loading ${entry.display_name} · ${fmt(entry.models[0].bytes)}…`});
  try {
    const v = await getViewer();
    if(token !== selectionToken) return false;
    const result = await v.loadModel(entry.models[0]);
    if(token !== selectionToken) return false;
    v.setRotate(rotate); v.setWireframe(wireframe); v.setGrid(grid); cameraView = 'front';
    diagnostic.loads.push({id:entry.id,status:'ready'});
    status({state:'ready',message:`${entry.display_name} · ready to explore`});
    return result ?? true;
  } catch(e) {
    if(token !== selectionToken) return false;
    console.error('Character viewer:',e);
    diagnostic.loads.push({id:entry.id,status:'error',message:e.message});
    status({state:'error',message:`3D unavailable: ${e.message}. Source images and downloads still work.`});
    return false;
  }
}
function toggle(id, current, setter) {
  const value = !current;
  $('#'+id).setAttribute('aria-pressed',String(value));
  viewer?.[setter](value);
  return value;
}
document.querySelectorAll('[data-select]').forEach((link)=>link.addEventListener('click',(event)=>{event.preventDefault();select(link.dataset.select,{scroll:true});}));
$('#previous').addEventListener('click',()=>select(entries[(entries.indexOf(selected)-1+entries.length)%entries.length].id));
$('#next').addEventListener('click',()=>select(entries[(entries.indexOf(selected)+1)%entries.length].id));
function resetView() { viewer?.reset(); cameraView='front'; rotate=false; $('#rotate').setAttribute('aria-pressed','false'); $('#expression').value=''; $('#expression-weight').value='1'; $('#expression-value').textContent='100%'; }
$('#reset').addEventListener('click',resetView);
$('#front').addEventListener('click',()=>{viewer?.setView('front');cameraView='front';});
$('#back').addEventListener('click',()=>{viewer?.setView('back');cameraView='back';});
$('#rotate').addEventListener('click',()=>{rotate=toggle('rotate',rotate,'setRotate');});
$('#wireframe').addEventListener('click',()=>{wireframe=toggle('wireframe',wireframe,'setWireframe');});
$('#grid').addEventListener('click',()=>{grid=toggle('grid',grid,'setGrid');});
$('#background').addEventListener('input',(e)=>viewer?.setBackground(e.target.value));
$('#retry').addEventListener('click',()=>select(selected.id));
function setExpression() {
  if(!viewer) return;
  viewer.clearExpressions();
  if($('#expression').value) viewer.setExpression($('#expression').value,Number($('#expression-weight').value));
  $('#expression-value').textContent = `${Math.round(Number($('#expression-weight').value)*100)}%`;
}
$('#expression').addEventListener('change',setExpression);
$('#expression-weight').addEventListener('input',setExpression);
$('#snapshot').addEventListener('click',()=>{
  try { const a = document.createElement('a'); a.href = viewer.screenshot(); a.download=`wlily-${selected.id}-viewer.png`;a.click(); }
  catch(e) { $('#viewer-status').textContent=`Could not save the PNG: ${e.message}`; }
});
$('#canvas-mount').addEventListener('keydown',(e)=>{
  if(!viewer) return;
  const views=['front','right','back','left'];
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','_','Home'].includes(e.key)) e.preventDefault();
  if(e.key==='ArrowRight'||e.key==='ArrowLeft') {cameraView=views[(views.indexOf(cameraView)+(e.key==='ArrowRight'?1:3))%4];viewer.setView(cameraView);}
  if(e.key==='+'||e.key==='='||e.key==='ArrowUp')viewer.zoom(1.18);
  if(e.key==='-'||e.key==='_'||e.key==='ArrowDown')viewer.zoom(.85);
  if(e.key==='Home')resetView();
});
const dialog=$('#photo-dialog');
$('#view-photo').addEventListener('click',()=>{
  $('#photo-title').textContent=`${selected.display_name} · original preview`;
  $('#photo-image').src=selected.preview;$('#photo-image').alt=selected.alt;
  $('#photo-caption').textContent=`${selected.preview_dimensions.join(' × ')} px · BOOTH preview preserved by hecko on OpenGameArt. Image is unchanged.`;
  dialog.showModal();
});
$('#close-photo').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',(e)=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
function filter() {
  const q=$('#search').value.trim().toLocaleLowerCase();let count=0;
  entries.forEach((entry)=>{
    const match=[entry.id,entry.display_name,entry.caption,entry.alt,...entry.formats].join(' ').toLocaleLowerCase().includes(q);
    document.getElementById('card-'+entry.id).hidden=!match;if(match)count++;
  });
  $('#result-count').textContent=`${count} / ${entries.length}`;
  $('#empty-state').hidden=count!==0;
}
$('#search').addEventListener('input',filter);
function clearSearch(){ $('#search').value='';filter();$('#search').focus(); }
$('#clear-search').addEventListener('click',clearSearch);
$('#reset-search').addEventListener('click',clearSearch);
function hashId(){try{return decodeURIComponent(location.hash.slice(1));}catch{return '';}}
window.addEventListener('hashchange',()=>{const id=hashId();if(entries.some(e=>e.id===id)&&selected?.id!==id)select(id,{updateHash:false});});
window.archiveApp={select,get viewer(){return viewer;},get state(){return {...diagnostic,viewer:viewer?.getState()??null};},entries};
const initial=entries.some(e=>e.id===hashId())?hashId():'djkst';
select(initial,{updateHash:false});
