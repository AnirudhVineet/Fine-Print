/**
 * Inline (feed) entry, fixed 512px. Deliberately framework-free: React DOM alone busts the 40 KB gz budget.
 * Tap only, no scrolling, no motion lib, no web fonts. Entrance animation is CSS-only (.fp-stamp).
 */
import './index.css';
import { requestExpandedMode } from '@devvit/web/client';
import { formatCountdown } from '../shared/day';
import { scenarioById } from '../shared/scenarios';
import type { InlineResponse } from '../shared/types';
import { api } from './kit/api';

type Kid = string | Node | null | false;
const h = (tag: string, cls: string, ...kids: Kid[]): HTMLElement => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const k of kids) if (k) e.append(k);
  return e;
};
const mono = 'font-family:var(--font-mono)';

const root = document.getElementById('root');
const mount = (...kids: Node[]) => {
  if (!root) return;
  const wrap = h('div', '');
  wrap.style.cssText = `${mono};height:100%;max-height:512px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:16px;background:var(--desk);color:var(--ink);box-sizing:border-box`;
  wrap.append(...kids);
  root.replaceChildren(wrap);
};

const btn = (label: string, primary: boolean, on: (e: MouseEvent) => void): HTMLElement => {
  const b = h('button', `fp-btn ${primary ? 'fp-primary' : ''}`, label);
  b.style.cssText = `width:100%;min-height:${primary ? 56 : 44}px;${primary ? 'font-size:18px;' : 'border:0;background:none;color:var(--ink-muted);font-size:14px;'}${mono}`;
  b.addEventListener('click', on);
  return b;
};
const expand = (e: MouseEvent) => requestExpandedMode(e, 'game');
const line = (txt: string, muted = false) => {
  const d = h('div', muted ? 'fp-muted' : '', txt);
  d.style.fontSize = '14px';
  return d;
};
const head = (left: Node, right?: HTMLElement) => {
  const r = h('div', 'fp-row');
  r.style.justifyContent = 'space-between';
  r.append(left);
  if (right) r.append(right);
  return r;
};
const dots = (n: number) => '●'.repeat(n) + '○'.repeat(Math.max(0, 5 - n));

const skeleton = () => {
  const s = (hgt: number, w = '100%') => {
    const d = h('div', 'fp-skel');
    d.style.cssText = `height:${hgt}px;width:${w}`;
    return d;
  };
  mount(s(20, '60%'), s(32, '80%'), s(14), s(14, '70%'), s(56));
};

const render = (d: InlineResponse): void => {
  const s = scenarioById(d.scenarioId);
  const me = d.me;
  const body = h('div', '');
  body.style.cssText = 'display:grid;gap:8px';
  const countdown = h('span', 'fp-display', `◷ ${formatCountdown(d.msToRollover)}`);
  const end = Date.now() + d.msToRollover;
  setInterval(() => {
    countdown.textContent = `◷ ${formatCountdown(end - Date.now())}`;
  }, 1000);

  const title = h('div', 'fp-display', s?.title ?? 'Fine Print');
  title.style.cssText = 'font-size:24px;font-weight:700';
  if (s?.twist && d.isToday) {
    const tw = h('div', '', `${s.twist.icon} Tonight: ${s.twist.title}`);
    tw.style.cssText = 'font-size:14px;font-weight:700;color:var(--gold);font-family:var(--font-ui);margin-top:2px';
    title.append(tw);
  }
  const stamp = h('span', 'fp-stamp', `Case Nº ${d.caseNo}`);

  if (!d.isToday) {
    const v = d.verdict;
    body.append(
      h('div', 'fp-row', h('span', 'fp-label', `Case Nº ${d.caseNo} · closed`)),
      title,
      line(v?.topMaker ? `Best note: u/${v.topMaker.username}  +${v.topMaker.final}` : 'No best note.'),
      line(v?.precedent ? `Loophole: "${v.precedent.name}" — u/${v.precedent.finder}` : 'No loophole named.', true),
      line(v?.myRank ? `You: #${v.myRank} of ${v.total}` : `${v?.total ?? 0} notes filed.`),
    );
    mount(body, btn('See results', true, expand), btn("Today's case →", false, expand));
    return;
  }

  const kids = s ? s.baseQueue.map((c) => c.traits.map((t) => s.traits.find((x) => x.id === t)?.icon ?? '').join('') || '🧳') : [];
  const preview = h('div', 'fp-row');
  preview.style.flexWrap = 'wrap';
  for (const k of kids) {
    const t = h('span', 'fp-token', k);
    preview.append(t);
  }

  if (!me) {
    body.append(head(stamp, countdown), title, line("Step 1: seat tonight's guests"), preview, line(`${d.counts.laws} notes · ${d.counts.breaches} cheats`, true));
    mount(body, btn('Log in to play', true, expand), btn("See today's case →", false, expand));
    return;
  }
  if (me.signed) {
    body.append(
      head(stamp, countdown),
      h('div', 'fp-display', 'Your note ✒ locked in'),
      line(`Your note: ${me.breachesOnMyLaw} cheats so far`),
      line(`Cheats left: ${dots(me.subpoenasLeft)}`),
      line(`🔥 streak ${me.streak}`, true),
    );
    mount(body, btn('🦦 Cheat a note →', true, expand), btn('See your results →', false, expand));
    return;
  }
  body.append(
    head(stamp, countdown),
    title,
    line("Step 1: seat tonight's guests"),
    preview,
    line(`${d.counts.laws} notes · ${d.counts.breaches} cheats`, true),
  );
  mount(body, btn('🛎 Start your shift', true, expand), btn('🦦 Cheat a note →', false, expand));
};

const load = (): void => {
  skeleton();
  api.inline().then(render, () => {
    const msg = h('div', 'fp-display', 'Lost the paperwork.');
    msg.style.fontSize = '20px';
    mount(msg, btn('Retry', true, load));
  });
};
load();
