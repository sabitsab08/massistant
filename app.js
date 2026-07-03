/**
 * app.js — MCQ Generator (static / GitHub Pages version)
 * UI logic + client-side DOCX generation via JSZip (no PHP required)
 */

'use strict';

let mcqCounter = 0;

// ── Scan-line intro animation ─────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', function () {
  const overlay = document.getElementById('scan-overlay');
  const line    = document.getElementById('scan-line');
  const content = document.getElementById('main-content');
  if (!overlay || !line || !content) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    overlay.classList.add('gone');
    content.classList.add('revealed');
    return;
  }

  const fallback = setTimeout(function () {
    overlay.classList.add('hide');
    content.classList.add('revealed');
    setTimeout(function () { overlay.classList.add('gone'); }, 650);
  }, 2800);

  line.addEventListener('animationend', function () {
    clearTimeout(fallback);
    overlay.classList.add('hide');
    setTimeout(function () { content.classList.add('revealed'); }, 80);
    setTimeout(function () { overlay.classList.add('gone'); }, 650);
  }, { once: true });
});

// ── Bengali numeral ───────────────────────────────────────────────────────────

function toBengali(n) {
  const d = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
  const s = String(Math.max(1, Math.min(99, parseInt(n, 10) || 1))).padStart(2, '0');
  return d[+s[0]] + d[+s[1]];
}

// ── Document settings (font + size) ──────────────────────────────────────────

document.getElementById('doc-settings-toggle').addEventListener('click', function () {
  const expanded = this.getAttribute('aria-expanded') === 'true';
  this.setAttribute('aria-expanded', String(!expanded));
});

function applyGlobalFont() {
  const font   = document.getElementById('g-font').value;
  const sizePt = Math.max(8, Math.min(24, parseInt(document.getElementById('g-font-size').value) || 11));
  const sizePx = (sizePt * 96 / 72).toFixed(2) + 'px';
  const stack  = "'" + font + "', 'Nirmala UI', 'Vrinda', sans-serif";
  document.documentElement.style.setProperty('--mcq-font', stack);
  document.documentElement.style.setProperty('--mcq-font-size', sizePx);
}

applyGlobalFont();

// ── Type-selection modal ──────────────────────────────────────────────────────

function openModal() {
  const m = document.getElementById('type-modal');
  m.classList.add('open');
  document.body.style.overflow = 'hidden';
  setTimeout(function () {
    const first = m.querySelector('.type-card');
    if (first) first.focus();
  }, 60);
}

function closeModal() {
  document.getElementById('type-modal').classList.remove('open');
  document.body.style.overflow = '';
  document.getElementById('btn-add').focus();
}

document.getElementById('type-modal').addEventListener('click', function (e) {
  if (e.target === this) closeModal();
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if (document.getElementById('type-modal').classList.contains('open'))    closeModal();
    if (document.getElementById('preview-modal').classList.contains('open')) closePreview();
  }
});

document.getElementById('btn-add').addEventListener('click', openModal);
document.getElementById('modal-close-btn').addEventListener('click', closeModal);

document.querySelectorAll('.type-card').forEach(function (card) {
  card.addEventListener('click', function () { addMCQ(parseInt(this.dataset.type, 10)); });
});

// ── Add / remove MCQ blocks ───────────────────────────────────────────────────

function addMCQ(type) {
  closeModal();
  const id    = ++mcqCounter;
  const block = document.createElement('div');
  block.className = 'mcq-block';
  block.setAttribute('role', 'listitem');
  block.dataset.id   = id;
  block.dataset.type = type;
  block.innerHTML    = buildBlockHTML(id, type);

  document.getElementById('mcq-list').appendChild(block);

  const qnInput = block.querySelector('.qnum-input');
  if (qnInput) qnInput.value = document.querySelectorAll('.mcq-block').length;

  block.querySelectorAll('.cell-ta').forEach(function (ta) {
    ta.addEventListener('input', function () { autoGrow(this); });
    autoGrow(ta);
  });

  updateUI();

  setTimeout(function () {
    block.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const qn = block.querySelector('.qnum-input');
    if (qn) qn.focus();
  }, 60);
}

function removeMCQ(id) {
  const block = document.querySelector('.mcq-block[data-id="' + id + '"]');
  if (!block) return;
  block.classList.add('removing');
  setTimeout(function () { block.remove(); updateUI(); }, 200);
}

function updateUI() {
  const allBlocks = document.querySelectorAll('.mcq-block, .info-block');
  const mcqBlocks = document.querySelectorAll('.mcq-block');
  const n = mcqBlocks.length;
  document.getElementById('gen-bar').style.display = allBlocks.length > 0 ? 'flex' : 'none';
  const lbl = document.getElementById('gen-count');
  if (lbl) lbl.textContent = n === 1 ? '1 MCQ ready' : n + ' MCQs ready';
  mcqBlocks.forEach(function (b, i) {
    const el = b.querySelector('.mcq-num');
    if (el) el.textContent = 'MCQ #' + (i + 1);
  });
}

// ── Type-change dropdown ──────────────────────────────────────────────────────

function toggleTypeDropdown(id) {
  document.querySelectorAll('.type-dropdown.open').forEach(function(d) {
    if (d.id !== 'type-drop-' + id) d.classList.remove('open');
  });
  const drop = document.getElementById('type-drop-' + id);
  if (drop) drop.classList.toggle('open');
}

function selectTypeChange(id, newType) {
  const drop = document.getElementById('type-drop-' + id);
  if (drop) drop.classList.remove('open');
  changeType(id, newType);
}

