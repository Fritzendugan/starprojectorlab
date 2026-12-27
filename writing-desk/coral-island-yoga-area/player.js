'use strict';
// Each engraved measure contains its bounding box and [MIDI onset, notehead centre] pairs.
// The final arpeggio has one written column; cue it at the first (bottom) note.
function makeTimeline(data, duration) {
  if (!data.length || data[0][4][0][0] !== 0) throw Error('Missing opening');
  const bars = [], hits = [];
  for (const [x,y,w,h,columns] of data) {
    const bar = {i:bars.length,x,y,w,h,start:columns[0][0]};
    if (bars.length) bars.at(-1).end = bar.start;
    bars.push(bar);
    for (const [time,cx] of columns) {
      if (!Number.isFinite(time) || time >= duration || time <= (hits.at(-1)?.time ?? -1) || !(cx >= x && cx < x+w)) throw Error('Invalid column');
      hits.push({time,cx,bar,id:hits.length});
    }
  }
  bars.at(-1).end = duration;
  function at(t) {
    let l=0, r=hits.length;
    while (r-l>1) {
      const m=(l+r)>>1;
      if (hits[m].time <= t) l=m; else r=m;
    }
    const hit=hits[l], next=hits[l+1], b=hit.bar;
    // Travel between engraved anchors, not in constant pixels per second.
    const target=next?.bar===b ? next.cx : b.x+b.w-10;
    const fraction=Math.max(0,Math.min(1,(t-hit.time)/((next?.time ?? duration)-hit.time)));
    return {hit,x:hit.cx+(target-hit.cx)*fraction};
  }
  return {bars,hits,at};
}
function position(offset, elapsed, loop, duration) {
  const t=offset+Math.max(0,elapsed);
  if (loop && t>=loop.end) return loop.start+(t-loop.start)%(loop.end-loop.start);
  return Math.min(duration,t);
}
if (typeof document==='undefined') module.exports={makeTimeline,position};
else loadScore();

