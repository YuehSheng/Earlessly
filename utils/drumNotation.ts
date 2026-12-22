// Text + link format for sharing drum patterns (e.g. pasting into LINE).
//
// Text format (one track per line, one group per beat, full-width so columns
// line up in chat apps):
//   耳孔無有力 鼓譜
//   BPM 55｜8 拍
//   Snare：ＯＯＯＯ　Ｏ＿＿Ｏ　…
//   Cymbal（Xiang 音色）：Ｏ＿＿＿　…
//   用耳孔無有力打開：https://…/#drum=…
//
// The link carries an exact copy (incl. sound swaps and volumes); the text is
// for people to read and can also be pasted back in. Import prefers the link
// when both are present.

import { DrumVoice } from '../types';
import { DRUM_VOICE_ORDER, DRUM_VOICE_LABELS } from './audio/drums';

export interface SharedTrack {
  voice: DrumVoice;
  steps: boolean[];
  sound?: DrumVoice;
  volume?: number;
}

export interface SharedPattern {
  bpm?: number;
  swing?: number;
  subdivisions: number[];
  tracks: SharedTrack[];
}

// A text line whose name isn't a known track (e.g. 扁鼓, 堂鼓); the import
// dialog lets the user pick which track it goes on.
export interface UnknownLine {
  line: number;
  label: string;
  steps: boolean[];
  sound?: DrumVoice;
}

export interface ParseResult {
  pattern: SharedPattern | null;
  source: 'link' | 'text' | null;
  warnings: string[];
  unknown: UnknownLine[];
  error?: string;
}

const HIT = 'Ｏ';
const REST = '＿';
const BEAT_GAP = '\u3000'; // full-width space

const HIT_CHARS = new Set([...'OoＯｏXxＸｘ●○◯*＊']);
const REST_CHARS = new Set([...'_＿-－.．・·']);

// Names people may type at the start of a line → track.
const ALIASES: Record<string, DrumVoice> = {
  大鼓: 'kick', 鼓: 'snare', 小鼓: 'snare',
  鑼: 'gong', 锣: 'gong',
  小鈔: 'cymbal', 小鈸: 'cymbal', 鈔: 'cymbal', 鈸: 'cymbal', 钹: 'cymbal',
  響盞: 'xiang', 响盏: 'xiang',
  牛鈴: 'cowbell', 拍手: 'clap',
};

const lookupVoice = (name: string): DrumVoice | null => {
  const n = name.trim();
  if (!n) return null;
  if (ALIASES[n]) return ALIASES[n];
  const low = n.toLowerCase();
  for (const v of DRUM_VOICE_ORDER) {
    if (v.toLowerCase() === low || DRUM_VOICE_LABELS[v].toLowerCase() === low) return v;
  }
  return null;
};

const LINK_KEY = 'drum=';

// ---------- link ----------

const toBase64Url = (s: string) => {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (s: string) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
};

// 4 steps per hex digit keeps links short.
const stepsToHex = (steps: boolean[]): string => {
  let out = '';
  for (let i = 0; i < steps.length; i += 4) {
    let n = 0;
    for (let k = 0; k < 4; k++) n = (n << 1) | (steps[i + k] ? 1 : 0);
    out += n.toString(16);
  }
  return out;
};
const hexToSteps = (hex: string, total: number): boolean[] =>
  Array.from({ length: total }, (_, i) => {
    const n = parseInt(hex[i >> 2] ?? '0', 16);
    return Number.isNaN(n) ? false : ((n >> (3 - (i & 3))) & 1) === 1;
  });

export const shareBaseUrl = (): string => `${location.origin}${location.pathname}`;

