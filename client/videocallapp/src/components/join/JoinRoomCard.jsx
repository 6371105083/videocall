import React, { useEffect, useRef, useState } from 'react';
import { Dices, Copy, Check, Loader2, ArrowRight, Radio, Zap, CalendarClock, ChevronDown, X } from 'lucide-react';

const PRESETS = ['team-standup', 'design-sync', 'retro'];
const ADJECTIVES = ['amber', 'quiet', 'north', 'lunar', 'swift', 'coral', 'ember', 'violet'];
const NOUNS = ['harbor', 'circuit', 'meadow', 'signal', 'summit', 'orbit', 'canyon', 'lantern'];
const ROOM_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/i;

function generateRoomId() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const num = Math.floor(10 + Math.random() * 90);
  return `${adj}-${noun}-${num}`;
}

function MeterBars({ active }) {
  const bars = [0, 1, 2, 3, 4, 5, 6];
  return (
    <div className="flex items-end gap-[3px]" aria-hidden="true">
      {bars.map((i) => (
        <span
          key={i}
          className={`meter-bar w-[3px] rounded-[1px] ${active ? 'meter-bar-live' : ''}`}
          style={{ animationDelay: `${i * 90}ms`, height: active ? undefined : '4px' }}
        />
      ))}
    </div>
  );
}

function RockerSwitch({ label, on, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={on}
      className="flex flex-1 items-center justify-between rounded-md border border-[#23252E] bg-[#0D0E13] px-3 py-2 transition hover:border-[#33353F]"
    >
      <span className="font-[JetBrains_Mono,monospace] text-[11px] uppercase tracking-wide text-[#868A99]">
        {label}
      </span>
      <span
        className={`relative h-4 w-8 rounded-full transition-colors ${on ? 'bg-[#52D17C]/30' : 'bg-[#2A2C35]'}`}
      >
        <span
          className={`absolute top-0.5 h-3 w-3 rounded-full transition-all ${
            on ? 'left-[18px] bg-[#52D17C]' : 'left-0.5 bg-[#5A5E6B]'
          }`}
        />
      </span>
    </button>
  );
}