function changeType(id, newType) {
  const block = document.querySelector('.mcq-block[data-id="' + id + '"]');
  if (!block || parseInt(block.dataset.type, 10) === newType) return;

  const saved = {};
  block.querySelectorAll('[data-field]').forEach(function(el) {
    saved[el.dataset.field] = el.value;
  });

  block.dataset.type = newType;
  block.innerHTML = buildBlockHTML(id, newType);

  block.querySelectorAll('[data-field]').forEach(function(el) {
    const v = saved[el.dataset.field];
    if (v !== undefined && v !== '') {
      el.value = v;
      if (el.classList.contains('cell-ta')) autoGrow(el);
    }
  });

  block.querySelectorAll('.cell-ta').forEach(function(ta) {
    ta.addEventListener('input', function() { autoGrow(this); });
    autoGrow(ta);
  });
}

document.addEventListener('click', function(e) {
  if (!e.target.closest('.type-chip-wrap')) {
    document.querySelectorAll('.type-dropdown.open').forEach(function(d) {
      d.classList.remove('open');
    });
  }
});

// ── Block HTML builders ───────────────────────────────────────────────────────

const TYPE_LABELS = { 1: 'Type 1 · 2-col', 2: 'Type 2 · 4-col', 3: 'Type 3 · Stmt', 4: 'Type 4 · Passage' };

function buildBlockHTML(id, type) {
  const svgCog = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="3"/>' +
    '<path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>' +
    '</svg>';
  const svgX = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">' +
    '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>' +
    '</svg>';

  var dropItems = '';
  for (var t = 1; t <= 4; t++) {
    dropItems += '<button class="type-drop-item' + (t === type ? ' active' : '') +
                 '" onclick="selectTypeChange(' + id + ',' + t + ')">' + TYPE_LABELS[t] + '</button>';
  }
  const svgChevron = '<svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

  const header = '<div class="blk-hd">' +
    '<div class="blk-hd-left">' +
      '<span class="mcq-num">MCQ #' + id + '</span>' +
      '<div class="type-chip-wrap">' +
        '<button class="type-chip" onclick="toggleTypeDropdown(' + id + ')" title="Change MCQ type">' +
          TYPE_LABELS[type] + svgChevron +
        '</button>' +
        '<div class="type-dropdown" id="type-drop-' + id + '">' + dropItems + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="blk-actions">' +
      '<button class="blk-btn" onclick="toggleBlockSettings(' + id + ')" title="Column &amp; row dimensions" aria-label="Toggle dimension settings">' +
        svgCog + ' Dimensions' +
      '</button>' +
      '<button class="blk-btn blk-btn-del" onclick="removeMCQ(' + id + ')" title="Remove MCQ" aria-label="Remove MCQ ' + id + '">' +
        svgX + ' Remove' +
      '</button>' +
    '</div>' +
  '</div>';

  return header + buildSettingsPanel(id, type) + '<div class="mcq-table-wrap">' + buildTableHTML(type) + '</div>';
}

// ── Dimension settings panel ──────────────────────────────────────────────────

function buildSettingsPanel(id, type) {
  let colSection = '';
  if (type !== 4) {
    const cols          = type === 1 ? 2 : 4;
    const defaultWidths = type === 1 ? [50, 50] : [25, 25, 25, 25];
    const colLabels     = type === 1 ? ['Left', 'Right*'] : ['Col 1', 'Col 2', 'Col 3', 'Col 4*'];
    let colGroups = '';
    defaultWidths.forEach(function (w, i) {
      const isAuto = (i === cols - 1);
      colGroups += '<div class="dim-group">' +
        '<input type="number" class="dim-in" data-cw="' + i + '" value="' + w + '" min="5" max="90"' +
               (isAuto ? ' readonly' : ' oninput="updateColumnWidths(' + id + ')"') + '>' +
        '<span class="dim-group-lbl">' + colLabels[i] + '</span>' +
        '</div>';
    });
    colSection = '<div class="dim-section">' +
      '<div class="dim-label">Column widths % · last = auto</div>' +
      '<div class="dim-row">' + colGroups + '</div>' +
      '</div>';
  }

  const rhDefs = [
    { key: 'q',       label: 'Q row' },
    type === 3 ? { key: 'stmt',    label: 'Stmt' }    : null,
    type === 4 ? { key: 'passage', label: 'Passage' } : null,
    { key: 'opt',     label: 'Options' }
  ].filter(Boolean);

  let rhGroups = '';
  rhDefs.forEach(function (r) {
    rhGroups += '<div class="dim-group">' +
      '<input type="number" class="dim-in" data-rh="' + r.key + '" value="0" min="0" max="500">' +
      '<span class="dim-group-lbl">' + r.label + '</span>' +
      '</div>';
  });

  return '<div class="blk-settings" id="blk-set-' + id + '">' +
    '<div class="set-panel-title">Dimensions</div>' +
    colSection +
    '<div class="dim-section">' +
      '<div class="dim-label">Min row heights pt · 0 = auto</div>' +
      '<div class="dim-row">' + rhGroups + '</div>' +
    '</div>' +
    '<div style="margin-top:.5rem">' +
      '<button class="blk-btn" onclick="resetBlockSettings(' + id + ')" style="font-size:.7rem">↺ Reset defaults</button>' +
    '</div>' +
  '</div>';
}

function toggleBlockSettings(id) {
  const panel = document.getElementById('blk-set-' + id);
  if (panel) panel.classList.toggle('open');
}

