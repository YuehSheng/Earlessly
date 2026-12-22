import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Copy, Share2, ClipboardPaste, X, Check } from 'lucide-react';
import { DrumPattern, DrumSlot, DrumVoice } from '../types';
import { DRUM_VOICE_LABELS, DRUM_VOICE_ORDER } from '../utils/audio/drums';
import { SharedPattern, encodeLink, exportText, parseShared } from '../utils/drumNotation';

const SLOTS: DrumSlot[] = ['A', 'B', 'C', 'D'];

// ---------- shared modal shell ----------

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.45)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full sm:max-w-lg p-4 rounded-t-2xl sm:rounded-2xl animate-slide-up max-h-[90vh] overflow-y-auto"
        style={{ background: 'var(--bg-card)', border: '1px solid var(--bd)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-bold">{title}</span>
          <button onClick={onClose} className="btn-ghost w-9 h-9 flex items-center justify-center" aria-label="關閉">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
};

const copyText = async (text: string, fallbackEl: HTMLTextAreaElement | null): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!fallbackEl) return false;
    fallbackEl.focus();
    fallbackEl.select();
    try { return document.execCommand('copy'); } catch { return false; }
  }
};

export const toShared = (p: DrumPattern): SharedPattern => ({
  bpm: p.bpm,
  swing: p.swing,
  subdivisions: p.subdivisions,
  tracks: p.tracks
    .filter(t => t.steps.some(Boolean))
    .map(t => ({ voice: t.voice, steps: t.steps, sound: t.sound, volume: t.volume })),
});

const btnBase = 'h-11 px-4 rounded-xl text-sm font-bold cursor-pointer transition-all flex items-center justify-center gap-2';
const primaryStyle = { background: 'var(--primary-bg)', border: '1px solid var(--primary)', color: 'var(--primary-sub)' };
const plainStyle = { background: 'var(--input-bg)', border: '1px solid var(--bd)', color: 'var(--tx)' };

// ---------- export ----------