function JoinRoomCard({
  roomId: roomIdProp,
  setRoomId: setRoomIdProp,
  onJoin: onJoinProp,
  onStart: onStartProp,
  hasJoined: hasJoinedProp,
  onInputKeyDown,
}) {
  const [internalRoomId, setInternalRoomId] = useState('');
  const [internalHasJoined, setInternalHasJoined] = useState(false);
  const roomId = roomIdProp !== undefined ? roomIdProp : internalRoomId;
  const setRoomId = setRoomIdProp || setInternalRoomId;
  const hasJoined = hasJoinedProp !== undefined ? hasJoinedProp : internalHasJoined;

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [copied, setCopied] = useState(false);
  const [loadingAction, setLoadingAction] = useState(null);
  const [touched, setTouched] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduled, setScheduled] = useState(null);
  const copyTimeout = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => () => clearTimeout(copyTimeout.current), []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const trimmed = roomId.trim();
  const isValid = trimmed.length === 0 || ROOM_ID_PATTERN.test(trimmed);
  const canSubmit = trimmed.length > 0 && isValid;

  const runAction = async (kind, handler) => {
    if (!canSubmit || loadingAction) return;
    setLoadingAction(kind);
    try {
      if (handler) {
        await handler();
      } else {
        await new Promise((res) => setTimeout(res, 700));
        setInternalHasJoined(true);
      }
    } finally {
      setLoadingAction(null);
    }
  };

  const handleGenerate = () => {
    setRoomId(generateRoomId());
    setTouched(true);
  };

  const handlePreset = (preset) => {
    setRoomId(preset);
    setTouched(true);
  };

  const handleInstantMeeting = () => {
    setMenuOpen(false);
    setScheduleOpen(false);
    runAction('start', onStartProp);
  };

  const handleOpenSchedule = () => {
    setMenuOpen(false);
    setScheduleOpen(true);
  };

  const handleConfirmSchedule = async () => {
    if (!scheduleDate || !scheduleTime || !canSubmit) return;
    const when = `${scheduleDate}T${scheduleTime}`;
    setLoadingAction('schedule');
    try {
      if (onStartProp) {
        await onStartProp({ scheduled: true, scheduledFor: when });
      } else {
        await new Promise((res) => setTimeout(res, 700));
      }
      setScheduled(when);
      setScheduleOpen(false);
    } finally {
      setLoadingAction(null);
    }
  };

  const handleCopy = async () => {
    if (!trimmed) return;
    try {
      await navigator.clipboard.writeText(trimmed);
      setCopied(true);
      clearTimeout(copyTimeout.current);
      copyTimeout.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div className="flex h-full items-center justify-center px-4">
      <style>{`
        @keyframes meterPulse {
          0%, 100% { height: 4px; opacity: .45; }
          50% { height: 16px; opacity: 1; }
        }
        .meter-bar { background: #3A3D48; height: 4px; transition: height .2s; }
        .meter-bar-live { background: #52D17C; animation: meterPulse 1.1s ease-in-out infinite; }
        @keyframes cursorBlink { 0%, 45% { opacity: 1; } 50%, 100% { opacity: 0; } }
        .lcd-cursor { animation: cursorBlink 1.1s step-end infinite; }
        .lcd-glow { text-shadow: 0 0 12px rgba(245,166,35,0.35); }
      `}</style>

      <div className="w-full max-w-sm rounded-xl border border-[#23252E] bg-[#0A0B0F] p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.015)] sm:p-8">
        {/* console header strip */}
        <div className="flex items-center justify-between border-b border-[#1B1C24] pb-4">
          <div className="flex items-center gap-2">
            <Radio size={14} className="text-[#F5A623]" strokeWidth={2.25} />
            <span className="font-[JetBrains_Mono,monospace] text-[11px] font-medium uppercase tracking-[0.14em] text-[#868A99]">
              call console
            </span>
          </div>
          <MeterBars active={hasJoined} />
        </div>

        <h1 className="mt-4 font-[JetBrains_Mono,monospace] text-lg font-semibold text-[#F0F1F3]">
          Create or join a call
        </h1>
        <p className="mt-1 text-sm text-[#868A99]">
          Share one channel ID with the other side to connect.
        </p>

        {/* channel readout */}
        <div className="mt-6">
          <div className="flex items-center justify-between">
            <label htmlFor="room-id" className="text-[11px] font-medium uppercase tracking-wide text-[#868A99]">
              Channel ID
            </label>
            <button
              type="button"
              onClick={handleGenerate}
              className="flex items-center gap-1 text-[11px] font-medium text-[#F5A623] transition hover:text-[#FFC15C]"
            >
              <Dices size={12} strokeWidth={2.25} />
              Generate
            </button>
          </div>

          <div
            className={`mt-2 flex items-center rounded-lg border bg-[#0D0E13] pl-3 pr-1.5 transition ${
              touched && !isValid
                ? 'border-[#E2665A]'
                : 'border-[#23252E] focus-within:border-[#F5A623]/60'
            }`}
          >
            <input
              id="room-id"
              type="text"
              placeholder="team-standup"
              value={roomId}
              onChange={(event) => {
                setRoomId(event.target.value);
                setTouched(true);
              }}
              onKeyDown={onInputKeyDown}
              spellCheck={false}
              className="lcd-glow w-full bg-transparent py-2.5 font-[JetBrains_Mono,monospace] text-[15px] tracking-wide text-[#F5A623] placeholder-[#4B4F5C] outline-none"
            />
            <span className="lcd-cursor mr-1 h-4 w-[2px] shrink-0 bg-[#F5A623]" />
            {trimmed.length > 0 && (
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy channel ID"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#868A99] transition hover:bg-white/5 hover:text-[#F0F1F3]"
              >
                {copied ? <Check size={13} className="text-[#52D17C]" /> : <Copy size={13} />}
              </button>
            )}
          </div>
          <p className={`mt-1.5 text-xs ${touched && !isValid ? 'text-[#E2665A]' : 'text-[#4B4F5C]'}`}>
            {touched && !isValid ? 'Letters, numbers, and hyphens only.' : 'Lowercase letters, numbers, hyphens.'}
          </p>

          {/* presets */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handlePreset(preset)}
                className={`rounded-full border px-2.5 py-1 font-[JetBrains_Mono,monospace] text-[11px] transition ${
                  trimmed === preset
                    ? 'border-[#F5A623]/50 bg-[#F5A623]/10 text-[#F5A623]'
                    : 'border-[#23252E] text-[#868A99] hover:border-[#33353F] hover:text-[#F0F1F3]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* device switches */}
        <div className="mt-5 flex gap-2">
          <RockerSwitch label="Mic" on={micOn} onToggle={() => setMicOn((v) => !v)} />
          <RockerSwitch label="Camera" on={camOn} onToggle={() => setCamOn((v) => !v)} />
        </div>

        {/* actions */}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => runAction('join', onJoinProp)}
            disabled={!canSubmit || !!loadingAction}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#23252E] bg-[#0D0E13] px-4 py-2.5 text-sm font-medium text-[#F0F1F3] transition hover:border-[#33353F] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loadingAction === 'join' ? <Loader2 size={14} className="animate-spin" /> : 'Join channel'}
          </button>
          <div ref={menuRef} className="relative flex-1">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              disabled={!canSubmit || !!loadingAction}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#F5A623] px-4 py-2.5 text-sm font-semibold text-[#221602] shadow-[0_0_0_1px_rgba(245,166,35,0.4)] transition hover:bg-[#FFB43D] hover:shadow-[0_0_16px_rgba(245,166,35,0.35)] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
            >
              {loadingAction === 'start' || loadingAction === 'schedule' ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <>
                  New meeting
                  <ChevronDown size={14} className={`transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
                </>
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute bottom-[calc(100%+8px)] right-0 z-20 w-56 overflow-hidden rounded-lg border border-[#23252E] bg-[#0D0E13] shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleInstantMeeting}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-white/5"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#F5A623]/12 text-[#F5A623]">
                    <Zap size={13} />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-[#F0F1F3]">Instant meeting</span>
                    <span className="block text-xs text-[#868A99]">Go live on this channel now</span>
                  </span>
                </button>
                <div className="h-px bg-[#1B1C24]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleOpenSchedule}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition hover:bg-white/5"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#52D17C]/12 text-[#52D17C]">
                    <CalendarClock size={13} />
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-[#F0F1F3]">Create for later</span>
                    <span className="block text-xs text-[#868A99]">Pick a date and time</span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {scheduleOpen && (
          <div className="mt-3 rounded-lg border border-[#23252E] bg-[#0D0E13] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-[#868A99]">
                <CalendarClock size={12} />
                Schedule "{trimmed || 'channel'}"
              </span>
              <button
                type="button"
                onClick={() => setScheduleOpen(false)}
                aria-label="Close schedule panel"
                className="text-[#868A99] transition hover:text-[#F0F1F3]"
              >
                <X size={13} />
              </button>
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                type="date"
                value={scheduleDate}
                onChange={(event) => setScheduleDate(event.target.value)}
                className="flex-1 rounded-md border border-[#23252E] bg-[#0A0B0F] px-2.5 py-2 text-xs text-[#F0F1F3] outline-none focus:border-[#F5A623]/60 [color-scheme:dark]"
              />
              <input
                type="time"
                value={scheduleTime}
                onChange={(event) => setScheduleTime(event.target.value)}
                className="flex-1 rounded-md border border-[#23252E] bg-[#0A0B0F] px-2.5 py-2 text-xs text-[#F0F1F3] outline-none focus:border-[#F5A623]/60 [color-scheme:dark]"
              />
            </div>
            <button
              type="button"
              onClick={handleConfirmSchedule}
              disabled={!scheduleDate || !scheduleTime || !!loadingAction}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md bg-[#52D17C]/15 px-3 py-2 text-xs font-semibold text-[#52D17C] transition hover:bg-[#52D17C]/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loadingAction === 'schedule' ? <Loader2 size={13} className="animate-spin" /> : 'Confirm schedule'}
            </button>
          </div>
        )}

        {scheduled && !scheduleOpen && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-[#52D17C]">
            <Check size={12} />
            Scheduled for {new Date(scheduled).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        )}

        {hasJoined && (
          <div className="mt-4 flex items-center justify-between rounded-lg border border-[#1E3A2C] bg-[#0D1712] px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#52D17C] opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#52D17C]" />
              </span>
              <span className="font-[JetBrains_Mono,monospace] text-xs text-[#52D17C]">
                on air · "{trimmed}"
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[10px] font-medium text-[#52D17C] transition hover:bg-white/5"
            >
              {copied ? <Check size={11} /> : <Copy size={11} />}
              {copied ? 'copied' : 'copy link'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default JoinRoomCard;