function resetBlockSettings(id) {
  const block = document.querySelector('.mcq-block[data-id="' + id + '"]');
  if (!block) return;
  const type     = parseInt(block.dataset.type);
  const defaults = type === 1 ? [50, 50] : [25, 25, 25, 25];

  block.querySelectorAll('[data-cw]').forEach(function (inp) {
    inp.value = defaults[parseInt(inp.dataset.cw)];
  });
  block.querySelectorAll('[data-rh]').forEach(function (inp) { inp.value = 0; });

  updateColumnWidths(id);
  updateRowHeights(id);
}

// ── Column width live update ──────────────────────────────────────────────────

function updateColumnWidths(id) {
  const block    = document.querySelector('.mcq-block[data-id="' + id + '"]');
  if (!block) return;
  const cwInputs = Array.from(block.querySelectorAll('[data-cw]'));
  if (cwInputs.length < 2) return;

  const editables = cwInputs.slice(0, -1);
  let remaining   = 100;

  editables.forEach(function (inp) {
    const v = Math.max(5, Math.min(85, parseInt(inp.value) || 5));
    inp.value = v;
    remaining -= v;
  });

  remaining = Math.max(5, remaining);
  cwInputs[cwInputs.length - 1].value = remaining;

  const cols = block.querySelectorAll('col');
  if (cols.length === cwInputs.length) {
    cwInputs.forEach(function (inp, i) { cols[i].style.width = parseInt(inp.value) + '%'; });
  }
}

// ── Row height live update ────────────────────────────────────────────────────

function updateRowHeights(id) {
  const block = document.querySelector('.mcq-block[data-id="' + id + '"]');
  if (!block) return;
  const rhQ       = parseInt(block.querySelector('[data-rh="q"]')?.value       || 0);
  const rhOpt     = parseInt(block.querySelector('[data-rh="opt"]')?.value     || 0);
  const rhStmt    = parseInt(block.querySelector('[data-rh="stmt"]')?.value    || 0);
  const rhPassage = parseInt(block.querySelector('[data-rh="passage"]')?.value || 0);
  const toPx      = function (pt) { return pt > 0 ? (pt * 96 / 72) + 'px' : ''; };

  const table = block.querySelector('.mcq-table');
  if (!table) return;
  table.querySelectorAll('tr').forEach(function (row) {
    let minH = '';
    if      (row.querySelector('[data-field="question"]'))   minH = toPx(rhQ);
    else if (row.querySelector('[data-field="passage"]'))    minH = toPx(rhPassage);
    else if (row.querySelector('[data-field^="option_"]'))   minH = toPx(rhOpt);
    else if (row.querySelector('[data-field^="stmt_"]'))     minH = toPx(rhStmt);
    else if (row.querySelector('[data-field^="custom_"]'))   minH = toPx(rhOpt);
    row.querySelectorAll('td').forEach(function (td) { td.style.minHeight = minH; });
  });
}

document.getElementById('mcq-list').addEventListener('input', function (e) {
  if (e.target.dataset.rh !== undefined) {
    const block = e.target.closest('.mcq-block');
    if (block) updateRowHeights(parseInt(block.dataset.id));
  }
});

document.getElementById('mcq-list').addEventListener('keydown', function (e) {
  if (e.key !== 'Enter') return;
  const ta = e.target;
  if (!ta.classList.contains('cell-ta')) return;
  e.preventDefault();
  const block = ta.closest('.mcq-block');
  if (!block) return;
  const all = Array.from(block.querySelectorAll('.cell-ta'));
  const next = all[all.indexOf(ta) + 1];
  if (next) {
    next.focus();
  } else {
    addMCQ(parseInt(block.dataset.type, 10));
  }
});

// ── Table HTML builders ───────────────────────────────────────────────────────

function qRow(colspan) {
  return '<tr>' +
    '<td colspan="' + colspan + '" class="cell-q">' +
      '<input type="number" class="qnum-input" data-field="question_num" min="1" max="99" value="1">' +
      '<span class="q-paren">)</span>' +
      '<textarea class="cell-ta" data-field="question" rows="1" placeholder="Enter question text…"></textarea>' +
    '</td>' +
  '</tr>';
}

function optCell(field, label, defaultVal) {
  return '<td class="cell-opt">' +
    '<span class="opt-lbl">' + label + ')</span>' +
    '<textarea class="cell-ta" data-field="' + field + '" rows="1" placeholder="Option ' + label + '…">' +
      (defaultVal || '') +
    '</textarea>' +
  '</td>';
}

function optRowFull(field, label) {
  return '<tr>' +
    '<td class="cell-opt">' +
      '<span class="opt-lbl">' + label + ')</span>' +
      '<textarea class="cell-ta" data-field="' + field + '" rows="1" placeholder="Option ' + label + '…"></textarea>' +
    '</td>' +
  '</tr>';
}

function passageRow() {
  return '<tr>' +
    '<td class="cell-passage">' +
      '<textarea class="cell-ta" data-field="passage" rows="3" placeholder="Enter passage or text box content…"></textarea>' +
    '</td>' +
  '</tr>';
}

function stmtRow(field, label) {
  return '<tr>' +
    '<td colspan="4" class="cell-stmt">' +
      '<span class="stmt-lbl">' + label + ')</span>' +
      '<textarea class="cell-ta" data-field="' + field + '" rows="1" placeholder="Statement ' + label + '…"></textarea>' +
    '</td>' +
  '</tr>';
}

