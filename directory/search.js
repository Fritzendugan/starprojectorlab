/* Filter the links already in the HTML. No second dataset or network fetch. */
(() => {
  'use strict';
  const form = document.getElementById('directory-search');
  const query = document.getElementById('query');
  const category = document.getElementById('category');
  const rows = [...document.querySelectorAll('.directory-item')];
  const groups = [...document.querySelectorAll('.directory-group')];
  const count = document.getElementById('result-count');
  const empty = document.getElementById('no-results');
  const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const text = new Map(rows.map(row => [row, normalize(row.textContent)]));
  function apply(updateURL = true) {
    const terms = normalize(query.value).split(' ').filter(Boolean);
    let shown = 0;
    for (const row of rows) {
      row.hidden = (category.value !== 'all' && row.dataset.category !== category.value) ||
        !terms.every(term => text.get(row).includes(term));
      if (!row.hidden) shown++;
    }
    for (const group of groups) {
      const visible = group.querySelectorAll('.directory-item:not([hidden])').length;
      group.hidden = visible === 0;
      group.querySelector('.directory-heading span').textContent = `${visible} ${visible === 1 ? 'entry' : 'entries'}`;
    }
    count.textContent = `${shown} of ${rows.length} entries${category.value === 'all' ? ' · all rooms' : ' · ' + category.selectedOptions[0].textContent}`;
    empty.hidden = shown > 0;
    if (updateURL) {
      const url = new URL(location.href);
      if (query.value.trim()) url.searchParams.set('q', query.value.trim());
      else url.searchParams.delete('q');
      if (category.value !== 'all') url.searchParams.set('category', category.value);
      else url.searchParams.delete('category');
      history.replaceState(null, '', url);
    }
  }
  function restore() {
    const params = new URLSearchParams(location.search);
    query.value = params.get('q') || '';
    const room = params.get('category') || 'all';
    category.value = [...category.options].some(option => option.value === room) ? room : 'all';
    apply(false);
  }
  function clear() {
    query.value = '';
    category.value = 'all';
    apply();
    query.focus({preventScroll: true});
  }
  form.hidden = false;
  query.addEventListener('input', () => apply());
  category.addEventListener('change', () => apply());
  form.addEventListener('submit', event => {event.preventDefault(); apply();});
  document.getElementById('clear-directory').addEventListener('click', clear);
  document.getElementById('reset-directory').addEventListener('click', clear);
  document.querySelectorAll('.rail nav a[href^="#"]').forEach(link => {
    link.addEventListener('click', () => {
      query.value = '';
      category.value = 'all';
      apply();
    });
  });
  window.addEventListener('popstate', restore);
  restore();
})();
