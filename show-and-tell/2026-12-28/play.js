(() => {
  'use strict';
  const id = name => document.getElementById(name);
  const reader = id('reader'), rows = [...reader.querySelectorAll('.turn')];
  const query = id('find'), choose = id('voice');
  const fold = x => x.toLowerCase().replace(/[’‘]/g, "'").trim().replace(/\s+/g, ' ');
  const data = rows.map(row => [row.querySelector('.spk').textContent, fold(row.querySelector('.say').lastChild.textContent)]);
  for (const who of [...new Set(data.map(d => d[0]))].sort()) choose.add(new Option(who, who));
  function filter() {
    let hits = 0;
    const match = fold(query.value);
    rows.forEach((row, i) => {
      const [who, words] = data[i];
      row.hidden = !!((choose.value && who !== choose.value) || (match && !words.includes(match)));
      if (!row.hidden) ++hits;
    });
    id('results').textContent = `${hits} of ${rows.length} turns`;
    id('empty').hidden = hits > 0;
    reader.scrollTop = 0;
  }
  query.addEventListener('input', filter);
  choose.addEventListener('change', filter);
  id('clear').addEventListener('click', () => {query.value = ''; choose.value = ''; filter(); query.focus();});
  filter(); id('filters').hidden = false;
  const vid = id('film'), still = id('loupe'), stepper = id('position'), play = id('play');
  let frame = 0, tick = 0, playing = false, version = 0;
  function show(n) {
    frame = Math.max(0, Math.min(47, Math.floor(n)));
    stepper.value = frame;
    still.style.backgroundPosition = `${(frame % 8) * 100 / 7}% ${Math.floor(frame / 8) * 20}%`;
    const stamp = (frame / 24).toFixed(3);
    const title = `Frame ${frame + 1} / 48`;
    id('frame').value = title; id('elapsed').textContent = `${stamp} s`;
    const description = frame >= 35 && frame <= 37 ? 'Code 4 D G E Z in white on dark blue.' : 'Plain dark blue.';
    still.setAttribute('aria-label', description);
    stepper.setAttribute('aria-valuetext', `${title}, ${stamp} seconds. ${description}`);
    id('back').disabled = frame === 0; id('forward').disabled = frame === 47;
  }
  function inspect(n) {
    version++; playing = false; cancelAnimationFrame(tick);
    vid.pause(); vid.hidden = true; still.hidden = false;
    play.textContent = 'Play from start'; show(n);
  }
  function readClock() {
    if (!playing) return;
    show(vid.currentTime * 24);
    tick = requestAnimationFrame(readClock);
  }
  play.addEventListener('click', async () => {
    if (playing) {inspect(vid.currentTime * 24); return;}
    const session = ++version;
    id('video-error').hidden = true; vid.hidden = false; still.hidden = true;
    playing = true; play.textContent = 'Pause'; vid.currentTime = 0; show(0);
    try {await vid.play(); if (version === session) readClock();}
    catch {if (session === version) {inspect(0); id('video-error').hidden = false;}}
  });
  vid.addEventListener('ended', () => {if (playing) inspect(47);});
  vid.addEventListener('pause', () => {if (playing) inspect(vid.currentTime * 24);});
  id('back').addEventListener('click', () => inspect(frame - 1));
  id('forward').addEventListener('click', () => inspect(frame + 1));
  id('sample').addEventListener('click', () => {inspect(36); stepper.focus({preventScroll:true});id('scope').scrollIntoView({block:'nearest'});});
  stepper.addEventListener('input', () => inspect(Number(stepper.value)));
  document.addEventListener('visibilitychange', () => {if (playing && document.hidden) inspect(vid.currentTime * 24);});
  vid.controls = false; vid.volume = 0.45;
  inspect(0); id('transport').hidden = false; id('sample').hidden = false; document.querySelector('.use-slider').hidden = false;
})();