function buildTableHTML(type) {
  if (type === 1) {
    return '<table class="mcq-table">' +
      '<colgroup><col style="width:50%"><col style="width:50%"></colgroup>' +
      '<tbody>' +
        qRow(2) +
        '<tr>' + optCell('option_a', 'ক') + optCell('option_b', 'খ') + '</tr>' +
        '<tr>' + optCell('option_c', 'গ') + optCell('option_d', 'ঘ') + '</tr>' +
      '</tbody></table>';
  }

  const col4 = '<colgroup>' +
    '<col style="width:25%"><col style="width:25%">' +
    '<col style="width:25%"><col style="width:25%">' +
    '</colgroup>';

  if (type === 2) {
    return '<table class="mcq-table">' + col4 +
      '<tbody>' +
        qRow(4) +
        '<tr>' + optCell('option_a','ক') + optCell('option_b','খ') + optCell('option_c','গ') + optCell('option_d','ঘ') + '</tr>' +
      '</tbody></table>';
  }

  if (type === 3) {
    return '<table class="mcq-table">' + col4 +
      '<tbody>' +
        qRow(4) +
        stmtRow('stmt_i', 'i') +
        stmtRow('stmt_ii', 'ii') +
        stmtRow('stmt_iii', 'iii') +
        '<tr class="empty-row"><td colspan="4"></td></tr>' +
        '<tr>' +
          optCell('option_a', 'ক', 'i ও ii') +
          optCell('option_b', 'খ', 'i ও iii') +
          optCell('option_c', 'গ', 'ii ও iii') +
          optCell('option_d', 'ঘ', 'i, ii ও iii') +
        '</tr>' +
      '</tbody></table>';
  }

  if (type === 4) {
    return '<table class="mcq-table">' +
      '<colgroup><col style="width:100%"></colgroup>' +
      '<tbody>' +
        qRow(1) +
        passageRow() +
        optRowFull('option_a', 'ক') +
        optRowFull('option_b', 'খ') +
        optRowFull('option_c', 'গ') +
        optRowFull('option_d', 'ঘ') +
      '</tbody></table>';
  }
}

// ── Auto-grow textareas ───────────────────────────────────────────────────────

function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = el.scrollHeight + 'px';
}

// ── Info / Custom-Row blocks ──────────────────────────────────────────────────

var infoCounter = 0;

function infoRowHTML(blockId, idx) {
  return '<tr class="custom-row">' +
    '<td class="cell-custom">' +
      '<textarea class="cell-ta" rows="1" placeholder="Row ' + idx + '…"></textarea>' +
      '<button class="custom-row-del" onclick="removeInfoRow(\'' + blockId + '\',this)" title="Remove row" aria-label="Remove row">×</button>' +
    '</td>' +
  '</tr>';
}

function buildInfoBlockHTML(id) {
  const svgX = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">' +
    '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>' +
    '</svg>';
  return '<div class="blk-hd">' +
    '<div class="blk-hd-left"><span class="info-badge">Custom Row</span></div>' +
    '<div class="blk-actions">' +
      '<button class="blk-btn blk-btn-del" onclick="removeInfoBlock(\'' + id + '\')" title="Remove" aria-label="Remove custom row">' +
        svgX + ' Remove' +
      '</button>' +
    '</div>' +
  '</div>' +
  '<div class="mcq-table-wrap">' +
    '<table class="mcq-table"><colgroup><col style="width:100%"></colgroup><tbody>' +
      infoRowHTML(id, 1) +
      infoRowHTML(id, 2) +
      '<tr class="add-row-tr"><td class="cell-add-row">' +
        '<button class="btn-add-row" onclick="addInfoRow(\'' + id + '\')">+ Add Row</button>' +
      '</td></tr>' +
    '</tbody></table>' +
  '</div>';
}

function addInfoBlock() {
  const id    = 'info-' + (++infoCounter);
  const block = document.createElement('div');
  block.className = 'info-block';
  block.setAttribute('role', 'listitem');
  block.dataset.id   = id;
  block.dataset.type = 'info';
  block.innerHTML    = buildInfoBlockHTML(id);
  document.getElementById('mcq-list').appendChild(block);
  block.querySelectorAll('.cell-ta').forEach(function (ta) {
    ta.addEventListener('input', function () { autoGrow(this); });
  });
  updateUI();
  setTimeout(function () {
    block.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    const ta = block.querySelector('.cell-ta');
    if (ta) ta.focus();
  }, 60);
}

function removeInfoBlock(id) {
  const block = document.querySelector('.info-block[data-id="' + id + '"]');
  if (!block) return;
  block.classList.add('removing');
  setTimeout(function () { block.remove(); updateUI(); }, 200);
}

function addInfoRow(blockId) {
  const block = document.querySelector('.info-block[data-id="' + blockId + '"]');
  if (!block) return;
  const tbody = block.querySelector('.mcq-table tbody');
  const addTr = tbody.querySelector('.add-row-tr');
  const idx   = tbody.querySelectorAll('.custom-row').length + 1;
  const tr    = document.createElement('tr');
  tr.className = 'custom-row';
  tr.innerHTML = '<td class="cell-custom">' +
    '<textarea class="cell-ta" rows="1" placeholder="Row ' + idx + '…"></textarea>' +
    '<button class="custom-row-del" onclick="removeInfoRow(\'' + blockId + '\',this)" title="Remove row">×</button>' +
    '</td>';
  tbody.insertBefore(tr, addTr);
  const ta = tr.querySelector('.cell-ta');
  ta.addEventListener('input', function () { autoGrow(this); });
  ta.focus();
}

