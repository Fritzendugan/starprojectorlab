'use strict';
(()=>{
 const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
 const scenes=all('.scene'), links=all('[data-jump]'), audio=$('#audio'), seek=$('#seek'), listen=$('#listen'),prev=$('#prev'),next=$('#next'),clock=$('#clock'),now=$('#now'),status=$('#audiostatus');
 const times=scenes.map(el=>+el.dataset.start),total=+seek.max;
 let active=-1, pending=null;
 const fmt=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
 function display(i){
  if(active===i)return;active=i;
  scenes.forEach((p,j)=>p.hidden=j!==i);links.forEach((a,j)=>j===i?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current'));
  prev.disabled=i===0;next.disabled=i===scenes.length-1;now.textContent=`${String(i+1).padStart(2,'0')} / ${links[i].querySelector('span').textContent}`;
  const nav=links[i].parentElement;if(nav.scrollWidth>nav.clientWidth){let n=nav.getBoundingClientRect(),l=links[i].getBoundingClientRect();if(l.left<n.left||l.right>n.right)nav.scrollLeft+=l.left-n.left-8;}
 }
 const cues=JSON.parse($('#cues').textContent),cc=$('#cc'); let captionsOn=true;
 function showCaption(t){const c=cues.find(([a,b])=>a<=t&&b>=t);const box=scenes[active]?.querySelector('.linecap');if(!box)return;box.hidden=!captionsOn||!c;if(c&&box.textContent!==c[2])box.textContent=c[2];}
 cc.addEventListener('click',()=>{captionsOn=!captionsOn;cc.setAttribute('aria-pressed',captionsOn);showCaption(audio.currentTime);});
 function paint(t){seek.value=t;clock.textContent=`${fmt(t)} / ${fmt(total)}`;seek.setAttribute('aria-valuetext',`${fmt(t)} of ${fmt(total)}`);display(Math.max(0,times.findLastIndex(v=>v<=t+.002)));showCaption(t);}
 function jump(t){t=Math.min(total,Math.max(0,t));paint(t);if(audio.readyState>=1){pending=null;audio.currentTime=t}else{pending=t;}}
 function scene(i,hash=true){if(i<0||i>=times.length)return;jump(times[i]);if(hash)history.replaceState(null,'',`#room-${i+1}`);}
 function fromURL(){const m=location.hash.match(/^#room-([1-7])$/);scene(m?+m[1]-1:0,false);}
 function showControl(){listen.innerHTML=audio.paused?`<span aria-hidden="true">▶</span> ${audio.ended?'Replay feature':audio.currentTime>.2?'Resume audio':'Play feature'}`:'<span aria-hidden="true">Ⅱ</span> Pause audio';}
 async function toggle(){if(!audio.paused){audio.pause();return;}try{if(audio.ended)scene(0);await audio.play();status.textContent='';}catch{status.textContent='Audio could not start. Try Play again, use the MP3 link below, or read the transcript.';}showControl();}
 audio.addEventListener('loadedmetadata',()=>{if(pending!==null){const t=pending;pending=null;audio.currentTime=t;}showControl();});audio.addEventListener('timeupdate',()=>{if(pending===null){paint(audio.currentTime);}});
 ['pause','play','ended','seeked'].forEach(evt=>audio.addEventListener(evt,showControl));audio.addEventListener('error',()=>{status.textContent='Audio could not load. The chapter selector and full reading edition are still available.';});
 listen.addEventListener('click',toggle);prev.addEventListener('click',()=>scene(active-1));next.addEventListener('click',()=>scene(active+1));seek.addEventListener('input',()=>jump(+seek.value));links.forEach((a,i)=>a.addEventListener('click',evt=>{if(evt.button!==0||evt.ctrlKey||evt.metaKey||evt.shiftKey||evt.altKey)return;evt.preventDefault();scene(i);}));window.addEventListener('hashchange',fromURL);fromURL();
 const pieces=all('[data-piece]'), result=$('#volley');function bolts(){return(1+Number(pieces[0].getAttribute('aria-pressed')==='true'))*(1+Number(pieces[1].getAttribute('aria-pressed')==='true'));}pieces.forEach(b=>b.addEventListener('click',()=>{b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));result.textContent=`Ready · ${bolts()} ${bolts()===1?'bolt':'bolts'}`;}));$('#cast').addEventListener('click',()=>{const n=bolts();result.textContent=`${'✦ '.repeat(n)}— ${n} ${n===1?'bolt':'bolts'} fired`;result.classList.remove('pop');void result.offsetWidth;result.classList.add('pop');});
})();