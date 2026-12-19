
export enum Tab {
  TUNER = 'TUNER',
  METRONOME = 'METRONOME',
  EAR_TRAINING = 'EAR_TRAINING',
  KEYBOARD = 'KEYBOARD',
  DRUM = 'DRUM'
}

export enum NoteName {
  C = 'C',
  CSharp = 'C#',
  D = 'D',
  DSharp = 'D#',
  E = 'E',
  F = 'F',
  FSharp = 'F#',
  G = 'G',
  GSharp = 'G#',
  A = 'A',
  ASharp = 'A#',
  B = 'B'
}

export interface TunerData {
  note: NoteName;
  octave: number;
  cents: number;
  frequency: number;
  isSilent: boolean;
}

// Metronome Types
export enum BeatIntensity {
  MUTE = 0,
  WEAK = 1,
  STRONG = 2,
  POLY_A = 3,
  POLY_B = 4,
  POLY_BOTH = 5
}

export interface MetronomeState {
  bpm: number;
  isPlaying: boolean;
  beatsPerBar: number;
  noteValue: number;
  subdivision: number;
  grid: BeatIntensity[];
}

export interface SpeedTrainerSettings {
  enabled: boolean;
  barCount: number;
  increment: number;
  downBarCount: number; // bars to wait before the decrease step
  decrement: number;    // BPM removed after downBarCount bars (0 = no decrease)
  phase: 'up' | 'down'; // which step comes next
  currentBarTracker: number;
}

// Ear Training Types
export enum ChordQuality {
  MAJOR = 'Major',
  MINOR = 'Minor',
  DIMINISHED = 'Diminished',
  AUGMENTED = 'Augmented',
  MAJOR_7 = 'Major 7',
  MINOR_7 = 'Minor 7',
  DOMINANT_7 = 'Dominant 7',
  HALF_DIM = 'm7b5',
  DIMINISHED_7 = 'Diminished 7'
}

export enum IntervalQuality {
  m2 = 'Minor 2nd',
  M2 = 'Major 2nd',
  m3 = 'Minor 3rd',
  M3 = 'Major 3rd',
  P4 = 'Perfect 4th',
  TT = 'Tritone',
  P5 = 'Perfect 5th',
  m6 = 'Minor 6th',
  M6 = 'Major 6th',
  m7 = 'Minor 7th',
  M7 = 'Major 7th',
  P8 = 'Octave'
}

export type EarTrainingMode =
  | 'note'
  | 'chord'
  | 'interval'
  | 'vocal'
  | 'frequency'
  | 'rhythm'
  | 'progression'
  | 'scale'
  | 'pitch';

// Modes that use generateQuestion() in audioEngine
export type ClassicEarTrainingMode = Extract<EarTrainingMode, 'note' | 'chord' | 'interval' | 'vocal'>;

export interface EarTrainingSettings {
  mode: EarTrainingMode;
  selectedNotes: NoteName[];
  octaveRange: [number, number];
  polyphony: number;
  chordQualities: ChordQuality[];
  intervalQualities: IntervalQuality[];
}

export interface Question {
  notes: number[]; // MIDI numbers
  answerLabel: string;
  answerNames: string[];
}

// Shared training phase machine for ear training sub-modes
export type TrainingPhase = 'idle' | 'playing' | 'answering' | 'result';

// Scale Training Types
export enum ScaleType {
  MAJOR = 'Major',
  NATURAL_MINOR = 'Natural Minor',
  HARMONIC_MINOR = 'Harmonic Minor',
  MELODIC_MINOR = 'Melodic Minor',
  DORIAN = 'Dorian',
  PHRYGIAN = 'Phrygian',
  LYDIAN = 'Lydian',
  MIXOLYDIAN = 'Mixolydian',
  PENTATONIC_MAJOR = 'Pentatonic Maj',
  PENTATONIC_MINOR = 'Pentatonic Min',
  BLUES = 'Blues',
  WHOLE_TONE = 'Whole Tone',
}