export const encodeLink = (p: SharedPattern, baseUrl = shareBaseUrl()): string => {
  const t: Record<string, string> = {};
  const snd: Record<string, string> = {};
  const vol: Record<string, number> = {};
  p.tracks.forEach(tr => {
    t[tr.voice] = stepsToHex(tr.steps);
    if (tr.sound && tr.sound !== tr.voice) snd[tr.voice] = tr.sound;
    if (tr.volume !== undefined && Math.abs(tr.volume - 0.8) > 0.001) vol[tr.voice] = Math.round(tr.volume * 100) / 100;
  });
  const payload: Record<string, unknown> = { v: 1, bpm: p.bpm, sub: p.subdivisions, t };
  if (p.swing) payload.sw = Math.round(p.swing * 100) / 100;
  if (Object.keys(snd).length) payload.snd = snd;
  if (Object.keys(vol).length) payload.vol = vol;
  return `${baseUrl}#${LINK_KEY}${toBase64Url(JSON.stringify(payload))}`;
};

const isVoice = (v: unknown): v is DrumVoice => typeof v === 'string' && (DRUM_VOICE_ORDER as string[]).includes(v);

// Accepts a whole URL, a hash, or any text containing "#drum=…".
export const decodeLink = (input: string): SharedPattern | null => {
  const m = input.match(/[#&]drum=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const data = JSON.parse(fromBase64Url(m[1]));
    const sub: unknown = data?.sub;
    if (!Array.isArray(sub) || !sub.length || sub.length > 16 || !sub.every(n => Number.isInteger(n) && n >= 1 && n <= 8)) return null;
    const total = (sub as number[]).reduce((a, b) => a + b, 0);
    const tracks: SharedTrack[] = [];
    for (const [voice, str] of Object.entries(data.t ?? {})) {
      if (!isVoice(voice) || typeof str !== 'string') continue;
      const steps = hexToSteps(str, total);
      const tr: SharedTrack = { voice, steps };
      const s = data.snd?.[voice];
      if (isVoice(s)) tr.sound = s;
      const vol = data.vol?.[voice];
      if (typeof vol === 'number' && vol >= 0 && vol <= 1) tr.volume = vol;
      tracks.push(tr);
    }
    const bpm = typeof data.bpm === 'number' && data.bpm >= 20 && data.bpm <= 300 ? Math.round(data.bpm) : undefined;
    const swing = typeof data.sw === 'number' && data.sw >= 0 && data.sw <= 0.5 ? data.sw : undefined;
    return { bpm, swing, subdivisions: sub as number[], tracks };
  } catch {
    return null;
  }
};

// ---------- text ----------

export const exportText = (p: SharedPattern, opts: { link?: string } = {}): string => {
  const lines: string[] = ['耳孔無有力 鼓譜'];
  const meta = [`BPM ${p.bpm ?? ''}`.trim(), `${p.subdivisions.length} 拍`];
  if (p.swing) meta.push(`Swing ${Math.round(p.swing * 100)}%`);
  lines.push(meta.join('｜'));
  const offs: number[] = [];
  let acc = 0;
  p.subdivisions.forEach(s => { offs.push(acc); acc += s; });
  p.tracks.forEach(tr => {
    const groups = p.subdivisions.map((s, b) =>
      Array.from({ length: s }, (_, k) => (tr.steps[offs[b] + k] ? HIT : REST)).join(''));
    const name = DRUM_VOICE_LABELS[tr.voice];
    const label = tr.sound && tr.sound !== tr.voice ? `${name}（${DRUM_VOICE_LABELS[tr.sound]} 音色）` : name;
    lines.push(`${label}：${groups.join(BEAT_GAP)}`);
  });
  if (opts.link) lines.push('', `用耳孔無有力打開：${opts.link}`);
  return lines.join('\n');
};

// Parse one notation body into beat groups; null if it isn't notation.
const parseBody = (body: string): boolean[][] | null => {
  const cleaned = body.replace(/[|｜]/g, ' ').trim();
  if (!cleaned) return null;
  const groups = cleaned.split(/\s+/);
  const out: boolean[][] = [];
  for (const g of groups) {
    const cells: boolean[] = [];
    for (const ch of g) {
      if (HIT_CHARS.has(ch)) cells.push(true);
      else if (REST_CHARS.has(ch)) cells.push(false);
      else return null;
    }
    out.push(cells);
  }
  return out;
};

export const parseShared = (input: string): ParseResult => {
  const text = input.trim();
  if (!text) return { pattern: null, source: null, warnings: [], unknown: [] };

  const fromLink = decodeLink(text);
  if (fromLink) return { pattern: fromLink, source: 'link', warnings: [], unknown: [] };

  const warnings: string[] = [];
  let bpm: number | undefined;
  let swing: number | undefined;
  const bpmM = text.match(/BPM\s*[:：]?\s*(\d{2,3})/i);
  if (bpmM) bpm = Math.min(300, Math.max(20, parseInt(bpmM[1], 10)));
  const swM = text.match(/Swing\s*[:：]?\s*(\d{1,2})\s*[%％]/i);
  if (swM) swing = Math.min(50, parseInt(swM[1], 10)) / 100;

  let subdivisions: number[] | null = null;
  const tracks: SharedTrack[] = [];
  const unknown: UnknownLine[] = [];
  const seen = new Set<DrumVoice>();

  text.split(/\r?\n/).forEach((raw, idx) => {
    const m = raw.match(/^\s*([^：:]+?)\s*[：:]\s*(.+)$/);
    if (!m) return;
    const groups = parseBody(m[2]);
    if (!groups) return; // header / prose line
    let labelPart = m[1].trim();
    let sound: DrumVoice | undefined;
    const sm = labelPart.match(/^(.*?)\s*[（(]\s*(.+?)\s*(?:音色)?\s*[)）]$/);
    if (sm) {
      labelPart = sm[1];
      const sv = lookupVoice(sm[2]);
      if (sv) sound = sv;
    }
    const voice = lookupVoice(labelPart);
    if (voice && seen.has(voice)) {
      warnings.push(`第 ${idx + 1} 行「${labelPart}」重複，只用第一次出現的那行。`);
      return;
    }
    // One long run with no spaces: split into beats of 4.
    let g = groups;
    if (g.length === 1 && g[0].length > 8 && g[0].length % 4 === 0) {
      g = Array.from({ length: g[0].length / 4 }, (_, i) => g[0].slice(i * 4, i * 4 + 4));
    }
    const subs = g.map(x => x.length);
    if (!subdivisions) {
      if (subs.length > 16 || subs.some(s => s < 1 || s > 8)) {
        warnings.push(`第 ${idx + 1} 行拍數或每拍格數太多，沒匯入。`);
        return;
      }
      subdivisions = subs;
    }
    const total = subdivisions.reduce((a, b) => a + b, 0);
    const flat = g.flat();
    if (flat.length !== total) {
      warnings.push(`第 ${idx + 1} 行「${labelPart}」有 ${flat.length} 格，跟第一軌的 ${total} 格對不起來，沒匯入。`);
      return;
    }
    if (!voice) {
      unknown.push({ line: idx + 1, label: labelPart, steps: flat, ...(sound ? { sound } : {}) });
      return;
    }
    seen.add(voice);
    tracks.push({ voice, steps: flat, ...(sound && sound !== voice ? { sound } : {}) });
  });

  if (!subdivisions || (!tracks.length && !unknown.length)) {
    return {
      pattern: null,
      source: null,
      warnings,
      unknown: [],
      error: '找不到鼓譜。每軌一行，像「Snare：ＯＯＯＯ　Ｏ＿＿Ｏ」，或貼上分享連結。',
    };
  }
  return { pattern: { bpm, swing, subdivisions, tracks }, source: 'text', warnings, unknown };
};

// Read a shared pattern from the page URL (#drum=…), if any.
export const readHashPattern = (): SharedPattern | null =>
  location.hash.includes(LINK_KEY) ? decodeLink(location.hash) : null;

export const clearHashPattern = () => {
  if (!location.hash.includes(LINK_KEY)) return;
  history.replaceState(null, '', `${location.pathname}${location.search}`);
};
