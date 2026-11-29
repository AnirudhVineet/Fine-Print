import { useEffect, useRef, useState } from 'react';
import { Dices } from 'lucide-react';
import type { WordList } from '../../shared/types';
import { api, wordsFor } from '../kit/api';
import { BottomSheet } from '../kit/BottomSheet';
import { haptic, useReducedMotion } from '../kit/hooks';
import { useToast } from '../kit/Toast';
import { useGame } from './ctx';

const Wheel = ({ label, words, idx, onPick }: { label: string; words: string[]; idx: number; onPick: (i: number) => void }) => {
  const reduced = useReducedMotion();
  const [spinning, setSpinning] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearInterval(timer.current), []);
  const spin = () => {
    if (spinning || words.length === 0) return;
    const end = Math.floor(Math.random() * words.length);
    if (reduced) return onPick(end);
    setSpinning(true);
    let n = 0;
    timer.current = window.setInterval(() => {
      n++;
      haptic(4);
      onPick(n >= 12 ? end : Math.floor(Math.random() * words.length));
      if (n >= 12) {
        clearInterval(timer.current);
        setSpinning(false);
      }
    }, 55);
  };
  return (
    <button
      className="fp-btn"
      onClick={spin}
      aria-label={`${label}: ${words[idx] ?? ''}. Tap to spin.`}
      style={{ flex: 1, flexDirection: 'column', minHeight: 96, gap: 2 }}
    >
      <span className="fp-label">{label}</span>
      <span className="fp-display" style={{ fontSize: 20, fontWeight: 700, opacity: spinning ? 0.6 : 1 }}>
        {words[idx] ?? '…'}
      </span>
      <span className="fp-muted" style={{ fontSize: 12 }}>
        <Dices size={12} style={{ display: 'inline' }} /> tap to spin
      </span>
    </button>
  );
};

export const Naming = ({ signature, open, onClose }: { signature: string | null; open: boolean; onClose: (name?: string) => void }) => {
  const { scenario } = useGame();
  const toast = useToast();
  const [w, setW] = useState<WordList | null>(null);
  const [a, setA] = useState(0);
  const [n, setN] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open && !w) void wordsFor(scenario.skin).then(setW);
  }, [open, w, scenario.skin]);

  const file = () => {
    const adj = w?.adjectives[a];
    const noun = w?.nouns[n];
    if (!signature || !adj || !noun) return;
    setBusy(true);
    api.name({ signature, adjective: adj, noun }).then(
      (r) => {
        setBusy(false);
        toast(`Filed: ${r.name}`);
        onClose(r.name);
      },
      () => {
        setBusy(false);
        toast('Lost the paperwork. Retry?', { label: 'Retry', run: file });
      },
    );
  };
  return (
    <BottomSheet open={open} onClose={() => onClose()} title="Name your loophole">
      <div className="fp-display" style={{ fontSize: 22, fontWeight: 700, textAlign: 'center', margin: '4px 0 12px' }}>
        The {w?.adjectives[a] ?? '…'} {w?.nouns[n] ?? '…'}
      </div>
      <div className="fp-row">
        <Wheel label="Adjective" words={w?.adjectives ?? []} idx={a} onPick={setA} />
        <Wheel label="Noun" words={w?.nouns ?? []} idx={n} onPick={setN} />
      </div>
      <button className="fp-btn fp-primary" style={{ width: '100%', minHeight: 56, marginTop: 12 }} disabled={busy || !w} onClick={file}>
        File the precedent
      </button>
    </BottomSheet>
  );
};
