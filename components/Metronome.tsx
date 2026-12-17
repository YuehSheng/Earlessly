
import React, { useState, useEffect, useRef } from 'react';
import { Play, Plus, Minus, TrendingUp, Pause, RotateCcw, ChevronUp, ChevronDown } from 'lucide-react';
import { MetronomeEngine } from '../utils/audioEngine';
import { BeatIntensity, SpeedTrainerSettings } from '../types';

// --- Analog Knob Component ---
const AnalogKnob: React.FC<{
  value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; label: string; size?: number;
  ariaLabel?: string;
}> = ({ value, min, max, step, onChange, label, size = 64, ariaLabel }) => {
  const knobRef = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const startY = useRef(0);
  const startVal = useRef(0);

  const pct = (value - min) / (max - min);
  const startAngle = -135;
  const endAngle = 135;
  const angle = startAngle + pct * (endAngle - startAngle);
  const r = size / 2 - 6;
  const cx = size / 2;
  const cy = size / 2;

  const arcPath = (from: number, to: number) => {
    const rad1 = (from - 90) * Math.PI / 180;
    const rad2 = (to - 90) * Math.PI / 180;
    const x1 = cx + r * Math.cos(rad1), y1 = cy + r * Math.sin(rad1);
    const x2 = cx + r * Math.cos(rad2), y2 = cy + r * Math.sin(rad2);
    const large = Math.abs(to - from) > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    dragging.current = true;
    startY.current = e.clientY;
    startVal.current = value;
    (e.target as Element).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dy = startY.current - e.clientY;
    const range = max - min;
    const sensitivity = range / 120;
    let next = startVal.current + dy * sensitivity;
    next = Math.round(next / step) * step;
    next = Math.max(min, Math.min(max, next));
    onChange(next);
  };

  const handlePointerUp = () => { dragging.current = false; };

  const needleRad = (angle - 90) * Math.PI / 180;
  const needleLen = r - 8;
  const nx = cx + needleLen * Math.cos(needleRad);
  const ny = cy + needleLen * Math.sin(needleRad);

  // Keyboard support: ↑/↓ to adjust by step, ←/→ for finer step, Home/End to extremes.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    const k = e.key;
    let next = value;
    if (k === 'ArrowUp' || k === 'ArrowRight') next = value + step;
    else if (k === 'ArrowDown' || k === 'ArrowLeft') next = value - step;
    else if (k === 'Home') next = min;
    else if (k === 'End') next = max;
    else return;
    e.preventDefault();
    onChange(Math.max(min, Math.min(max, next)));
  };

  return (
    <div className="flex flex-col items-center gap-1">
      <span className="label">{label}</span>
      <svg
        ref={knobRef} width={size} height={size}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel ?? label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        className="cursor-grab active:cursor-grabbing select-none focus:outline-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyDown}
        style={{ touchAction: 'none' }}
      >
        <path d={arcPath(startAngle, endAngle)} fill="none" stroke="var(--bg-hover)" strokeWidth="3" strokeLinecap="round" />
        {pct > 0.01 && (
          <path d={arcPath(startAngle, angle)} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        )}
        <circle cx={cx} cy={cy} r={r - 5} fill="var(--bg-card)" stroke="var(--bd)" strokeWidth="1.5" />
        <circle cx={cx} cy={cy} r={r - 7} fill="none" stroke="var(--bd)" strokeWidth="0.5" opacity="0.3" />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="var(--primary)" strokeWidth="2" strokeLinecap="round" style={{ transition: dragging.current ? 'none' : 'all 0.1s ease-out' }} />
        <circle cx={cx} cy={cy} r="3" fill="var(--primary)" opacity="0.6" />
      </svg>
      <span className="text-[10px] font-mono text-tx-muted">{Math.round(value * 100)}%</span>
    </div>
  );
};

