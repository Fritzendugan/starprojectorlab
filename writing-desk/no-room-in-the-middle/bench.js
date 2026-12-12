/* A slip has a length, not an address. No data leaves this page. */
'use strict';
(() => {
  const pairs = [
    [[0,1,2,6,8,11],[0,1,6,7,9,11]],
    [[0,1,4,10,12,17],[0,1,8,11,13,17]],
    [[0,1,4,5,11,13,16],[0,1,5,10,12,13,16]],
    [[0,1,2,3,8,11,13,15],[0,1,2,8,10,12,13,15]]
  ];
  const edges = r => r.flatMap((x,i) => r.slice(i+1).map(y => [x,y,y-x]));
  const bag = r => edges(r).map(e=>e[2]).sort((a,b)=>a-b);
  const ends = r => [r[1]-r[0],r.at(-1)-r.at(-2)];
  const same = (a,b) => a.length===b.length && a.every((v,i)=>v===b[i]);
  function read(i, length, reveal) {
    const [a,b] = pairs[i];
    const slips = bag(a), keys = [...new Set(slips)];
    if (!same(slips,bag(b)) || !keys.includes(length)) throw Error('Invalid comparison');
    const rows = [a,b].map((r,j) => {
      const all = edges(r);
      const selected = all.filter(e=>e[2]===length);
      const label = 'AB'[j];
      return {r,all,selected,label,words:label+'  '+selected.map(([x,y])=>`${x}–${y}`).join(', ')};
    });
    const equal = same(ends(a).sort((x,y)=>x-y),ends(b).sort((x,y)=>x-y));
    return {rows,keys,slips,length,reveal,equal,verdict:reveal ?
      `A: ${ends(a).join(' & ')}  ·  B: ${ends(b).join(' & ')}. ${equal?'Still a tie.':'The ends tell them apart.'}` :
      `${slips.length} slips each. The bags match exactly.`};
  }
  // Draw the arches in order of emphasis. Horizontal distances are to scale.
  function diagram(state) {
    const {rows,reveal} = state;
    const line = (p,cls) => `<path d="${p}" class="${cls}"/>`;
    const text = (x,y,t,cls='') => `<text x="${x}" y="${y}" class="${cls}">${t}</text>`;
    const svg = rows.map(({r,all,selected,label},j) => {
      const X = n=>60+612*n/r.at(-1), Y=84+j*136;
      const arc = ([p,q,d],cls) => {
        const x=X(p), y=X(q), h=13+81*d/r.at(-1);
        return line(`M${x} ${Y} C${x} ${Y-h} ${y} ${Y-h} ${y} ${Y}`,cls);
      };
      const lit = new Set(selected.flatMap(e=>e.slice(0,2)));
      let out = text(20,Y+7,label,'letter');
      out += all.map(e=>arc(e,'ghost')).join('');
      out += selected.map(e=>arc(e,'under')).join('')+selected.map(e=>arc(e,'hot')).join('');
      out += line(`M60 ${Y}h612`,'wire');
      for(let n=0; n<=r.at(-1); n++) out+=line(`M${X(n)} ${Y}v6`,'tick');
      for(const n of r) {
        const x=X(n), active=lit.has(n);
        out += `<circle cx="${x}" cy="${Y}" r="${active?8:6}" class="${active?'hit':'pin'}"/>`;
        out += text(x,Y+31,n,active?'number':'');
      }
      if(reveal) for(const [x,y] of [[0,r[1]],[r.at(-2),r.at(-1)]]) {
        out += line(`M${X(x)} ${Y+40}v8H${X(y)}v-8`,'end');
      }
      return `<g class="strip${j}">${out}</g>`;
    }).join('');
    const desc = rows.map(row=>`${row.label}: ${row.r.join(', ')}. Length ${state.length} connects ${row.words.slice(3)}.`).join(' ');
    return `<svg viewBox="0 0 706 275" role="img" aria-label="${desc}">${svg}</svg>`;
  }
  if(typeof module!=='undefined') module.exports = {pairs,edges,bag,ends,read,diagram};
  if(typeof document==='undefined') return;
  const root=document.querySelector('#bench');
  const at=selector=>root.querySelector(selector);
  let i=0, length=6, reveal=false;
  function paint(reset=false) {
    const s=read(i,length,reveal);
    at('.drawing').innerHTML=diagram(s);
    at('.status').textContent=s.verdict;
    const lines = [`Length ${length}`, ...s.rows.map(row=>row.words)];
    at('.trace').replaceChildren(...lines.map(words=>{
      const line = document.createElement('span');
      line.textContent = words;
      return line;
    }));
    at('.count').textContent=`${s.slips.length} slips in each bag`;
    at('.reveal').setAttribute('aria-pressed',String(reveal));
    at('.reveal').textContent=reveal?'Hide end gaps':'Show end gaps';
    root.querySelectorAll('[data-pair]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.pair===i)));
    if(reset) at('.slips').innerHTML=s.keys.map(d=>{
      const n=s.slips.filter(x=>x===d).length;
      return `<button type="button" data-length="${d}" aria-label="Trace length ${d}, ${n} ${n===1?'copy':'copies'}">${d}${n===1?'':`<small>×${n}</small>`}</button>`;
    }).join('');
    root.querySelectorAll('[data-length]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.length===length)));
  }
  root.addEventListener('click',event=>{
    const b=event.target.closest('button'); if(!b) return;
    if(b.hasAttribute('data-pair')) {
      i=+b.dataset.pair; length=[6,5,7,2][i]; paint(true);
    } else {
      if(b.hasAttribute('data-length')) length=+b.dataset.length;
      if(b.classList.contains('reveal')) reveal=!reveal;
      paint();
    }
  });
  paint(true);
  root.classList.add('ready');
})();
