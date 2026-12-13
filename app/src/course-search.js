// Shared course search, grammar references and unscheduled recall.
function showExamples(hash) {
  const adapter = courseLanguage();
  renderTabs('lessons');
  const params = new URLSearchParams(hash.split('?')[1] || '');
  const main = $('#main');
  main.innerHTML = `<div class="col mode-${prefs.mode}" style="overflow-wrap:anywhere">
    <div class="lbar"><button class="icon" data-go="lessons" aria-label="Back to lessons">←</button><span class="where">Course search</span></div>
    <div class="card" id="findControls">
      <label for="findQuery" class="eyebrow">Search lines and notes</label>
      <input id="findQuery" type="search" autocomplete="off" placeholder="Characters, ${esc(adapter.reading)} or English"
        style="box-sizing:border-box;width:100%;min-width:0;background:transparent;color:inherit;border:1px solid currentColor;border-radius:10px;font:inherit;padding:.7rem">
      <div class="row"><label><input id="findDone" type="checkbox"> Completed lessons only</label>
        <label><input id="findNotes" type="checkbox"> Notes only</label>
        <label><input id="findGrammar" type="checkbox"> Grammar only</label></div>
      <div class="row"><span id="findCount" class="sub" role="status"></span><button class="btn small" id="findQuiz"></button></div>
    </div>
    <div class="col" id="findRows"></div>
  </div>`;
  wireGo(main);
  const input = $('#findQuery'), studiedOnly = $('#findDone'), notesOnly = $('#findNotes');
  input.value = params.get('q') || '';
  studiedOnly.checked = params.has('done');
  notesOnly.checked = params.has('notes');
  const grammar = $('#findGrammar');
  grammar.checked = params.has('grammar');
  grammar.onchange = search;
  const rows = $('#findRows'), quiz = $('#findQuiz'), controls = $('#findControls');
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036fˊˋˇˍ]/g, '').replace(/[-‐‑]+/g, ' ').replace(/\s+/g, ' ').trim();
  const index = [];
  for (const L of DATA.lessons) {
    const name = adapter.label(L.id);
    const references = new Map();
    for (const line of L.lines) {
      const entry = adapter.line(L, line);
      if (!entry) continue;
      const {block, accent, suffix, fields} = entry;
      index.push({ L, line, block, accent, name: name + ' · ' + line.n + suffix,
        key: fold([...fields, line.en, line.zh].join(' | ')) });
      references.set(line.n, index[index.length - 1]);
    }
    L.notes.forEach((note, i) => index.push({ L, note, example: note.topic === 'grammar' && references.get(note.ref), name: name + ' · Note ' + (i + 1),
      key: fold([note.topic, note.text].join(' | ')) }));
  }
  let matches, pool, limit;
  function card(row, i) {
    const { L, note } = row;
    const { line, block, accent, name } = (grammar.checked && row.example) || row;

    return `<div class="card">
      <div class="row"><button class="linkish" data-go="lesson-${L.id}">${esc(name)}</button>
        ${line && block.audio ? `<button class="btn small line" data-listen="${i}">▶ Listen</button>` : ''}</div>
      ${note ? `<div style="white-space:pre-line">${esc(note.text)}</div>` : ''}
      ${!line ? '' :
        `<div class="sent"><div class="txt">${adapter.sentence(line, block, accent, 'find' + i)}</div></div><div class="sub">${esc(line.en)}</div>`}
    </div>`;
  }
  function bind(items) {
    wireGo(rows);
    wireTokens(rows);
    $$('[data-listen]', rows).forEach(b => b.onclick = () => {
      const item = items[+b.dataset.listen], row = (grammar.checked && item.example) || item;
      adapter.listen(row, b);
    });
  }
  function list() {
    controls.style.display = '';
    rows.innerHTML = matches.length ? matches.slice(0, limit).map(card).join('') :
      '<p class="empty">No matches. Try a shorter search or remove a filter.</p>';
    if (limit < matches.length) {
      rows.insertAdjacentHTML('beforeend', '<button class="btn line" id="findMore">Show more</button>');
      $('#findMore').onclick = () => { limit += 20; list(); };
    }
    bind(matches);
  }
  function search() {
    if (!input.isConnected) return;
    const p = new URLSearchParams();
    if (input.value) p.set('q', input.value);
    if (studiedOnly.checked) p.set('done', '1');
    if (grammar.checked) p.set('grammar', '1');
    if (notesOnly.checked) p.set('notes', '1');
    history.replaceState(history.state, '', '#course-find' + (p.size ? '?' + p : ''));
    const q = fold(input.value);
    matches = index.filter(x => (!studiedOnly.checked || done.has(x.L.id)) &&
      (!notesOnly.checked || x.note) && (!grammar.checked || x.note?.topic === 'grammar') &&
      (x.key.includes(q) || (grammar.checked && x.example?.key.includes(q))));
    pool = [...new Set(matches.map(x => x.line ? x : grammar.checked && x.example).filter(x => x && x.line.en))];
    $('#findCount').textContent = matches.length + (matches.length === 1 ? ' result' : ' results');
    quiz.style.display = pool.length ? '' : 'none';
    quiz.textContent = 'Practise ' + Math.min(10, pool.length) + (pool.length === 1 ? ' line' : ' lines');
    limit = 20;
    list();
  }
  // Self-assessment only. Neither lesson completion nor the spaced repetition queue changes.
  function practise(batch) {
    controls.style.display = 'none';
    const missed = [];
    let i = 0;
    function next() {
      if (i === batch.length) {
        rows.innerHTML = `<div class="card"><h2>${i - missed.length} / ${i} recalled</h2>
          ${missed.length ? '<button class="btn" id="findRetry">Retry missed lines</button>' : ''}
          <button class="btn line" id="findStop">Back to results</button></div>`;
        if (missed.length) $('#findRetry').onclick = () => practise(missed);
      } else {
        const row = batch[i];
        rows.innerHTML = `<div class="card raised"><span class="eyebrow">Say it aloud · ${i + 1} / ${batch.length}</span>
          <h2>${esc(row.line.en)}</h2><button class="btn" id="findReveal">Show answer</button></div>
          <div id="findAnswer"></div><button class="btn small quiet" id="findStop">Back to results</button>`;
        $('#findReveal').onclick = () => {
          $('#findReveal').remove();
          $('#findAnswer').innerHTML = card(row, 0) + '<div class="row"><button class="btn line" id="findAgain">Again</button><button class="btn" id="findGood">Got it</button></div>';
          bind([row]);
          $('#findAgain').onclick = () => { missed.push(row); i++; next(); };
          $('#findGood').onclick = () => { i++; next(); };
          $('#findGood').focus();
        };
      }
      $('#findStop').onclick = list;
    }
    next();
  }
  quiz.onclick = () => {
    const sample = pool.slice();
    for (let i = 0; i < Math.min(sample.length, 10); i++) {
      const j = i + Math.floor(Math.random() * (sample.length - i));
      [sample[i], sample[j]] = [sample[j], sample[i]];
    }
    practise(sample.slice(0, 10));
  };
  input.oninput = e => { if (!e.isComposing) search(); };
  input.oncompositionend = studiedOnly.onchange = notesOnly.onchange = search;
  search();
}