async function loadScore() {
  const sheet=document.getElementById('sheet');
  try {
    const request=await fetch('score.svg');
    if(!request.ok) throw Error('Sheet unavailable');
    const svg=new DOMParser().parseFromString(await request.text(),'image/svg+xml').documentElement;
    if (svg.localName!=='svg') throw Error('Invalid score');
    const duration=3253279/44100;
    const timeline=makeTimeline(JSON.parse(svg.dataset.bars),duration);
    for(const hit of timeline.hits) {
      hit.notes=svg.querySelectorAll(`[data-hit="${hit.id}"]`);
      if(!hit.notes.length) throw Error('Missing notes');
    }
    sheet.replaceChildren(svg);
    setup(sheet,svg,timeline,duration);
  } catch (e) {
    console.warn(e);
    const help=document.createElement('p');
    help.textContent='Couldn’t load the interactive score. Refresh to try again, or use the PDF and MIDI above.';
    sheet.parentElement.before(help);
  }
}
function setup(sheet,svg,{bars,at},duration) {
  const $=id=>document.getElementById(id);
  const play=$('play'), seek=$('seek'), paper=$('paper'), deck=$('player'), volume=$('volume');
  const loop=$('loop'), follow=$('follow'), zoom=$('zoom'), message=$('message');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const view=svg.viewBox.baseVal;
  const pcX=x=>`${(x-view.x)/view.width*100}%`, pcY=y=>`${(y-view.y)/view.height*100}%`;
  const needle=document.createElement('div'); needle.id='needle'; sheet.append(needle);
  const fmt=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
  let selected=null, current=null, frame=0, offset=0, playing=false, waiting=false;
  let audio, master, startTime, repeat=null, sources=[], buffers=null, choice=0, muted=false;
  const modes=[$('solo'),$('overlay')];
  for (const b of bars) {
    const btn=document.createElement('button');
    btn.className='measure'; btn.title=`Go to bar ${b.i+1}`; btn.setAttribute('aria-label',btn.title);
    Object.assign(btn.style,{left:pcX(b.x),top:pcY(b.y-40),width:`${100*b.w/view.width}%`,height:`${100*(b.h+80)/view.height}%`});
    btn.onclick=()=>cue(b.start);
    sheet.append(btn); b.button=btn;
  }
  // Both versions have the same frame zero and length. Start them on one audio
  // clock and crossfade, so the original never drifts while the tab is hidden.
  function now() {return playing ? position(offset,audio.currentTime-startTime,repeat,duration) : offset;}
  function stopNodes() {
    cancelAnimationFrame(frame);
    if (!sources.length) return;
    const t=audio.currentTime;
    for (const {node,gain} of sources) {
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0,t,.003);
      node.stop(t+.018);
    }
    sources=[];
  }
  function sound() {
    stopNodes();
    repeat=loop.checked ? at(offset).hit.bar : null;
    startTime=audio.currentTime+.012;
    sources=buffers.map((buffer,i)=>{
      const node=audio.createBufferSource(),gain=audio.createGain();
      node.buffer=buffer;
      if(repeat) { node.loop=true; node.loopStart=repeat.start; node.loopEnd=repeat.end; }
      gain.gain.value=i===choice ? 1 : 0;
      node.connect(gain).connect(master); node.start(startTime,offset);
      return {node,gain};
    });
    frame=requestAnimationFrame(tick);
  }
  function playState() {
    const on=playing || waiting;
    play.querySelector('span').textContent=waiting?'Cancel':playing?'Pause':offset>=duration?'Replay':'Play';
    play.querySelector('path').setAttribute('d',on?'M4 3h4v14H4zm8 0h4v14h-4z':'M5 2.4v15.2L17 10Z');
  }
  let load=null, version=0;
  async function toggle() {
    const request=++version;
    if (playing || waiting) {
      offset=now(); playing=waiting=false; stopNodes(); message.textContent=''; draw(offset); playState(); return;
    }
    if(offset>=duration) cue(0);
    waiting=true; playState();
    try {
      if(!audio) {
        audio=new (window.AudioContext||window.webkitAudioContext)();
        master=audio.createGain(); master.connect(audio.destination); setVolume();
      }
      const ready=audio.resume();
      if(!buffers) message.textContent='Loading piano and recording…';
      load??=Promise.all(['piano.mp3','together.mp3'].map(async name=>{
        const response=await fetch(name); if(!response.ok) throw Error(name);
        const buffer=await audio.decodeAudioData(await response.arrayBuffer());
        if(Math.abs(buffer.duration-duration)>.1) throw Error('Incomplete audio');
        return buffer;
      }));
      const [decoded]=await Promise.all([load,ready]);
      if(request!==version) return;
      buffers=decoded; waiting=false; playing=true; message.textContent='';
      playState(); draw(offset,true); sound();
    } catch (e) {
      if(request!==version) return;
      load=null; playing=waiting=false;stopNodes();playState();
      message.textContent='The audio didn’t load. Press Play to retry, or download the MIDI.';
    }
  }
  function cue(t) {
    offset=Math.max(0,Math.min(duration,t));
    if(offset>=duration) { playing=false; stopNodes(); }
    draw(offset,true); playState(); if(playing) sound();
  }
  function tick() {
    const t=now(); draw(t);
    if(t>=duration) {offset=duration; playing=false; stopNodes(); playState();}
    else frame=requestAnimationFrame(tick);
  }
  function keepVisible(b,x,jump) {
    const rect=b.button.getBoundingClientRect(), head=deck.getBoundingClientRect();
    const margin=getComputedStyle(deck).position==='sticky' ? head.height+12 : 6;
    const spare=innerHeight-margin-rect.height;
    const behavior=jump||reduced.matches?'instant':'smooth';
    if(rect.top<margin-2 || rect.bottom>innerHeight-18) {
      const space=Math.max(0,Math.min(90,spare*.24));
      window.scrollBy({top:rect.top-margin-space,behavior});
    }
    const width=paper.clientWidth;
    if (sheet.clientWidth<=width) return;
    const scale=sheet.clientWidth/view.width;
    const cursor=(x-view.x)*scale;
    const left=cursor-paper.scrollLeft;
    // Include the final barline and right margin even on a long held chord.
    const lastOnLine=bars[b.i+1]?.y !== b.y;
    if(lastOnLine && sheet.clientWidth-cursor < width-26) {
      if (paper.scrollLeft+width < sheet.clientWidth-1) {
        paper.scrollTo({left:sheet.clientWidth,behavior:jump || left>width ? 'instant' : behavior});
      }
      return;
    }
    if(jump || left<width*.12 || left>width*.72) {
      paper.scrollTo({left:Math.max(0,cursor-width*.31),behavior:jump || left<0 ? 'instant' : behavior});
    }
  }
  function draw(t,jump=false) {
    const {hit,x}=at(t), b=hit.bar;
    const changed=current!==hit;
    if(selected!==b) {
      selected?.button.removeAttribute('aria-current'); selected=b; b.button.setAttribute('aria-current','true');
      $('bar').textContent=`Bar ${b.i+1} / ${bars.length}`;
      needle.style.top=pcY(b.y-8); needle.style.height=`${100*(b.h+36)/view.height}%`;
    }
    if(changed) {
      current?.notes.forEach(n=>n.classList.remove('sounding'));
      current=hit; current.notes.forEach(n=>n.classList.add('sounding'));
    }
    const point=reduced.matches?hit.cx:x;
    needle.style.left=pcX(point-22);
    seek.value=t; seek.style.setProperty('--fill',`${100*t/duration}%`);
    const text=fmt(t===duration?Math.round(duration):t);
    if($('clock').textContent!==text || changed) {
      $('clock').textContent=text; seek.setAttribute('aria-valuetext',`${text}, bar ${b.i+1} of ${bars.length}`);
    }
    if(follow.checked && (jump || (changed && playing))) keepVisible(b,point,jump);
  }
  function setVolume() {
    const level=muted?0:Number(volume.value)/100;
    if(master) master.gain.setTargetAtTime(level,audio.currentTime,.01);
    volume.style.setProperty('--fill',`${volume.value}%`);
    $('mute').classList.toggle('muted',level===0);
    $('mute').title=level===0?'Unmute':'Mute'; $('mute').setAttribute('aria-label',$('mute').title);
  }
  modes.forEach((button,i)=>button.onclick=()=>{
    choice=i; modes.forEach((m,j)=>m.setAttribute('aria-pressed',String(j===i)));
    sources.forEach(({gain},j)=>gain.gain.setTargetAtTime(j===choice?1:0,audio.currentTime,.016));
  });
  volume.oninput=()=>{muted=false;setVolume();};
  $('mute').onclick=()=>{if(!Number(volume.value)) {volume.value=80;muted=false;} else muted=!muted;setVolume();};
  $('reset').onclick=()=>cue(0); play.onclick=toggle;
  seek.max=duration; seek.step='0.01'; seek.oninput=()=>cue(Number(seek.value));
  loop.onchange=()=>{if(playing) cue(now());else if(loop.checked && offset>=duration) cue(selected.start);};
  follow.onchange=()=>draw(now(),true);
  function enlarge(on) {
    paper.classList.toggle('large',on);
    zoom.textContent=on?'Fit page':'Enlarge';
  }
  zoom.onclick=()=>{enlarge(!paper.classList.contains('large'));draw(now(),true);};
  window.addEventListener('resize',()=>{if(playing) draw(now(),true);});
  document.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,button,a,select,textarea')) return;
    if(e.code==='Space') {e.preventDefault();if(!e.repeat)toggle();}
    if(e.key==='ArrowRight'||e.key==='ArrowLeft') {
      e.preventDefault(); const i=selected.i+(e.key==='ArrowRight'?1:-1);
      if(bars[i]) cue(bars[i].start);
    }
  });
  document.addEventListener('visibilitychange',()=>{if(!document.hidden && playing)draw(now(),true);});
  window.addEventListener('pagehide',()=>{if(playing || waiting) toggle();});
  enlarge(innerWidth<760); deck.hidden=false; draw(0); setVolume();
}
