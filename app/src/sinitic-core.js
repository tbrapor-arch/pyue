// Sinitic core 1.0.0 • bundled at build time, no runtime dependency.
function progressStore(prefix, changed) {
  function warn(message) {
    if (document.getElementById('storage-alert')) return;
    const alert = document.createElement('div');
    alert.id = 'storage-alert';
    alert.setAttribute('role', 'alert');
    alert.style.cssText = 'position:fixed;inset:0 0 auto;z-index:99999;background:#75231b;color:white;padding:.75rem;font:16px/1.4 system-ui';
    alert.textContent = message + ' Save a progress file in Settings before closing this page. ';
    const close = document.createElement('button');
    close.textContent = 'Dismiss';
    close.style.cssText = 'color:inherit;text-decoration:underline';
    close.onclick = () => alert.remove();
    alert.appendChild(close);
    document.body.appendChild(alert);
  }
  return {
    get(k, fallback) {
      try {
        const raw = localStorage.getItem(prefix + k);
        return raw === null ? fallback : JSON.parse(raw);
      } catch {
        warn('Some local data could not be read. Keep your previous backups.');
        return fallback;
      }
    },
    set(k, value) {
      try { localStorage.setItem(prefix + k, JSON.stringify(value)); }
      catch {
        warn('Changes could not be saved on this device.');
        return false;
      }
      if (changed) changed(k);
      return true;
    }
  };
}

// Validate the complete set of common collections before changing live state.
// Older backups can omit collections or have undated lesson completions.
function checkProgress(data) {
  const record = value => value && typeof value === 'object' && !Array.isArray(value);
  function entries(obj, valid) {
    if (obj == null) return;
    if (!record(obj) || Object.entries(obj).some(([k, v]) =>
      ['__proto__', 'constructor', 'prototype'].includes(k) || !valid(v))) {
      throw new Error('Invalid progress collection');
    }
  }
  if (!record(data)) throw new Error('Invalid progress file');
  const date = v => typeof v === 'string' && (!v || /^\d{4}-\d{2}-\d{2}$/.test(v));
  entries(data.doneAt, date);
  entries(data.waveAt, date);
  entries(data.marks, Number.isFinite);
  entries(data.deck, record);
  entries(data.lists, list => {
    if (!record(list) || !record(list.w) || (list.nm != null && typeof list.nm !== 'string')) return false;
    entries(list.w, Number.isFinite);
    return true;
  });
  if (data.days != null && (!Array.isArray(data.days) || !data.days.every(date))) throw new Error('Invalid dates');
  return data;
}

// Named lists use stable keys so renames and per-word removals survive a progress merge.
function personalLists() {
  return Object.keys(lists).filter(k => k.startsWith('custom:') && listIds(k).length)
    .sort((a, b) => listTitle(a).localeCompare(listTitle(b)));
}
function listPicker(sheet, id) {
  if (!id || !DATA.dict[id]) return;
  const panel = document.createElement('details');
  panel.style.cssText = 'margin-block:1rem;overflow-wrap:anywhere';
  sheet.appendChild(panel);
  function paint() {
    const keys = personalLists();
    const count = keys.filter(k => inList(k, id)).length;
    panel.innerHTML = `<summary class="linkish" style="cursor:pointer">Personal lists · ${count}</summary>
      <div class="col" style="padding-block:.75rem">
      ${keys.map((k, i) => `<label><input type="checkbox" data-personal="${i}" ${inList(k,id) ? 'checked' : ''}> ${esc(listTitle(k))}</label>`).join('')}
      <form class="row"><input aria-label="New list name" placeholder="New list name" required maxlength="60"
        style="flex:1;min-width:7rem;font:inherit;color:inherit;background:transparent;border:1px solid currentColor;border-radius:.5rem;padding:.55rem">
        <button class="btn small" type="submit">Create &amp; add</button></form>
      <button class="btn small line" data-go="study-hub">View personal lists</button></div>`;
    $$('[data-personal]', panel).forEach(box => box.onchange = () => {
      const key = keys[+box.dataset.personal];
      listSet(key, [id], box.checked);
      if (location.hash === '#list-' + encodeURIComponent(key)) {
        closeSheet();
        showList(key);
        return;
      }
      paint();
    });
    $('form', panel).onsubmit = ev => {
      ev.preventDefault();
      const name = $('form input', panel).value.trim();
      if (!name) return;
      let key = keys.find(k => listTitle(k).toLowerCase() === name.toLowerCase());
      if (!key) {
        key = 'custom:' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
        lists[key] = { nm: name, nmAt: Date.now(), w: {} };
      }
      listSet(key, [id], true);
      paint();
      toast('Saved to ' + name);
    };
    $('[data-go]', panel).onclick = () => { closeSheet(); go('study-hub'); };
  }
  paint();
}

// An unscheduled drill leaves regular card due dates alone.
function showRecall(k) {
  renderTabs('review');
  const main = $('#main');
  const ids = listIds(k).filter(id => DATA.dict[id]);
  if (!ids.length) return showStudyHub();
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  function round(batch) {
    let i = 0;
    const missed = [];
    function render(reveal) {
      const c = DATA.dict[batch[i]];
      const [han, reading, meaning] = c ? recallFields(c) : [];
      main.innerHTML = `<div class="col" style="overflow-wrap:anywhere">
        <div class="lbar"><button class="icon" data-go="list-${encodeURIComponent(k)}" aria-label="Back to list">←</button><span class="where">${esc(listTitle(k))}</span></div>
        ${c ? `<div class="card raised">
          <span class="eyebrow">Say the reading and meaning · ${i + 1} / ${batch.length}</span>
          <h1 class="han">${esc(han)}</h1>
          ${reveal ? `<span class="rom">${esc(reading)}</span><div>${esc(meaning)}</div>
          <div class="row"><button id="wordMiss" class="btn line">Again</button><button id="wordOK" class="btn">Got it</button></div>`
          : '<button class="btn" id="wordShow">Show answer</button>'}
        </div>` : `<div class="card"><h2>${i - missed.length} / ${i} recalled</h2>
          ${missed.length ? '<button class="btn" id="wordRetry">Retry missed words</button>' : ''}
          <button class="btn line" data-go="recall-${encodeURIComponent(k)}">New round</button></div>`}
        <span class="sub">Up to 20 words per round. Your review schedule stays unchanged.</span></div>`;
      wireGo(main);
      if (!c) {
        if (missed.length) $('#wordRetry').onclick = () => round(missed);
      } else if (!reveal) $('#wordShow').onclick = () => render(true);
      else {
        const gradeWord = ok => { if (!ok) missed.push(batch[i]); studied(); i++; render(false); };
        $('#wordMiss').onclick = () => gradeWord(false);
        $('#wordOK').onclick = () => gradeWord(true);
      }
    }
    render(false);
  }
  round(ids.slice(0, 20));
}