// --- Vertical Picker Component (swipe up/down to change value) ---
const VerticalPicker: React.FC<{
  value: number; min: number; max: number;
  onChange: (v: number) => void; label: string;
  display?: (v: number) => string;
  color?: string;
}> = ({ value, min, max, onChange, label, display, color }) => {
  const dragging = useRef(false);
  const startY = useRef(0);
  const startVal = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    dragging.current = true;
    startY.current = e.clientY;
    startVal.current = value;
    (e.target as Element).setPointerCapture(e.pointerId);
  };
  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const dy = startY.current - e.clientY;
    const step = Math.max(1, Math.round(Math.abs(dy) / 24));
    if (Math.abs(dy) >= 24) {
      const dir = dy > 0 ? 1 : -1;
      const next = Math.max(min, Math.min(max, startVal.current + dir * step));
      if (next !== value) onChange(next);
    }
  };
  const handlePointerUp = () => { dragging.current = false; };

  const inc = () => onChange(Math.min(max, value + 1));
  const dec = () => onChange(Math.max(min, value - 1));
  const displayText = display ? display(value) : String(value);
  const textColor = color || 'var(--tx)';

  // Keyboard support so users on a hardware keyboard can adjust the picker.
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); inc(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); dec(); }
    else if (e.key === 'Home') { e.preventDefault(); onChange(min); }
    else if (e.key === 'End') { e.preventDefault(); onChange(max); }
  };

  return (
    <div
      ref={containerRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={display ? display(value) : undefined}
      className="flex flex-col items-center select-none focus:outline-none"
      style={{ touchAction: 'none' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
    >
      <span className="label mb-1" style={color ? { color } : {}}>{label}</span>
      <div className="card-inner rounded-xl flex flex-col items-center py-1 px-3 gap-0.5">
        <button
          onClick={(e) => { e.stopPropagation(); inc(); }}
          className="w-8 h-7 flex items-center justify-center rounded cursor-pointer transition-colors hover:bg-bg-hover"
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`${label} 增加`}
        >
          <ChevronUp size={14} className="text-tx-muted" />
        </button>
        <span
          className="text-2xl font-black leading-none py-1 cursor-grab active:cursor-grabbing select-none transition-transform duration-100"
          style={{ color: textColor, minWidth: '2ch', textAlign: 'center' }}
        >
          {displayText}
        </span>
        <button
          onClick={(e) => { e.stopPropagation(); dec(); }}
          className="w-8 h-7 flex items-center justify-center rounded cursor-pointer transition-colors hover:bg-bg-hover"
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={`${label} 減少`}
        >
          <ChevronDown size={14} className="text-tx-muted" />
        </button>
      </div>
    </div>
  );
};

const gcd = (a: number, b: number): number => b === 0 ? a : gcd(b, a % b);
const lcm = (a: number, b: number): number => {
  if (a === 0 || b === 0) return 0;
  return Math.abs(a * b) / gcd(a, b);
};

const SUB_MAP: Record<number, string> = { 1: '♩', 2: '♪', 4: '𝅘𝅥𝅯' };

interface MetronomeProps {
  volume: number;
  setVolume: (v: number) => void;
}

const Metronome: React.FC<MetronomeProps> = ({ volume, setVolume }) => {
  const [bpm, setBpm] = useState(120);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mode, setMode] = useState<'STANDARD' | 'POLYRHYTHM'>('STANDARD');
  const [numerator, setNumerator] = useState(4);
  const [subdivision, setSubdivision] = useState(1);
  const [polyA, setPolyA] = useState(3);
  const [polyB, setPolyB] = useState(4);
  const [trainerSettings, setTrainerSettings] = useState<SpeedTrainerSettings>({
    enabled: false, barCount: 4, increment: 2, downBarCount: 4, decrement: 1, phase: 'up', currentBarTracker: 0
  });
  const [currentStepIndex, setCurrentStepIndex] = useState(-1);
  const [grid, setGrid] = useState<BeatIntensity[]>([]);
  const [swing, setSwing] = useState(0);
  const [tapCount, setTapCount] = useState(0);
  const [tapFlash, setTapFlash] = useState(0); // increments per tap, used as animation key
  const engineRef = useRef<MetronomeEngine | null>(null);
  const tapTimesRef = useRef<number[]>([]);
  const tapResetTimerRef = useRef<number | null>(null);
  const prevStepRef = useRef(-1);
  const lastSpeedIncreaseRef = useRef<number>(-1);

  useEffect(() => {
    engineRef.current = new MetronomeEngine((step) => setCurrentStepIndex(step));
    engineRef.current.setVolume(volume);
    return () => engineRef.current?.destroy();
  }, []);

  useEffect(() => { if (engineRef.current) engineRef.current.setVolume(volume); }, [volume]);

  useEffect(() => {
    const wasZero = prevStepRef.current === 0;
    prevStepRef.current = currentStepIndex;
    if (wasZero || currentStepIndex !== 0) return;
    if (!isPlaying || !trainerSettings.enabled) return;

    const { phase, barCount, downBarCount, increment, decrement } = trainerSettings;
    const nextCount = trainerSettings.currentBarTracker + 1;
    const limit = phase === 'up' ? barCount : downBarCount;
    if (nextCount > limit) {
      if (phase === 'up') {
        setBpm(current => Math.min(300, current + increment));
        // Without a decrement, stay in the "up" phase forever.
        setTrainerSettings(prev => ({ ...prev, phase: decrement > 0 ? 'down' : 'up', currentBarTracker: 1 }));
      } else {
        setBpm(current => Math.max(20, current - decrement));
        setTrainerSettings(prev => ({ ...prev, phase: 'up', currentBarTracker: 1 }));
      }
    } else {
      setTrainerSettings(prev => ({ ...prev, currentBarTracker: nextCount }));
    }
  }, [currentStepIndex, isPlaying, trainerSettings.enabled, trainerSettings.currentBarTracker, trainerSettings.barCount, trainerSettings.increment, trainerSettings.downBarCount, trainerSettings.decrement, trainerSettings.phase]);

  useEffect(() => {
    if (mode === 'STANDARD') {
      const totalSteps = numerator * subdivision;
      const newGrid = new Array(totalSteps).fill(BeatIntensity.MUTE);
      for (let i = 0; i < totalSteps; i++) {
        if (i === 0) newGrid[i] = BeatIntensity.STRONG;
        else if (i % subdivision === 0) newGrid[i] = BeatIntensity.WEAK;
      }
      setGrid(newGrid);
    } else {
      const stepsA = Math.max(1, polyA);
      const stepsB = Math.max(1, polyB);
      const totalSteps = lcm(stepsA, stepsB);
      if (totalSteps === 0) return;
      const newGrid = new Array(totalSteps).fill(BeatIntensity.MUTE);
      const stepIntervalA = totalSteps / stepsA;
      const stepIntervalB = totalSteps / stepsB;
      for (let i = 0; i < totalSteps; i++) {
        const hitA = i % stepIntervalA === 0;
        const hitB = i % stepIntervalB === 0;
        if (hitA && hitB) newGrid[i] = BeatIntensity.POLY_BOTH;
        else if (hitA) newGrid[i] = BeatIntensity.POLY_A;
        else if (hitB) newGrid[i] = BeatIntensity.POLY_B;
      }
      setGrid(newGrid);
    }
  }, [mode, numerator, subdivision, polyA, polyB]);

  useEffect(() => {
    if (!engineRef.current) return;
    let stepTime = 0.5;
    const safeBpm = Number.isFinite(bpm) && bpm > 0 ? bpm : 120;
    if (mode === 'STANDARD') stepTime = (60.0 / safeBpm) / subdivision;
    else {
      const totalSteps = lcm(polyA, polyB);
      if (totalSteps > 0) stepTime = (60.0 / safeBpm * polyB) / totalSteps;
    }
    engineRef.current.setStepInterval(stepTime);
    // Swing only makes sense when the underlying grid has paired subdivisions
    // (8th or 16th). In polyrhythm mode it would just smear the math.
    const effectiveSwing = mode === 'STANDARD' && subdivision >= 2 ? swing : 0;
    engineRef.current.setSwing(effectiveSwing);
    engineRef.current.setParams(safeBpm, grid);
    if (isPlaying) engineRef.current.start();
    else engineRef.current.stop();
  }, [bpm, grid, isPlaying, subdivision, mode, polyA, polyB, swing]);

  const togglePlay = () => {
    if (!isPlaying) {
      setTrainerSettings(prev => ({...prev, phase: 'up', currentBarTracker: 0}));
      setCurrentStepIndex(-1);
    } else {
      setCurrentStepIndex(-1);
      prevStepRef.current = -1;
    }
    setIsPlaying(!isPlaying);
  };

  const cycleIntensity = (index: number) => {
    if (mode === 'POLYRHYTHM') return;
    const currentIntensity = grid[index] as number;
    const next = ((currentIntensity ?? 0) + 1) % 3;
    const newGrid = [...grid];
    newGrid[index] = next;
    setGrid(newGrid);
  };

  const resetPattern = () => {
    if (mode === 'STANDARD') {
      const totalSteps = numerator * subdivision;
      const newGrid = new Array(totalSteps).fill(BeatIntensity.MUTE);
      for (let i = 0; i < totalSteps; i++) {
        if (i === 0) newGrid[i] = BeatIntensity.STRONG;
        else if (i % subdivision === 0) newGrid[i] = BeatIntensity.WEAK;
      }
      setGrid(newGrid);
    }
  };

  const handleTap = () => {
    const now = Date.now();
    const times = tapTimesRef.current;
    if (times.length > 0 && now - times[times.length - 1] > 2000) {
      tapTimesRef.current = [now];
      setTapCount(1);
      setTapFlash(f => f + 1);
      return;
    }
    tapTimesRef.current.push(now);
    if (tapTimesRef.current.length > 8) tapTimesRef.current.shift();
    setTapCount(tapTimesRef.current.length);
    setTapFlash(f => f + 1);
    if (tapTimesRef.current.length > 1) {
      let sumDiffs = 0;
      for (let i = 1; i < tapTimesRef.current.length; i++) sumDiffs += (tapTimesRef.current[i] - tapTimesRef.current[i - 1]);
      const avgDiff = sumDiffs / (tapTimesRef.current.length - 1);
      const newBpm = Math.round(60000 / avgDiff);
      if (newBpm >= 20 && newBpm <= 300) setBpm(newBpm);
    }
    // Reset count display ~2.5s after the last tap so it doesn't linger forever.
    if (tapResetTimerRef.current !== null) window.clearTimeout(tapResetTimerRef.current);
    tapResetTimerRef.current = window.setTimeout(() => {
      tapTimesRef.current = [];
      setTapCount(0);
      tapResetTimerRef.current = null;
    }, 2500);
  };

  // Spacebar = tap (when not focused on an input). Lightweight global shortcut.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      handleTap();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => () => {
    if (tapResetTimerRef.current !== null) window.clearTimeout(tapResetTimerRef.current);
  }, []);

  // Color mapping — rgb tuples remain literal because they're composed into
  // rgba(...,opacity) strings for the canvas-like beat indicators.
  const getIntensityColor = (level: BeatIntensity) => {
    switch(level) {
      case BeatIntensity.STRONG: return { dot: 'var(--status-success)', rgb: '16,185,129' };
      case BeatIntensity.WEAK: return { dot: 'var(--primary-sub)', rgb: '212,168,126' };
      case BeatIntensity.POLY_A: return { dot: '#0ea5e9', rgb: '14,165,233' };
      case BeatIntensity.POLY_B: return { dot: 'var(--status-warning)', rgb: '245,158,11' };
      case BeatIntensity.POLY_BOTH: return { dot: '#e879f9', rgb: '232,121,249' };
      default: return { dot: '#6b7280', rgb: '107,114,128' };
    }
  };

  const renderIntensityIcon = (level: BeatIntensity) => {
    const c = getIntensityColor(level);
    switch(level) {
      case BeatIntensity.STRONG: return <div className="w-3 h-3 rounded-full" style={{ background: c.dot, boxShadow: `0 0 8px rgba(${c.rgb},0.5)` }}></div>;
      case BeatIntensity.WEAK: return <div className="w-2 h-2 rounded-full" style={{ background: c.dot, opacity: 0.7 }}></div>;
      case BeatIntensity.POLY_A: return <div className="w-2.5 h-2.5 rounded-full" style={{ background: c.dot }}></div>;
      case BeatIntensity.POLY_B: return <div className="w-2.5 h-2.5 rounded-full" style={{ background: c.dot }}></div>;
      case BeatIntensity.POLY_BOTH: return <div className="w-3 h-3 rounded-full" style={{ background: c.dot, boxShadow: `0 0 6px rgba(${c.rgb},0.4)` }}></div>;
      default: return <div className="w-1.5 h-1.5 rounded-full bg-tx-muted opacity-30"></div>;
    }
  };

  const renderBeatCell = (idx: number, intensity: BeatIntensity, clickable: boolean) => {
    const isActive = isPlaying && idx === currentStepIndex;
    const c = getIntensityColor(intensity);
    return (
      <button
        key={idx}
        onClick={clickable ? () => cycleIntensity(idx) : undefined}
        disabled={!clickable}
        className={`relative w-7 h-9 rounded-lg flex items-center justify-center transition-transform duration-75 ${clickable ? 'cursor-pointer' : ''} ${isActive ? 'beat-pulse' : ''}`}
        style={{
          background: isActive ? `rgba(${c.rgb},0.1)` : 'var(--input-bg)',
          border: isActive ? `1.5px solid rgba(${c.rgb},0.6)` : '1px solid var(--bd)',
          transform: isActive ? 'scale(1.2)' : 'scale(1)',
          boxShadow: isActive ? `0 0 14px rgba(${c.rgb},0.5), 0 0 4px rgba(${c.rgb},0.2)` : 'none',
        }}
      >
        {renderIntensityIcon(intensity)}
        {isActive && <span className="absolute inset-0 rounded-lg animate-ping opacity-20" style={{ background: c.dot }} />}
      </button>
    );
  };

  // Subdivision picker: cycle through [1,2,4] mapped to indices [0,1,2]
  const subValues = [1, 2, 4];
  const subIndex = subValues.indexOf(subdivision);
  const handleSubChange = (idx: number) => {
    const clamped = Math.max(0, Math.min(2, idx));
    setSubdivision(subValues[clamped]);
  };

  return (
    <div className="flex flex-col items-center w-full max-w-xl lg:max-w-4xl mx-auto p-3 sm:p-6 space-y-3 lg:space-y-4 overflow-y-auto h-full no-scrollbar animate-slide-up">

      {/* === Desktop: 2-column layout | Mobile: single column === */}
      <div className="w-full lg:grid lg:grid-cols-[1fr_1fr] lg:gap-4 space-y-3 lg:space-y-0">

        {/* === Left column (desktop) / Main Card === */}
        <div className="w-full card p-4 sm:p-5 lg:p-6 space-y-4 lg:space-y-5">
          {/* Top row: Knob | BPM | Play */}
          <div className="flex items-center justify-between">
            <div className="flex flex-col items-center gap-2">
              <AnalogKnob value={volume} min={0} max={1} step={0.05} onChange={setVolume} label={volume === 0 ? '靜音' : '音量'} size={56} ariaLabel="節拍器音量" />
              <button
                onClick={handleTap}
                aria-label="Tap Tempo（空白鍵）"
                className="relative w-14 h-9 rounded-lg font-extrabold text-[11px] uppercase tracking-wider cursor-pointer transition-transform active:scale-90 select-none flex items-center justify-center"
                style={{
                  background: tapCount > 0 ? 'var(--primary-bg)' : 'var(--input-bg)',
                  border: `1px solid ${tapCount > 0 ? 'var(--primary)' : 'var(--bd)'}`,
                  color: tapCount > 0 ? 'var(--primary-sub)' : 'var(--tx-sub)',
                }}
              >
                <span>TAP</span>
                {tapCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center"
                    style={{ background: 'var(--primary)', color: 'white' }}>
                    {tapCount}
                  </span>
                )}
                {tapFlash > 0 && (
                  <span key={tapFlash} className="absolute inset-0 rounded-lg pointer-events-none animate-tap-flash"
                    style={{ background: 'var(--primary)' }} />
                )}
              </button>
            </div>
            <div className="flex items-center gap-3 lg:gap-5">
              <div className="flex flex-col items-end">
                <span className="text-5xl sm:text-6xl lg:text-7xl font-black gradient-text leading-none">{bpm}</span>
                <span className="label mt-0.5">BPM</span>
              </div>
              <button
                onClick={togglePlay}
                className={`w-14 h-14 sm:w-16 sm:h-16 lg:w-20 lg:h-20 rounded-2xl flex items-center justify-center transition-all duration-150 active:scale-90 cursor-pointer ${
                  isPlaying ? 'bg-danger text-white' : 'btn-primary animate-glow-pulse'
                }`}
                style={isPlaying ? {} : { boxShadow: '0 4px 20px rgba(200,149,108,0.25)' }}
              >
                {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-0.5" />}
              </button>
            </div>
          </div>

          {/* Visual metronome — pulses in sync with the current beat */}
          {(() => {
            const playing = isPlaying && currentStepIndex >= 0;
            const intensity = playing ? grid[currentStepIndex] : BeatIntensity.MUTE;
            const isStrong = intensity === BeatIntensity.STRONG || intensity === BeatIntensity.POLY_BOTH;
            const muted = intensity === BeatIntensity.MUTE;
            const c = getIntensityColor(playing && !muted ? intensity : BeatIntensity.WEAK);
            const pulseScale = isStrong ? 1.35 : muted ? 1.06 : 1.18;
            return (
              <div className="flex justify-center py-1" aria-hidden="true">
                <div
                  key={`${currentStepIndex}-${isPlaying}`}
                  className={`rounded-full ${playing && !muted ? 'animate-metronome-pulse' : ''}`}
                  style={{
                    width: 56, height: 56,
                    ['--pulse-scale' as string]: pulseScale,
                    background: playing && !muted ? `rgba(${c.rgb},0.18)` : 'var(--input-bg)',
                    border: `2px solid ${playing && !muted ? `rgba(${c.rgb},0.7)` : 'var(--bd)'}`,
                    boxShadow: playing && !muted ? `0 0 18px rgba(${c.rgb},0.45)` : 'none',
                    transition: 'background 80ms, border-color 80ms',
                  }}
                />
              </div>
            );
          })()}

          {/* BPM slider */}
          <div className="flex items-center gap-2">
            <button onClick={() => setBpm(b => Math.max(20, b - 1))} className="btn-ghost p-1.5"><Minus size={14}/></button>
            <input type="range" min="30" max="250" value={bpm} onChange={(e) => setBpm(parseInt(e.target.value))} className="flex-1 h-1 cursor-pointer" />
            <button onClick={() => setBpm(b => Math.min(300, b + 1))} className="btn-ghost p-1.5"><Plus size={14}/></button>
          </div>

          {/* Swing slider — only meaningful when paired subdivisions exist */}
          <div className="flex items-center gap-2">
            <span className="label w-12 shrink-0">Swing</span>
            <input
              type="range" min="0" max="50" step="1"
              value={Math.round(swing * 100)}
              onChange={(e) => setSwing(parseInt(e.target.value) / 100)}
              disabled={mode !== 'STANDARD' || subdivision < 2}
              className="flex-1 h-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Swing"
            />
            <span className="text-[11px] font-mono text-tx-muted w-10 text-right">{Math.round(swing * 100)}%</span>
            {swing > 0 && mode === 'STANDARD' && subdivision >= 2 && (
              <button
                onClick={() => setSwing(0)}
                className="btn-ghost text-[10px] px-1.5 py-0.5"
                aria-label="重置 Swing"
              >
                <RotateCcw size={10} />
              </button>
            )}
          </div>

          {/* Divider */}
          <div className="w-full h-px" style={{ background: 'var(--bd)' }} />

          {/* 2-column: Left 70% (mode + pickers) | Right 30% (speed trainer full height) */}
          <div className="grid gap-3 items-stretch" style={{ gridTemplateColumns: '7fr 3fr' }}>
            {/* Left: Mode toggle + Pickers */}
            <div className="flex flex-col gap-3">
              <div className="card-inner p-1 flex">
                <button onClick={() => { setMode('STANDARD'); setIsPlaying(false); setCurrentStepIndex(-1); }} className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${mode === 'STANDARD' ? 'text-primary-sub' : 'text-tx-muted hover:text-tx-sub'}`} style={mode === 'STANDARD' ? { background: 'var(--primary-bg)', border: '1px solid var(--primary)' } : {}}>
                  標準
                </button>
                <button onClick={() => { setMode('POLYRHYTHM'); setIsPlaying(false); setCurrentStepIndex(-1); }} className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${mode === 'POLYRHYTHM' ? 'text-primary-sub' : 'text-tx-muted hover:text-tx-sub'}`} style={mode === 'POLYRHYTHM' ? { background: 'var(--primary-bg)', border: '1px solid var(--primary)' } : {}}>
                  複合節奏
                </button>
              </div>
              <div className="flex items-center justify-center gap-3">
                {mode === 'STANDARD' ? (
                  <>
                    <VerticalPicker value={numerator} min={1} max={16} onChange={setNumerator} label="拍數" />
                    <VerticalPicker value={subIndex} min={0} max={2} onChange={handleSubChange} label="細分" display={(v) => SUB_MAP[subValues[v]] || '?'} />
                  </>
                ) : (
                  <>
                    <VerticalPicker value={polyA} min={2} max={12} onChange={setPolyA} label="A" color="#0ea5e9" />
                    <VerticalPicker value={polyB} min={2} max={12} onChange={setPolyB} label="B" color="var(--status-warning)" />
                  </>
                )}
              </div>
            </div>

            {/* Right: Speed Trainer — stretches to match left column height */}
            <div className="card-inner rounded-xl overflow-hidden transition-all duration-200 flex flex-col" style={trainerSettings.enabled ? { borderColor: 'var(--status-warning-border)' } : {}}>
              <div
                className="p-2 flex items-center justify-between cursor-pointer"
                onClick={() => setTrainerSettings(s => ({...s, enabled: !s.enabled}))}
              >
                <div className="flex items-center gap-1.5">
                  <div className="p-1 rounded-lg transition-all duration-200" style={trainerSettings.enabled ? { background: 'var(--status-warning)', color: 'white' } : { background: 'var(--input-bg)', color: 'var(--tx-muted)' }}>
                    <TrendingUp size={12} />
                  </div>
                  <span className={`font-bold text-[10px] transition-colors ${trainerSettings.enabled ? 'text-tx' : 'text-tx-muted'}`}>
                    漸快
                  </span>
                </div>
                <div className={`toggle-track ${trainerSettings.enabled ? 'active' : ''}`} style={trainerSettings.enabled ? { background: 'var(--status-warning)' } : {}}>
                  <div className="toggle-thumb"></div>
                </div>
              </div>
              {trainerSettings.enabled && (
                <div className="px-2 pb-2 space-y-2 animate-fade-in">
                  <div className="space-y-1">
                    <label className="label block">每 N 小節</label>
                    <div className="flex items-center justify-between">
                      <button onClick={(e) => { e.stopPropagation(); setTrainerSettings(s => ({...s, barCount: Math.max(1, s.barCount - 1)})); }} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer hover:bg-bg-hover"><Minus size={10}/></button>
                      <span className="text-xs font-black text-tx">{trainerSettings.barCount}bar</span>
                      <button onClick={(e) => { e.stopPropagation(); setTrainerSettings(s => ({...s, barCount: Math.min(64, s.barCount + 1)})); }} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer hover:bg-bg-hover"><Plus size={10}/></button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="label block">加速 +</label>
                    <div className="flex items-center justify-between">
                      <button onClick={(e) => { e.stopPropagation(); setTrainerSettings(s => ({...s, increment: Math.max(1, s.increment - 1)})); }} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer hover:bg-bg-hover"><Minus size={10}/></button>
                      <span className="text-xs font-black text-warning">+{trainerSettings.increment}</span>
                      <button onClick={(e) => { e.stopPropagation(); setTrainerSettings(s => ({...s, increment: Math.min(20, s.increment + 1)})); }} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer hover:bg-bg-hover"><Plus size={10}/></button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="label block">再 N 小節</label>
                    <div className="flex items-center justify-between">
                      <button onClick={(e) => { e.stopPropagation(); setTrainerSettings(s => ({...s, downBarCount: Math.max(1, s.downBarCount - 1)})); }} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer hover:bg-bg-hover"><Minus size={10}/></button>
                      <span className="text-xs font-black text-tx">{trainerSettings.downBarCount}bar</span>
                      <button onClick={(e) => { e.stopPropagation(); setTrainerSettings(s => ({...s, downBarCount: Math.min(64, s.downBarCount + 1)})); }} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer hover:bg-bg-hover"><Plus size={10}/></button>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="label block">減速 −（0=不減）</label>
                    <div className="flex items-center justify-between">
                      <button onClick={(e) => { e.stopPropagation(); setTrainerSettings(s => ({...s, decrement: Math.max(0, s.decrement - 1)})); }} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer hover:bg-bg-hover"><Minus size={10}/></button>
                      <span className="text-xs font-black text-warning">−{trainerSettings.decrement}</span>
                      <button onClick={(e) => { e.stopPropagation(); setTrainerSettings(s => ({...s, decrement: Math.min(20, s.decrement + 1)})); }} className="w-5 h-5 rounded flex items-center justify-center cursor-pointer hover:bg-bg-hover"><Plus size={10}/></button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* === Right column (desktop) / Accent Grid === */}
        <div className="w-full card p-3 lg:p-5 flex flex-col gap-2 lg:gap-3">
          <div className="flex items-center justify-between">
            <label className="label lg:text-xs">重音型態</label>
            <button onClick={resetPattern} className="flex items-center gap-1 text-[10px] text-tx-muted hover:text-tx transition-colors cursor-pointer">
              <RotateCcw size={10} /> 重置
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 lg:gap-2 justify-center card-inner p-2 lg:p-3">
            {mode === 'STANDARD' ? (
              Array.from({ length: numerator }).map((_, beatIdx) => (
                <div key={beatIdx} className="flex gap-1 p-1 rounded-lg" style={{ background: 'var(--input-bg)' }}>
                  {Array.from({ length: subdivision }).map((_, subIdx) => {
                    const idx = beatIdx * subdivision + subIdx;
                    return renderBeatCell(idx, grid[idx], true);
                  })}
                </div>
              ))
            ) : (
              grid.map((intensity, idx) => renderBeatCell(idx, intensity, false))
            )}
          </div>
        </div>

      </div>

      <div className="h-4 w-full shrink-0"></div>
    </div>
  );
};

export default Metronome;