export const SCALE_INTERVALS: Record<ScaleType, number[]> = {
  [ScaleType.MAJOR]:            [0, 2, 4, 5, 7, 9, 11, 12],
  [ScaleType.NATURAL_MINOR]:    [0, 2, 3, 5, 7, 8, 10, 12],
  [ScaleType.HARMONIC_MINOR]:   [0, 2, 3, 5, 7, 8, 11, 12],
  [ScaleType.MELODIC_MINOR]:    [0, 2, 3, 5, 7, 9, 11, 12],
  [ScaleType.DORIAN]:           [0, 2, 3, 5, 7, 9, 10, 12],
  [ScaleType.PHRYGIAN]:         [0, 1, 3, 5, 7, 8, 10, 12],
  [ScaleType.LYDIAN]:           [0, 2, 4, 6, 7, 9, 11, 12],
  [ScaleType.MIXOLYDIAN]:       [0, 2, 4, 5, 7, 9, 10, 12],
  [ScaleType.PENTATONIC_MAJOR]: [0, 2, 4, 7, 9, 12],
  [ScaleType.PENTATONIC_MINOR]: [0, 3, 5, 7, 10, 12],
  [ScaleType.BLUES]:            [0, 3, 5, 6, 7, 10, 12],
  [ScaleType.WHOLE_TONE]:       [0, 2, 4, 6, 8, 10, 12],
};

// Chord Progression Types
export interface ProgressionDef {
  id: string;
  label: string;
  degrees: number[][];
  romanNumerals: string[];
}

export const PROGRESSIONS: ProgressionDef[] = [
  { id: 'I_IV_V_I',     label: 'I - IV - V - I',        romanNumerals: ['I','IV','V','I'],       degrees: [[0,4,7],[5,9,12],[7,11,14],[12,16,19]] },
  { id: 'I_V_vi_IV',    label: 'I - V - vi - IV',       romanNumerals: ['I','V','vi','IV'],      degrees: [[0,4,7],[7,11,14],[9,12,16],[5,9,12]] },
  { id: 'ii_V_I',       label: 'ii - V - I',            romanNumerals: ['ii','V','I'],           degrees: [[2,5,9],[7,11,14],[12,16,19]] },
  { id: 'I_vi_IV_V',    label: 'I - vi - IV - V',       romanNumerals: ['I','vi','IV','V'],      degrees: [[0,4,7],[9,12,16],[5,9,12],[7,11,14]] },
  { id: 'vi_IV_I_V',    label: 'vi - IV - I - V',       romanNumerals: ['vi','IV','I','V'],      degrees: [[9,12,16],[5,9,12],[0,4,7],[7,11,14]] },
  { id: 'I_IV_vi_V',    label: 'I - IV - vi - V',       romanNumerals: ['I','IV','vi','V'],      degrees: [[0,4,7],[5,9,12],[9,12,16],[7,11,14]] },
  { id: 'I_V_IV_I',     label: 'I - V - IV - I',        romanNumerals: ['I','V','IV','I'],       degrees: [[0,4,7],[7,11,14],[5,9,12],[12,16,19]] },
  { id: 'i_bVI_bIII_bVII', label: 'i - bVI - bIII - bVII', romanNumerals: ['i','bVI','bIII','bVII'], degrees: [[0,3,7],[8,12,15],[3,7,10],[10,14,17]] },
  { id: 'i_iv_V_i',     label: 'i - iv - V - i',        romanNumerals: ['i','iv','V','i'],       degrees: [[0,3,7],[5,8,12],[7,11,14],[12,15,19]] },
  { id: 'I_ii_V_I',     label: 'I - ii - V - I',        romanNumerals: ['I','ii','V','I'],       degrees: [[0,4,7],[2,5,9],[7,11,14],[12,16,19]] },
  { id: 'ii_V_I_vi',    label: 'ii - V - I - vi',       romanNumerals: ['ii','V','I','vi'],      degrees: [[2,5,9],[7,11,14],[12,16,19],[9,12,16]] },
  { id: 'I_bVII_IV_I',  label: 'I - bVII - IV - I',     romanNumerals: ['I','bVII','IV','I'],    degrees: [[0,4,7],[10,14,17],[5,9,12],[12,16,19]] },
];