function removeInfoRow(blockId, btn) {
  const row   = btn.closest('tr');
  const block = document.querySelector('.info-block[data-id="' + blockId + '"]');
  if (!block || !row) return;
  const tbody = block.querySelector('.mcq-table tbody');
  if (tbody.querySelectorAll('.custom-row').length <= 1) return;
  row.remove();
  Array.from(tbody.querySelectorAll('.custom-row')).forEach(function (tr, i) {
    const ta = tr.querySelector('.cell-ta');
    if (ta) ta.placeholder = 'Row ' + (i + 1) + '…';
  });
}

document.getElementById('btn-add-info').addEventListener('click', addInfoBlock);

// ── Data collection ───────────────────────────────────────────────────────────

function collectAllData() {
  const font     = document.getElementById('g-font').value;
  const fontSize = Math.max(8, Math.min(24, parseInt(document.getElementById('g-font-size').value) || 11));

  const items = Array.from(document.querySelectorAll('.mcq-block, .info-block')).map(function (block) {
    if (block.classList.contains('info-block')) {
      const rows = Array.from(block.querySelectorAll('.cell-ta')).map(function (ta) {
        return ta.value.trim();
      });
      return { type: 'info', rows: rows };
    }

    const type = parseInt(block.dataset.type);
    const mcq  = { type: type };

    block.querySelectorAll('[data-field]').forEach(function (el) {
      mcq[el.dataset.field] = el.value.trim();
    });

    const cwInputs = Array.from(block.querySelectorAll('[data-cw]'));
    if (cwInputs.length > 0) {
      let widths = cwInputs.map(function (i) { return Math.max(5, parseInt(i.value) || 5); });
      const total = widths.reduce(function (a, b) { return a + b; }, 0);
      widths = widths.map(function (w) { return Math.round(w * 100 / total); });
      const sumExcLast = widths.slice(0, -1).reduce(function (a, b) { return a + b; }, 0);
      widths[widths.length - 1] = 100 - sumExcLast;
      mcq.col_widths = widths;
    } else {
      if      (type === 1) mcq.col_widths = [50, 50];
      else if (type !== 4) mcq.col_widths = [25, 25, 25, 25];
    }

    mcq.row_heights = { q: 0, opt: 0, stmt: 0 };
    block.querySelectorAll('[data-rh]').forEach(function (inp) {
      mcq.row_heights[inp.dataset.rh] = Math.max(0, parseInt(inp.value) || 0);
    });

    return mcq;
  });

  const fileName = (document.getElementById('g-filename').value.trim() || 'MCQ_Questions');
  return { font: font, font_size: fontSize, file_name: fileName, items: items };
}

// ── Generate DOCX (client-side via JSZip) ────────────────────────────────────

async function generateDocx() {
  const mcqBlocks = Array.from(document.querySelectorAll('.mcq-block'));
  if (mcqBlocks.length === 0) { showToast('Add at least one MCQ first.', 'error'); return; }

  const payload  = collectAllData();
  const mcqItems = payload.items.filter(function (it) { return it.type !== 'info'; });
  let errMsg     = null;
  let errBlock   = null;

  mcqItems.forEach(function (mcq, idx) {
    if (!mcq.question && !errMsg) {
      errMsg   = 'MCQ #' + (idx + 1) + ' is missing the question text.';
      errBlock = mcqBlocks[idx] || null;
    }
  });

  if (errMsg) {
    showToast(errMsg, 'error');
    if (errBlock) {
      const ta = errBlock.querySelector('[data-field="question"]');
      if (ta) {
        ta.style.outline = '2px solid #f87171';
        ta.scrollIntoView({ behavior: 'smooth', block: 'center' });
        ta.focus();
        ta.addEventListener('input', function () { ta.style.outline = ''; }, { once: true });
      }
    }
    return;
  }

  showToast('Generating…', 'info');
  try {
    await _buildAndDownloadDocx(payload);
    const n = mcqItems.length;
    showToast('Downloaded ' + n + ' MCQ' + (n > 1 ? 's' : '') + ' successfully.', 'success');
  } catch (err) {
    showToast('Error generating DOCX: ' + err.message, 'error');
    console.error(err);
  }
}

document.getElementById('btn-gen').addEventListener('click', generateDocx);

// ── Preview ───────────────────────────────────────────────────────────────────

function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');
}

