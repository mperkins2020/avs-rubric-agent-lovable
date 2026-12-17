import { fields, decide, sensitiveFields, type Selections } from "@/lib/enterpriseTrialReview";

type Field = HTMLElement & HTMLInputElement & HTMLSelectElement & HTMLDetailsElement;
type Score = { n: number; title: string; kind: string; x: Selections };

const context = ['plan', 'alt', 'group', 'source'];
const decision = ['final', 'signal', 'date'];
const shared = ['rating', 'right', 'missing'];
const sampleNotes = [
  'Expand our AI search content to attract finance teams.',
  'More trials come in while current buyers put deployment on hold because they lack staff.',
  'Finance team reviewing supplier invoices',
  'Sample · On day 10, four colleagues had each reviewed invoices twice. The finance lead confirmed faster approvals and a shortage of implementation staff. Both owners can meet Friday.',
];
const scale = ['Skip rating', '1 · Would lead me astray', '2 · Missed important context', '3 · Useful but familiar', '4 · Clarified my next step', '5 · Changed my decision for the better'];

/** Static handoff markup only; user text is assigned with textContent, never HTML. */
export function mountWorksheet(root: HTMLElement) {
  // All IDs and listeners are scoped to this worksheet, not the invitation or AVS.
  const $ = (id: string) => root.querySelector<HTMLElement>(`#${id}`) as Field;
  let unsaved = false;
  let sample = false;
  let original: Selections | null = null;
  let whatIf = '';
  const scores = new Map<string, Score>();

  // The first checklist never preselects an answer; the comparison starts from the original.
  function build(id: string, p: string, placeholder: boolean) {
    $(id).innerHTML = fields.map(([q, ...opts], i) => '<label>' + q + '<select id="' + p + i + '">' + (placeholder ? '<option>Choose one</option>' : '') + opts.map(o => '<option>' + o + '</option>').join('') + '</select></label>').join('');
  }
  build('inputs', 'a', true); build('changes', 'b', false);
  const chosen = () => fields.map((_, i) => $('a' + i).selectedIndex - 1);
  const changed = () => fields.map((_, i) => $('b' + i).selectedIndex) as Selections;
  const answers = (x: number[]) => x.map((v, i) => fields[i][0] + ' ' + (v < 0 ? 'Not selected' : fields[i][v + 1])).join('\n');
  const lines = (ids: string[]) => ids.map(k => ($(k).parentElement?.firstChild?.textContent ?? '') + '\n' + ($(k).value.trim() || 'Open')).join('\n\n');
  const explain = (x: Selections) => decide(x).join('\n\n') + '\n\n' + answers(x);

  /** Recommendation, decisive evidence and what would change it, in that order. */
  function render(box: HTMLElement, x: Selections, head: string[] = []) {
    box.replaceChildren();
    const add = (tag: string, text: string) => { const e = document.createElement(tag); e.textContent = text; box.append(e); };
    const [title, reason, action] = decide(x), pivots = sensitiveFields(x);
    head.forEach(t => add('p', t));
    add('h3', title); add('p', action);
    add('h4', 'Decisive evidence'); add('p', reason);
    add('h4', 'What would change it');
    add('p', pivots.length ? 'A different answer to: ' + pivots.map(i => fields[i][0]).join(' ') : 'No single answer changes this suggestion.');
  }

  function score(id: 'A' | 'B', x: Selections | null) {
    const box = $('score' + id); box.replaceChildren(); if (!x) return;
    const key = id + x.join(''), title = decide(x)[0], label = document.createElement('label'), sel = document.createElement('select');
    label.textContent = 'How useful is this for your decision?';
    sel.setAttribute('aria-label', label.textContent + (id === 'A' ? ' Original suggestion' : ' With your change'));
    scale.forEach(t => sel.add(new Option(t, t)));
    sel.selectedIndex = scores.get(key)?.n || 0;
    sel.onchange = () => { if (sel.selectedIndex) scores.set(key, { n: sel.selectedIndex, title, kind: id === 'A' ? 'Original' : 'Exception', x }); else scores.delete(key); dirty(); };
    label.append(sel); box.append(label);
  }

  /** A second result appears only after a real change from the original. */
  function compare() {
    if (!original) return;
    const x = changed(), was = original;
    const delta = x.map((v, i) => v === was[i] ? '' : fields[i][was[i] + 1] + ' → ' + fields[i][v + 1]).filter(Boolean);
    const head = delta.length ? [decide(x)[0] === decide(was)[0] ? 'Same recommendation' : 'Recommendation changed', ...delta] : [];
    $('second').hidden = !delta.length;
    if (delta.length) render($('new'), x, head); else $('new').replaceChildren();
    whatIf = delta.length ? head.join('\n') + '\n\n' + explain(x) : '';
    score('B', delta.length ? x : null);
    $('brief').hidden = true;
  }
  const reset = () => { if (!original) return; original.forEach((v, i) => $('b' + i).selectedIndex = v); compare(); };

  const ratings = (priv: boolean) => [...scores.values()].map((r, i) => (i + 1) + '. ' + r.kind + ' · ' + r.title + ' · ' + r.n + '/5' + (priv ? '\n' + r.x.map((v, j) => fields[j][v + 1]).join(' / ') : '')).join('\n') || 'No ratings yet';
  /** Feedback file: version, rated titles and scores, overall assessment, two answers. Nothing else. */
  const feedback = () => 'ValueTempo reader feedback v0.5.7\n1 = would lead me astray · 5 = changed my decision for the better\n' + ratings(false) + '\n\n' + lines(shared);
  const record = () => ['ValueTempo v0.5.7 · Private review', sample ? 'Example trial · sample data' : '', lines(context), answers(chosen()),
    $('confirm').checked ? 'Checklist confirmed' : 'Checklist pending',
    $('result').hidden || !original ? 'Recommendation pending' : ['Original', explain(original), 'What if?', whatIf || 'No change tested'].join('\n'),
    lines(['exception']), ratings(true), lines(decision), lines(shared)].filter(Boolean).join('\n\n');

  function warn(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = ''; }
  function dirty() {
    unsaved = true; window.addEventListener('beforeunload', warn);
    $('done').hidden = true; $('status').textContent = 'Unsaved changes. Save before closing.';
    $('preview').textContent = feedback();
    if (!$('brief').hidden) $('out').textContent = record();
  }
  /** Only a changed selection or checklist withdraws the suggestion; notes never do. */
  const invalidate = (e: Event) => {
    const id = (e.target as HTMLElement).id;
    if (/^a\d$/.test(id) || context.includes(id)) { sample = false; $('sample').hidden = true; }
    if (/^a\d$/.test(id) || id === 'confirm') {
      $('result').hidden = true; $('brief').hidden = true; original = null;
      if (id !== 'confirm') $('confirm').checked = false;
    }
  };

  $('start').onclick = () => { $('s1').scrollIntoView(); $('plan').focus({ preventScroll: true }); };
  $('demo').onclick = () => {
    const entered = chosen().some(v => v >= 0) || [...context, ...decision, 'right', 'missing', 'exception'].some(k => $(k).value) || scores.size > 0 || $('rating').selectedIndex > 0;
    if (entered && !confirm('Replace your entries and ratings with the example? Cancel to save your work first.')) return;
    scores.clear(); original = null; whatIf = '';
    [...decision, 'right', 'missing', 'exception'].forEach(k => $(k).value = '');
    context.forEach((k, i) => $(k).value = sampleNotes[i]);
    [2, 1, 1, 1].forEach((v, i) => $('a' + i).selectedIndex = v + 1);
    $('rating').selectedIndex = 0; $('confirm').checked = false; $('result').hidden = true; $('brief').hidden = true;
    $('more1').open = true; $('more2').open = true;
    sample = true; $('sample').hidden = false;
    dirty(); $('s1').scrollIntoView();
  };
  $('run').onclick = () => {
    const x = chosen();
    if (x.some(v => v < 0) || !$('confirm').checked) {
      $('warning').textContent = 'Choose an answer for each of the four questions and confirm the checklist. You can mark an assumption as unknown.';
      return;
    }
    $('warning').textContent = ''; original = x as Selections;
    render($('base'), original); $('why').textContent = answers(original); score('A', original);
    $('compare').open = false; $('result').hidden = false; reset(); dirty();
    $('result').scrollIntoView();
  };
  $('reset').onclick = () => { reset(); dirty(); };
  $('changes').onchange = () => { compare(); dirty(); };
  $('make').onclick = () => { $('out').textContent = record(); $('brief').hidden = false; $('brief').scrollIntoView(); };
  $('feedback').onclick = () => downloadText('VT-feedback.txt', feedback());
  $('save').onclick = $('local').onclick = () => { downloadText('VT-private-review.txt', record()); $('status').textContent = 'Check your Downloads folder before closing.'; $('done').hidden = false; };
  $('done').onclick = () => { unsaved = false; window.removeEventListener('beforeunload', warn); $('status').textContent = 'Local copy confirmed. Nothing sent.'; $('done').hidden = true; };
  $('print').onclick = () => window.print();
  $('preview').textContent = feedback();
  root.addEventListener('input', dirty);
  root.addEventListener('input', invalidate);
  // Downloads and email drafts keep the tab open, so they never trigger the leave warning.
  const leave = (event: MouseEvent) => {
    const link = (event.target as Element).closest('a');
    if (unsaved && link && !link.hasAttribute('download') && !link.getAttribute('href')?.startsWith('mailto:') && !window.confirm('Leave this review without saving? Cancel to save your work first.')) {
      event.preventDefault(); event.stopPropagation();
    }
  };
  document.addEventListener('click', leave, true);
  return () => {
    root.removeEventListener('input', dirty);
    root.removeEventListener('input', invalidate);
    document.removeEventListener('click', leave, true);
    window.removeEventListener('beforeunload', warn);
    root.querySelectorAll<HTMLElement>('button, select, input, textarea, #changes').forEach(el => {
      el.onclick = null; el.onchange = null;
    });
  };
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