// Rhythm Training Types
export type RhythmDifficulty = 'easy' | 'medium' | 'hard';
export type RhythmMode = 'tap' | 'dictation';

export interface RhythmCell {
  id: string;
  label: string;
  value: number;
  isRest?: boolean;
}

export interface RhythmPattern {
  beats: number[];
  label: string;
  cells?: string[];
}

// Pitch Matching Training Types
export type PitchMatchPhase = 'idle' | 'playing' | 'answering' | 'result';

export interface PitchMatchQuestion {
  targetMidi: number;
  targetFreq: number;
  targetLabel: string;
}

export interface PitchMatchResult {
  targetMidi: number;
  userFreq: number;
  centsError: number;
  score: number;
}

// Drum Machine Types
export type DrumVoice = 'kick' | 'snare' | 'closedHat' | 'openHat' | 'clap' | 'cowbell' | 'gong' | 'cymbal' | 'xiang';

export const DRUM_STEPS = 16; // sixteenth-notes in a 4/4 bar (default / max grid width)

// Supported time signatures for the QUIZ (作答模式). Each beat is 4 sixteenth
// steps, so the grid width is beatsPerBar * 4.
export type DrumMeter = '4/4' | '3/4';

export const DRUM_METERS: { meter: DrumMeter; beats: number; steps: number }[] = [
  { meter: '4/4', beats: 4, steps: 16 },
  { meter: '3/4', beats: 3, steps: 12 },
];

export const meterSteps = (meter: DrumMeter): number =>
  DRUM_METERS.find(m => m.meter === meter)!.steps;

// The free drum machine lets every beat carry its OWN subdivision, so a bar can
// mix e.g. 16ths on beat 1 and a triplet on beat 2.
//   subdivisions — one entry per beat = how many cells that beat holds
// Grid width = sum(subdivisions); beats per bar = subdivisions.length.
export const BEATS_PER_BAR_OPTIONS: { value: number; label: string }[] = [
  { value: 3, label: '3 拍' },
  { value: 4, label: '4 拍' },
  { value: 8, label: '8 拍' },
];

// Choices offered when cycling/picking a single beat's subdivision.
export const SUBDIVISION_OPTIONS: { value: number; label: string }[] = [
  { value: 4, label: '16分' },     // straight sixteenths
  { value: 3, label: '三連音' },    // triplet — 3 cells per beat
  { value: 2, label: '8分' },      // straight eighths
];

export const subLabel = (sub: number): string =>
  SUBDIVISION_OPTIONS.find(o => o.value === sub)?.label ?? `${sub}格`;

export const grooveStepCount = (subdivisions: number[]): number =>
  subdivisions.reduce((a, b) => a + b, 0);

// Start step index of each beat, e.g. [4,3,4] -> [0,4,7].
export const beatOffsets = (subdivisions: number[]): number[] => {
  const offs: number[] = [];
  let acc = 0;
  for (const s of subdivisions) { offs.push(acc); acc += s; }
  return offs;
};

export interface DrumTrack {
  voice: DrumVoice;
  label: string;
  volume: number;   // 0..1, per-track gain
  muted: boolean;
  steps: boolean[]; // length = sum(subdivisions)
  // Sound this row plays with. `voice` stays the row's identity (its default
  // sound); `sound` lets e.g. the Cymbal rhythm be played on the Xiang voice.
  // Missing in older saves → plays `voice`.
  sound?: DrumVoice;
  solo?: boolean;   // saved per slot; if any row is solo'd, only solo'd rows play
}

export interface DrumPattern {
  bpm: number;
  swing: number;          // 0..0.5
  subdivisions: number[]; // per-beat cell counts; length = beats per bar
  tracks: DrumTrack[];
}

export type DrumSlot = 'A' | 'B' | 'C' | 'D';

export interface DrumBank {
  active: DrumSlot;
  slots: Record<DrumSlot, DrumPattern>;
}