function buildPreviewHTML(mcqs, font) {
  if (!mcqs || mcqs.length === 0) return '<p style="color:#9ca3af;font-family:sans-serif">No MCQs to preview.</p>';

  const fs = getComputedStyle(document.documentElement).getPropertyValue('--mcq-font-size').trim() || '14.67px';
  const ff = "'" + font + "', 'Nirmala UI', 'Vrinda', sans-serif";

  let html = '';

  mcqs.forEach(function (mcq, idx) {
    const type = mcq.type;
    const qnum = toBengali(parseInt(mcq.question_num) || 1);
    const q    = escHtml(mcq.question  || '');
    const a    = escHtml(mcq.option_a  || '');
    const b    = escHtml(mcq.option_b  || '');
    const c    = escHtml(mcq.option_c  || '');
    const d    = escHtml(mcq.option_d  || '');
    const si   = escHtml(mcq.stmt_i   || '');
    const sii  = escHtml(mcq.stmt_ii  || '');
    const siii = escHtml(mcq.stmt_iii || '');
    const cw   = mcq.col_widths || (type === 1 ? [50, 50] : [25, 25, 25, 25]);

    const typeName = { 1: '2-column options', 2: '4-column options', 3: 'Statements + 4-col' }[type] || '';

    html += '<div class="prev-mcq-item">' +
      '<div class="prev-mcq-label">MCQ #' + (idx + 1) +
        ' <span>· Type ' + type + ' · ' + typeName + '</span></div>';

    const colStyle = function (i) {
      return ' style="width:' + cw[i] + '%;font-family:' + ff + ';font-size:' + fs + '"';
    };

    if (type === 1) {
      html += '<table class="pdoc-table">' +
        '<colgroup><col' + colStyle(0) + '><col' + colStyle(1) + '></colgroup>' +
        '<tbody>' +
          '<tr><td colspan="2" style="font-family:' + ff + ';font-size:' + fs + '">' + qnum + ') ' + q + '</td></tr>' +
          '<tr>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">    ক) ' + a + '</td>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">খ) ' + b + '</td>' +
          '</tr>' +
          '<tr>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">    গ) ' + c + '</td>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">ঘ) ' + d + '</td>' +
          '</tr>' +
        '</tbody></table>';
    } else if (type === 2) {
      html += '<table class="pdoc-table">' +
        '<colgroup><col' + colStyle(0) + '><col' + colStyle(1) + '><col' + colStyle(2) + '><col' + colStyle(3) + '></colgroup>' +
        '<tbody>' +
          '<tr><td colspan="4" style="font-family:' + ff + ';font-size:' + fs + '">' + qnum + ') ' + q + '</td></tr>' +
          '<tr>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">    ক) ' + a + '</td>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">খ) ' + b + '</td>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">গ) ' + c + '</td>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">ঘ) ' + d + '</td>' +
          '</tr>' +
        '</tbody></table>';
    } else {
      html += '<table class="pdoc-table">' +
        '<colgroup><col' + colStyle(0) + '><col' + colStyle(1) + '><col' + colStyle(2) + '><col' + colStyle(3) + '></colgroup>' +
        '<tbody>' +
          '<tr><td colspan="4" style="font-family:' + ff + ';font-size:' + fs + '">' + qnum + ') ' + q + '</td></tr>' +
          '<tr><td colspan="4" style="font-family:' + ff + ';font-size:' + fs + '">     i) ' + si + '</td></tr>' +
          '<tr><td colspan="4" style="font-family:' + ff + ';font-size:' + fs + '">    ii) ' + sii + '</td></tr>' +
          '<tr><td colspan="4" style="font-family:' + ff + ';font-size:' + fs + '">   iii) ' + siii + '</td></tr>' +
          '<tr class="pdoc-empty-row"><td colspan="4"></td></tr>' +
          '<tr>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">    ক) ' + a + '</td>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">খ) ' + b + '</td>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">গ) ' + c + '</td>' +
            '<td style="font-family:' + ff + ';font-size:' + fs + '">ঘ) ' + d + '</td>' +
          '</tr>' +
        '</tbody></table>';
    }

    html += '</div>';
  });

  return html;
}

function showPreview() {
  const mcqBlocks = document.querySelectorAll('.mcq-block');
  if (mcqBlocks.length === 0) { showToast('Add at least one MCQ first.', 'error'); return; }

  const payload  = collectAllData();
  const mcqItems = payload.items.filter(function (it) { return it.type !== 'info'; });
  document.getElementById('preview-body').innerHTML = buildPreviewHTML(mcqItems, payload.font);
  document.getElementById('preview-modal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closePreview() {
  document.getElementById('preview-modal').classList.remove('open');
  document.body.style.overflow = '';
}

document.getElementById('btn-preview').addEventListener('click', showPreview);
document.getElementById('preview-close-btn').addEventListener('click', closePreview);
document.getElementById('preview-modal').addEventListener('click', function (e) {
  if (e.target === this) closePreview();
});

// ── Toast ─────────────────────────────────────────────────────────────────────

function showToast(msg, type) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + (type || 'info') + ' show';
  clearTimeout(el._t);
  el._t = setTimeout(function () { el.className = 'toast'; }, 4500);
}

// =============================================================================
// ── DOCX Generation (pure client-side, OOXML + JSZip) ────────────────────────
// =============================================================================

var _DOCX_FONT = 'Nirmala UI';
var _DOCX_SIZE = 11;

