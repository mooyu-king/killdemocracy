// The index is built from the same links that work without JavaScript.
// Queries never leave this page.
const ignored = new Set('a al and an by can como de del do el en for guia guias guide guides how i la las le los me mi no of para por puedo que se the to un una y kill democracy'.split(' '));
const words = value => value.toLowerCase().replace(/(\d)[.,](?=\d{3}\b)/g, '$1').normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\d]+/gu) || [];

export function indexTerms(title, terms) {
  const heading = new Set(words(title));
  return [...new Set([...heading, ...words(terms)])]
    .filter(word => !ignored.has(word))
    .map(word => ({ word, title: heading.has(word) }));
}

// Bounded edit distance with adjacent transpositions. Short queries use
// exact or prefix matches to avoid making every two-letter query a match.
function near(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return false;
  let prev = Array.from({length:b.length + 1}, (_, i) => i), older;
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let min = i;
    for (let j = 1; j <= b.length; j++) {
      let n = Math.min(prev[j]+1, row[j-1]+1, prev[j-1]+Number(a[i-1] !== b[j-1]));
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) n = Math.min(n, older[j-2]+1);
      row.push(n);
      min = Math.min(n, min);
    }
    if (min > limit) return false;
    older = prev;
    prev = row;
  }
  return prev[b.length] <= limit;
}

function similarity(token, word) {
  if (token === word) return 12;
  if (word.startsWith(token)) return 9;
  if (token.length < 4 || /^\d+$/.test(token)) return 0;
  if (word.includes(token)) return 7;
  return near(token, word, token.length >= 8 ? 2 : 1) ? 6 : 0;
}

export function matches(entries, value, filter = 'all') {
  const tokens = [...new Set(words(value).filter(word => !ignored.has(word)))];
  const inScope = item => filter === 'all' || item.kind === filter;
  if (!tokens.length) return value.trim() && !words(value).length ? [] : entries.filter(inScope);
  const scored = [];
  let bestCoverage = 0;
  for (const item of entries) {
    let hits = 0, score = 0;
    for (const token of tokens) {
      let best = 0;
      for (const term of item.terms) {
        const points = similarity(token, term.word);
        if (points) best = Math.max(best, points + (term.title ? 3 : 0));
        if (best === 15) break;
      }
      if (best) hits++;
      score += best;
    }
    if (hits && (hits >= tokens.length / 2 || score >= 15)) {
      bestCoverage = Math.max(bestCoverage, hits);
      // A full phrase such as “Partido único” can occur in both the guide's
      // title and a more useful destination inside it.
      const specific = hits > 1 && item.href?.includes('/#');
      scored.push({ item, hits, rank: score + (specific ? 3 : item.kind === 'guide' ? 2 : 0) });
    }
  }
  // Rank the most specific matches first. Keep their parent guides available
  // even when a player searches for a label found only inside a particular card.
  const ranked = scored.filter(match => match.hits === bestCoverage)
    .sort((a,b) => b.rank - a.rank).map(match => match.item);
  const parents = new Set(ranked.map(item => item.href?.split('#')[0]).filter(Boolean));
  for (const item of entries) {
    if (item.kind === 'guide' && parents.has(item.href) && !ranked.includes(item)) ranked.push(item);
  }
  return ranked.filter(inScope);
}

export const pageSize = 5;

export function setupFinder(root) {
  const find = s => root.querySelector(s);
  const input = find('input'), clear = find('[data-clear]'), details = find('details');
  const list = find('#guide-results'), empty = find('.finder-empty');
  const filters = [...root.querySelectorAll('[data-filter]')];
  const pager = find('.finder-pager'), status = find('[data-count]');
  const prev = find('[data-prev]'), next = find('[data-next]');
  const entries = [...list.children].map(node => ({
    node, kind: node.dataset.kind, href: node.querySelector('a').getAttribute('href'),
    events: node.dataset.events?.split('|'), hint: node.querySelector('small')?.textContent,
    terms: indexTerms(node.querySelector('strong').textContent, node.dataset.terms),
  }));
  let page = 0, filter = 'all', results = [];
  function render() {
    const start = page * pageSize;
    const visible = results.slice(start, start + pageSize);
    const tokens = words(input.value).filter(token => !ignored.has(token));
    for (const item of visible) {
      if (!item.events) continue;
      const event = item.events.find(name => tokens.some(token => words(name).some(word => similarity(token, word))));
      item.node.querySelector('small').textContent = event || item.hint;
    }
    list.replaceChildren(...visible.map(item => item.node));
    list.hidden = !visible.length;
    empty.hidden = !!visible.length;
    clear.hidden = !input.value;
    filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.filter === filter)));
    pager.hidden = !visible.length;
    prev.parentElement.hidden = results.length <= pageSize;
    prev.disabled = page === 0;
    next.disabled = start + pageSize >= results.length;
    status.textContent = status.dataset.count + ' · ' +
      (results.length > pageSize ? (start+1) + '–' + (start+visible.length) + ' / ' : '') + results.length;
  }
  function refresh(kind = 'all') {
    filter = kind;
    page = 0;
    results = matches(entries, input.value, filter);
    render();
  }
  function reveal() {
    if (!details.open) {
      details.open = true;
      if (matchMedia('(max-width: 720px)').matches) root.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function reset() {
    input.value = '';
    refresh();
    input.focus({preventScroll:true});
  }
  function close() {
    details.open = false;
    filter = 'all';
    input.value = '';
    clear.hidden = true;
    find('summary').focus({preventScroll:true});
  }
  function search() {
    reveal();
    refresh(filter);
  }
  input.addEventListener('input', event => { if (!event.isComposing) search(); });
  input.addEventListener('compositionend', search);
  clear.addEventListener('click', reset);
  find('[data-reset]').addEventListener('click', reset);
  for (const button of filters) button.addEventListener('click', () => refresh(button.dataset.filter));
  prev.addEventListener('click', () => { page--; render(); if (prev.disabled) next.focus({preventScroll:true}); });
  next.addEventListener('click', () => { page++; render(); if (next.disabled) prev.focus({preventScroll:true}); });
  find('summary').addEventListener('click', event => {
    event.preventDefault();
    if (details.open) close();
    else search();
  });
  root.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key;
    if (key === 'Escape' && details.open) {
      event.preventDefault();
      close();
      return;
    }
    const typing = event.target === input;
    if (!typing && !list.contains(event.target)) return;
    if (typing && key === 'Enter') {
      event.preventDefault();
      if (!details.open) search();
      else list.querySelector('a')?.click();
      return;
    }
    if (key !== 'ArrowDown' && key !== 'ArrowUp') return;
    event.preventDefault();
    if (!details.open) search();
    const links = [...list.querySelectorAll('a')];
    const index = typing ? -1 : links.indexOf(event.target);
    if (key === 'ArrowUp') (typing ? links.at(-1) : links[index - 1] || input)?.focus();
    else (links[index + 1] || input).focus();
  });
  document.querySelector('[data-open-finder]')?.addEventListener('click', event => {
    event.preventDefault();
    root.scrollIntoView({block:'start',behavior:'instant'});
    input.focus({preventScroll:true});
    search();
  });
  find('.finder-input').hidden = false;
  find('.finder-filters').hidden = false;
  root.classList.add('ready');
  // Preserve every static link until a visitor actually browses or searches.
  if (input.value || details.open) search();
  window.addEventListener('pageshow', () => {
    if (input.value && !details.open) search();
  });
}

if (typeof document !== 'undefined') {
  const root = document.querySelector('.guide-finder');
  if (root) setupFinder(root);
}