export const ExportDialog: React.FC<{ slot: DrumSlot; pattern: DrumPattern; onClose: () => void }> = ({ slot, pattern, onClose }) => {
  const [copied, setCopied] = useState<'link' | 'text' | null>(null);
  const [showText, setShowText] = useState(false);
  const linkRef = useRef<HTMLTextAreaElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const shared = useMemo(() => toShared(pattern), [pattern]);
  const empty = shared.tracks.length === 0;
  const link = useMemo(() => encodeLink(shared), [shared]);
  const text = useMemo(() => exportText(shared), [shared]);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const onCopy = async (what: 'link' | 'text') => {
    const ok = what === 'link'
      ? await copyText(link, linkRef.current)
      : await copyText(text, textRef.current);
    if (ok) {
      setCopied(what);
      setTimeout(() => setCopied(null), 1800);
    }
  };
  const onShare = async () => {
    try { await navigator.share({ url: link }); } catch { /* cancelled */ }
  };

  return (
    <Modal title={`分享 Pattern ${slot}`} onClose={onClose}>
      {empty ? (
        <p className="text-sm text-tx-muted">這個槽還沒有任何音符。</p>
      ) : (
        <>
          <p className="text-xs text-tx-muted mb-2">對方點連結就能打開這個鼓譜。</p>
          {/* Hidden textarea only used as a copy fallback. */}
          <textarea ref={linkRef} readOnly value={link} className="sr-only" tabIndex={-1} aria-hidden="true" />
          <div className="flex gap-2">
            <button onClick={() => onCopy('link')} className={`${btnBase} flex-1`} style={primaryStyle}>
              {copied === 'link' ? <><Check size={16} /> 已複製</> : <><Copy size={16} /> 複製連結</>}
            </button>
            {canShare && (
              <button onClick={onShare} className={`${btnBase} flex-1`} style={plainStyle}>
                <Share2 size={16} /> 分享
              </button>
            )}
          </div>

          <button
            onClick={() => setShowText(v => !v)}
            aria-expanded={showText}
            className="mt-4 text-[11px] text-tx-muted cursor-pointer flex items-center gap-1 hover:text-tx"
          >
            <span className="inline-block transition-transform" style={{ transform: showText ? 'rotate(90deg)' : 'none' }}>▸</span>
            文字譜
          </button>
          {showText && (
            <div className="mt-2">
              <textarea
                ref={textRef}
                readOnly
                value={text}
                rows={Math.min(10, text.split('\n').length)}
                className="w-full rounded-lg p-2 text-xs leading-relaxed resize-none"
                style={{ background: 'var(--input-bg)', border: '1px solid var(--bd)', color: 'var(--tx)', fontFamily: 'inherit' }}
                onFocus={e => e.currentTarget.select()}
              />
              <button onClick={() => onCopy('text')} className="btn-ghost px-3 py-2 mt-1 text-xs flex items-center gap-1.5">
                {copied === 'text' ? <><Check size={13} /> 已複製</> : <><Copy size={13} /> 複製文字譜</>}
              </button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
};

// ---------- import ----------

interface ImportDialogProps {
  activeSlot: DrumSlot;
  blankSlots: DrumSlot[];
  initialText?: string;
  fromLink?: boolean;
  onImport: (slot: DrumSlot, shared: SharedPattern) => void;
  onClose: () => void;
}

export const ImportDialog: React.FC<ImportDialogProps> = ({ activeSlot, blankSlots, initialText = '', fromLink, onImport, onClose }) => {
  const [text, setText] = useState(initialText);
  const [target, setTarget] = useState<DrumSlot>(() => blankSlots[0] ?? activeSlot);
  const result = useMemo(() => parseShared(text), [text]);
  const canReadClipboard = typeof navigator !== 'undefined' && !!navigator.clipboard?.readText;
  // Track chosen for each line whose name we don't know (e.g. 扁鼓). '' = skip.
  const [picks, setPicks] = useState<Record<string, DrumVoice | ''>>({});
  const keyOf = (u: { line: number; label: string }) => `${u.line}:${u.label}`;

  const pasteFromClipboard = async () => {
    try { setText(await navigator.clipboard.readText()); } catch { /* denied — user can paste manually */ }
  };

  // Resolve picks: a stored pick if still free, otherwise the first free track.
  const assigned = useMemo(() => {
    const used = new Set<DrumVoice>(result.pattern?.tracks.map(t => t.voice) ?? []);
    const out: Record<string, DrumVoice | ''> = {};
    result.unknown.forEach(u => {
      const k = keyOf(u);
      const stored = picks[k];
      let v: DrumVoice | '' = '';
      if (stored === '') v = '';
      else if (stored && !used.has(stored)) v = stored;
      else v = DRUM_VOICE_ORDER.find(x => !used.has(x)) ?? '';
      if (v) used.add(v);
      out[k] = v;
    });
    return out;
  }, [result, picks]);

  const p: SharedPattern | null = result.pattern
    ? {
      ...result.pattern,
      tracks: [
        ...result.pattern.tracks,
        ...result.unknown
          .filter(u => assigned[keyOf(u)])
          .map(u => {
            const voice = assigned[keyOf(u)] as DrumVoice;
            return { voice, steps: u.steps, ...(u.sound && u.sound !== voice ? { sound: u.sound } : {}) };
          }),
      ],
    }
    : null;
  const summary = p
    ? [
      p.tracks.map(t => DRUM_VOICE_LABELS[t.voice] + (t.sound ? `（${DRUM_VOICE_LABELS[t.sound]}）` : '')).join('、'),
      `${p.subdivisions.length} 拍`,
      p.bpm ? `BPM ${p.bpm}` : 'BPM 沒寫，用 110',
    ].join('｜')
    : '';
  const overwrites = !blankSlots.includes(target);

  return (
    <Modal title={fromLink ? '有人分享了鼓譜' : '匯入鼓譜'} onClose={onClose}>
      {!fromLink && (
        <>
          <p className="text-[11px] text-tx-muted mb-2">
            貼上連結或文字譜。
          </p>
          <textarea
            value={text}
            onChange={e => setText(e.target.value)}
            rows={6}
            placeholder={'Snare：ＯＯＯＯ　Ｏ＿＿Ｏ　Ｏ＿Ｏ＿　Ｏ＿＿＿\nGong：Ｏ＿＿＿　＿＿＿＿　＿＿＿＿　＿＿＿＿'}
            className="w-full rounded-lg p-2 text-xs leading-relaxed"
            style={{ background: 'var(--input-bg)', border: '1px solid var(--bd)', color: 'var(--tx)', fontFamily: 'inherit' }}
          />
          {canReadClipboard && (
            <button onClick={pasteFromClipboard} className="btn-ghost px-3 py-2 mt-1 text-xs flex items-center gap-1.5">
              <ClipboardPaste size={13} /> 從剪貼簿貼上
            </button>
          )}
        </>
      )}

      {p && p.tracks.length > 0 && (
        <div className="mt-3 card-inner p-2.5 text-xs">
          <div className="font-bold mb-0.5">會匯入</div>
          <div className="text-tx-muted">{summary}</div>
        </div>
      )}
      {result.unknown.length > 0 && (
        <div className="mt-3 space-y-2">
          <div className="text-xs font-bold">這些名稱要放到哪一軌？</div>
          {result.unknown.map(u => {
            const k = keyOf(u);
            const takenElsewhere = new Set<DrumVoice>([
              ...(result.pattern?.tracks.map(t => t.voice) ?? []),
              ...result.unknown.filter(o => keyOf(o) !== k).map(o => assigned[keyOf(o)]).filter((v): v is DrumVoice => !!v),
            ]);
            return (
              <label key={k} className="flex items-center gap-2 text-xs">
                <span className="w-16 shrink-0 font-bold truncate">{u.label}</span>
                <span className="text-tx-muted">→</span>
                <select
                  value={assigned[k]}
                  onChange={e => setPicks(prev => ({ ...prev, [k]: e.target.value as DrumVoice | '' }))}
                  className="flex-1 h-10 rounded-lg px-2 text-sm"
                  style={{ background: 'var(--input-bg)', border: '1px solid var(--bd)', color: 'var(--tx)' }}
                >
                  <option value="">不匯入</option>
                  {DRUM_VOICE_ORDER.map(v => (
                    <option key={v} value={v} disabled={takenElsewhere.has(v)}>{DRUM_VOICE_LABELS[v]}</option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      )}
      {result.error && text.trim() && (
        <p className="mt-3 text-xs" style={{ color: 'var(--status-danger)' }}>{result.error}</p>
      )}
      {result.warnings.length > 0 && (
        <ul className="mt-2 space-y-1 text-[11px]" style={{ color: 'var(--status-warning)' }}>
          {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
        </ul>
      )}

      {p && p.tracks.length > 0 && (
        <>
          <div className="mt-4 flex items-center gap-2">
            <span className="label shrink-0">放到</span>
            <div role="group" className="flex card-inner p-1 gap-1">
              {SLOTS.map(s => {
                const active = target === s;
                return (
                  <button
                    key={s}
                    onClick={() => setTarget(s)}
                    aria-pressed={active}
                    className="w-11 h-10 rounded-md text-sm font-extrabold cursor-pointer transition-all relative"
                    style={active ? primaryStyle : { background: 'transparent', color: 'var(--tx-muted)' }}
                  >
                    {s}
                    {!blankSlots.includes(s) && (
                      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style={{ background: 'var(--primary)', opacity: 0.7 }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          {overwrites && (
            <p className="text-[11px] text-tx-muted mt-1.5">Pattern {target} 裡已經有東西，匯入會取代它。</p>
          )}
          <button
            onClick={() => onImport(target, p)}
            className={`${btnBase} w-full mt-3`}
            style={primaryStyle}
          >
            匯入到 Pattern {target}
          </button>
        </>
      )}
    </Modal>
  );
};