function _xe(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function _wPara(text, bold) {
  const fn  = _xe(_DOCX_FONT);
  const sz  = Math.round(_DOCX_SIZE * 2);
  const ln  = Math.round(_DOCX_SIZE * 20 + 20);
  const b   = bold ? '<w:b/><w:bCs/>' : '';
  const sp  = '<w:spacing w:before="0" w:after="0" w:line="' + ln + '" w:lineRule="atLeast"/>';
  const rpr = '<w:rPr><w:rFonts w:ascii="' + fn + '" w:hAnsi="' + fn + '" w:cs="' + fn + '"/>'
            + b + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr>';
  if (!text) {
    return '<w:p><w:pPr><w:pStyle w:val="Normal"/>' + sp + '</w:pPr></w:p>';
  }
  return '<w:p><w:pPr><w:pStyle w:val="Normal"/>' + sp + '</w:pPr>'
       + '<w:r>' + rpr + '<w:t xml:space="preserve">' + _xe(text) + '</w:t></w:r></w:p>';
}

function _wCell(w, text, span, bold) {
  span = span || 1;
  const spanEl  = span > 1 ? '<w:gridSpan w:val="' + span + '"/>' : '';
  const cellMar = '<w:tcMar>'
               + '<w:top w:w="20" w:type="dxa"/><w:left w:w="80" w:type="dxa"/>'
               + '<w:bottom w:w="20" w:type="dxa"/><w:right w:w="80" w:type="dxa"/>'
               + '</w:tcMar>';
  return '<w:tc>'
       + '<w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + spanEl + cellMar + '</w:tcPr>'
       + _wPara(text, bold)
       + '</w:tc>';
}

function _wRow(heightPt) {
  const cells = Array.prototype.slice.call(arguments, 1).join('');
  const trPr  = heightPt > 0
    ? '<w:trPr><w:trHeight w:val="' + (heightPt * 20) + '" w:hRule="atLeast"/></w:trPr>'
    : '';
  return '<w:tr>' + trPr + cells + '</w:tr>';
}

function _toDxa(percents) {
  const TOTAL = 6980;
  const sum   = percents.reduce(function (a, b) { return a + b; }, 0) || 100;
  const out   = [];
  let used    = 0;
  for (let i = 0; i < percents.length - 1; i++) {
    const v = Math.round(TOTAL * percents[i] / sum);
    out.push(v);
    used += v;
  }
  out.push(TOTAL - used);
  return out;
}

function _tblPr(dxas) {
  const grid = dxas.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('');
  const none = 'w:val="none" w:sz="0" w:space="0" w:color="auto"';
  const brd  = '<w:tblBorders>'
             + '<w:top ' + none + '/><w:left ' + none + '/><w:bottom ' + none + '/><w:right ' + none + '/>'
             + '<w:insideH ' + none + '/><w:insideV ' + none + '/>'
             + '</w:tblBorders>';
  return '<w:tblPr>'
       + '<w:tblStyle w:val="TableGrid"/>'
       + '<w:tblW w:w="6980" w:type="dxa"/>'
       + brd
       + '<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>'
       + '</w:tblPr>'
       + '<w:tblGrid>' + grid + '</w:tblGrid>';
}

function _buildType1(qStr, q, a, b, c, d, dxas, rh) {
  const W = dxas.reduce(function (s, v) { return s + v; }, 0);
  return '<w:tbl>' + _tblPr(dxas)
    + _wRow(rh.q,   _wCell(W,       qStr + q,        2, true))
    + _wRow(rh.opt, _wCell(dxas[0], '    ক) ' + a),  _wCell(dxas[1], 'খ) ' + b))
    + _wRow(rh.opt, _wCell(dxas[0], '     গ) ' + c), _wCell(dxas[1], 'ঘ) ' + d))
    + '</w:tbl>';
}

function _buildType2(qStr, q, a, b, c, d, dxas, rh) {
  const W = dxas.reduce(function (s, v) { return s + v; }, 0);
  return '<w:tbl>' + _tblPr(dxas)
    + _wRow(rh.q,   _wCell(W,       qStr + q,        4, true))
    + _wRow(rh.opt, _wCell(dxas[0], '    ক) ' + a), _wCell(dxas[1], 'খ) ' + b), _wCell(dxas[2], 'গ) ' + c), _wCell(dxas[3], 'ঘ) ' + d))
    + '</w:tbl>';
}

function _buildType3(qStr, q, si, sii, siii, a, b, c, d, dxas, rh) {
  const W = dxas.reduce(function (s, v) { return s + v; }, 0);
  return '<w:tbl>' + _tblPr(dxas)
    + _wRow(rh.q,    _wCell(W, qStr + q,          4, true))
    + _wRow(rh.stmt, _wCell(W, '     i) '  + si,  4))
    + _wRow(rh.stmt, _wCell(W, '    ii) '  + sii, 4))
    + _wRow(rh.stmt, _wCell(W, '   iii) '  + siii, 4))
    + _wRow(0,       _wCell(W, '',                 4))
    + _wRow(rh.opt,  _wCell(dxas[0], '    ক) ' + a), _wCell(dxas[1], 'খ) ' + b), _wCell(dxas[2], 'গ) ' + c), _wCell(dxas[3], 'ঘ) ' + d))
    + '</w:tbl>';
}

function _buildType4(qStr, q, passage, a, b, c, d, rh) {
  const W   = 6980;
  const rhP = rh.passage || 0;
  return '<w:tbl>' + _tblPr([W])
    + _wRow(rh.q,   _wCell(W, qStr + q,        1, true))
    + _wRow(rhP,    _wCell(W, passage))
    + _wRow(rh.opt, _wCell(W, '    ক) ' + a))
    + _wRow(rh.opt, _wCell(W, 'খ) '    + b))
    + _wRow(rh.opt, _wCell(W, 'গ) '    + c))
    + _wRow(rh.opt, _wCell(W, 'ঘ) '    + d))
    + '</w:tbl>';
}

function _docXml(body) {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<w:document'
    + ' xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"'
    + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
    + ' xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    + ' xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"'
    + ' xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml"'
    + ' mc:Ignorable="w14 w15">'
    + '<w:body>'
    + body
    + '<w:p/>'
    + '<w:sectPr>'
    + '<w:pgSz w:w="16840" w:h="11906" w:orient="landscape"/>'
    + '<w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/>'
    + '<w:cols w:num="2" w:space="1440"/>'
    + '<w:docGrid w:linePitch="360"/>'
    + '</w:sectPr>'
    + '</w:body></w:document>';
}

function _contentTypesXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
    + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
    + '<Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>'
    + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
    + '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
    + '</Types>';
}

function _pkgRelsXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
    + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'
    + '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>'
    + '</Relationships>';
}

function _wordRelsXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
    + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>'
    + '</Relationships>';
}

function _stylesXml() {
  const fn   = _xe(_DOCX_FONT);
  const sz   = Math.round(_DOCX_SIZE * 2);
  const none = 'w:val="none" w:sz="0" w:space="0" w:color="auto"';
  const brd  = '<w:top ' + none + '/><w:left ' + none + '/><w:bottom ' + none + '/>'
             + '<w:right ' + none + '/><w:insideH ' + none + '/><w:insideV ' + none + '/>';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<w:styles'
    + ' xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    + ' xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"'
    + ' xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"'
    + ' mc:Ignorable="w14">'
    + '<w:docDefaults><w:rPrDefault><w:rPr>'
    + '<w:rFonts w:ascii="' + fn + '" w:hAnsi="' + fn + '" w:cs="' + fn + '"/>'
    + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/>'
    + '</w:rPr></w:rPrDefault></w:docDefaults>'
    + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal">'
    + '<w:name w:val="Normal"/>'
    + '<w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>'
    + '<w:qFormat/>'
    + '</w:style>'
    + '<w:style w:type="table" w:styleId="TableNormal">'
    + '<w:name w:val="Normal Table"/>'
    + '<w:tblPr><w:tblInd w:w="0" w:type="dxa"/>'
    + '<w:tblCellMar>'
    + '<w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/>'
    + '<w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/>'
    + '</w:tblCellMar></w:tblPr>'
    + '</w:style>'
    + '<w:style w:type="table" w:styleId="TableGrid">'
    + '<w:name w:val="Table Grid"/>'
    + '<w:basedOn w:val="TableNormal"/>'
    + '<w:uiPriority w:val="39"/>'
    + '<w:tblPr><w:tblBorders>' + brd + '</w:tblBorders></w:tblPr>'
    + '</w:style>'
    + '</w:styles>';
}

function _settingsXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
    + '<w:zoom w:percent="100"/>'
    + '<w:defaultTabStop w:val="720"/>'
    + '</w:settings>';
}

function _appXml() {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">'
    + '<Application>MCQ Generator</Application>'
    + '</Properties>';
}

function _coreXml() {
  const dt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<cp:coreProperties'
    + ' xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties"'
    + ' xmlns:dc="http://purl.org/dc/elements/1.1/"'
    + ' xmlns:dcterms="http://purl.org/dc/terms/"'
    + ' xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
    + '<dc:title>MCQ Questions</dc:title>'
    + '<dcterms:created xsi:type="dcterms:W3CDTF">' + dt + '</dcterms:created>'
    + '<dcterms:modified xsi:type="dcterms:W3CDTF">' + dt + '</dcterms:modified>'
    + '</cp:coreProperties>';
}

async function _buildAndDownloadDocx(payload) {
  _DOCX_FONT = payload.font || 'Nirmala UI';
  _DOCX_SIZE = payload.font_size || 11;

  let body = '';

  (payload.items || []).forEach(function (item) {
    if (item.type === 'info') {
      (item.rows || []).forEach(function (row) {
        if (row.trim()) body += _wPara(row.trim());
      });
      return;
    }

    const type = Math.max(1, Math.min(4, parseInt(item.type) || 1));
    const qnum = Math.max(1, Math.min(99, parseInt(item.question_num) || 1));
    const q    = (item.question  || '').trim();
    const a    = (item.option_a  || '').trim();
    const b    = (item.option_b  || '').trim();
    const c    = (item.option_c  || '').trim();
    const d    = (item.option_d  || '').trim();
    const si   = (item.stmt_i   || '').trim();
    const sii  = (item.stmt_ii  || '').trim();
    const siii = (item.stmt_iii || '').trim();
    const pass = (item.passage  || '').trim();

    let rawW = item.col_widths;
    if (!Array.isArray(rawW) || rawW.length === 0) {
      rawW = type === 1 ? [50, 50] : [25, 25, 25, 25];
    }
    const dxas = _toDxa(rawW);

    const rhRaw = item.row_heights || {};
    const rh = {
      q:       Math.max(0, parseInt(rhRaw.q)       || 0),
      opt:     Math.max(0, parseInt(rhRaw.opt)     || 0),
      stmt:    Math.max(0, parseInt(rhRaw.stmt)    || 0),
      passage: Math.max(0, parseInt(rhRaw.passage) || 0),
    };

    const qStr = toBengali(qnum) + ') ';

    if      (type === 1) body += _buildType1(qStr, q, a, b, c, d, dxas, rh);
    else if (type === 2) body += _buildType2(qStr, q, a, b, c, d, dxas, rh);
    else if (type === 3) body += _buildType3(qStr, q, si, sii, siii, a, b, c, d, dxas, rh);
    else if (type === 4) body += _buildType4(qStr, q, pass, a, b, c, d, rh);
  });

  const zip = new JSZip();
  zip.file('[Content_Types].xml',          _contentTypesXml());
  zip.file('_rels/.rels',                  _pkgRelsXml());
  zip.file('word/document.xml',            _docXml(body));
  zip.file('word/_rels/document.xml.rels', _wordRelsXml());
  zip.file('word/styles.xml',              _stylesXml());
  zip.file('word/settings.xml',            _settingsXml());
  zip.file('docProps/app.xml',             _appXml());
  zip.file('docProps/core.xml',            _coreXml());

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 }
  });

  const fileName = ((payload.file_name || 'MCQ_Questions').replace(/[^\w\-. ]/g, '_').trim() || 'MCQ_Questions') + '.docx';
  const url = URL.createObjectURL(blob);
  const a_  = document.createElement('a');
  a_.href     = url;
  a_.download = fileName;
  document.body.appendChild(a_);
  a_.click();
  setTimeout(function () {
    document.body.removeChild(a_);
    URL.revokeObjectURL(url);
  }, 1000);
}
