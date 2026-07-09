import { useState, useRef, useEffect, useCallback } from 'react';
import io from 'socket.io-client';
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, ScreenShare, ScreenShareOff,
  MessageSquare, Copy, Check, Maximize, Minimize, Send, Signal, X
} from 'lucide-react';

const socket = io('https://videocall-xzxp.onrender.com');

const ICE_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function formatDuration(totalSeconds) {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function initialsFromRoom(roomId) {
  if (!roomId) return '?';
  return roomId.slice(0, 2).toUpperCase();
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

function VideoCall() {
  const [roomId, setRoomId] = useState('');
  const [isInCall, setIsInCall] = useState(false);
  const [hasJoined, setHasJoined] = useState(false);

  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [copyOk, setCopyOk] = useState(false);

  const [connectionState, setConnectionState] = useState('idle'); // idle | connecting | connected | disconnected | failed
  const [callSeconds, setCallSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0); // 0-100
  const [toast, setToast] = useState(null);

  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const containerRef = useRef(null);
  const chatEndRef = useRef(null);

  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(null);
  const timerRef = useRef(null);
  const toastTimerRef = useRef(null);

  // -------------------------------------------------------------------------
  // Toast
  // -------------------------------------------------------------------------
  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // -------------------------------------------------------------------------
  // Media acquisition
  // -------------------------------------------------------------------------
  const getLocalStream = async () => {
    if (localStreamRef.current) return localStreamRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      startMicMeter(stream);
      return stream;
    } catch (err) {
      showToast('Camera or microphone unavailable: ' + err.message, 'error');
      throw err;
    }
  };

  const startMicMeter = (stream) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioCtxRef.current = audioCtx;
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / data.length;
        setMicLevel(Math.min(100, Math.round((avg / 160) * 100)));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Web Audio not available — silently skip the meter.
    }
  };

  const stopMicMeter = () => {
    cancelAnimationFrame(rafRef.current);
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
    setMicLevel(0);
  };

  // -------------------------------------------------------------------------
  // Peer connection
  // -------------------------------------------------------------------------
  const createPeerConnection = (stream) => {
    const pc = new RTCPeerConnection(ICE_CONFIG);
    peerConnectionRef.current = pc;

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));

    pc.ontrack = (event) => {
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = event.streams[0];
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('ice-candidate', { roomId, candidate: event.candidate });
      }
    };

    pc.onconnectionstatechange = () => {
      setConnectionState(pc.connectionState);
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        showToast('Connection lost with the other participant', 'error');
      }
    };

    return pc;
  };

  // -------------------------------------------------------------------------
  // Call lifecycle
  // -------------------------------------------------------------------------
  const joinRoom = () => {
    if (!roomId.trim()) return showToast('Enter a room ID first', 'error');
    socket.emit('join-room', roomId);
    setHasJoined(true);
    showToast(`Joined room ${roomId}`, 'success');
  };

  const startCall = async () => {
    if (!roomId.trim()) return showToast('Enter a room ID first', 'error');
    try {
      setConnectionState('connecting');
      const stream = await getLocalStream();
      const pc = createPeerConnection(stream);

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket.emit('offer', { roomId, offer });
      setIsInCall(true);
    } catch {
      setConnectionState('idle');
    }
  };

  const leaveCall = () => {
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;

    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;

    stopMicMeter();
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;

    socket.emit('leave-room', roomId);

    setIsInCall(false);
    setHasJoined(false);
    setConnectionState('idle');
    setCallSeconds(0);
    setIsMuted(false);
    setIsVideoOff(false);
    setIsScreenSharing(false);
    setIsChatOpen(false);
    showToast('You left the call', 'info');
  };

  // -------------------------------------------------------------------------
  // Controls
  // -------------------------------------------------------------------------
  const toggleMute = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setIsMuted(!track.enabled);
  };

  const toggleVideo = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setIsVideoOff(!track.enabled);
  };

  const stopScreenShare = async () => {
    const camTrack = localStreamRef.current?.getVideoTracks()[0];
    const sender = peerConnectionRef.current?.getSenders().find((s) => s.track && s.track.kind === 'video');
    if (sender && camTrack) await sender.replaceTrack(camTrack);
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setIsScreenSharing(false);
  };

  const toggleScreenShare = async () => {
    if (isScreenSharing) return stopScreenShare();
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      const sender = peerConnectionRef.current?.getSenders().find((s) => s.track && s.track.kind === 'video');
      if (sender) await sender.replaceTrack(screenTrack);

      screenStreamRef.current = screenStream;
      if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
      screenTrack.onended = () => stopScreenShare();

      setIsScreenSharing(true);
    } catch (err) {
      showToast('Screen share was not started: ' + err.message, 'error');
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  const copyRoomId = async () => {
    if (!roomId) return;
    try {
      await navigator.clipboard.writeText(roomId);
      setCopyOk(true);
      showToast('Room ID copied to clipboard', 'success');
      setTimeout(() => setCopyOk(false), 1600);
    } catch {
      showToast('Could not copy — copy it manually', 'error');
    }
  };

  const sendMessage = () => {
    const text = chatInput.trim();
    if (!text) return;
    const payload = { roomId, message: text, sender: 'You', time: Date.now() };
    socket.emit('chat-message', payload);
    setMessages((prev) => [...prev, payload]);
    setChatInput('');
  };

  // -------------------------------------------------------------------------
  // Socket signaling
  // -------------------------------------------------------------------------
  useEffect(() => {
    socket.on('offer', async ({ offer }) => {
      try {
        setConnectionState('connecting');
        const stream = await getLocalStream();
        const pc = createPeerConnection(stream);

        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit('answer', { roomId, answer });
        setIsInCall(true);
      } catch {
        setConnectionState('idle');
      }
    });

    socket.on('answer', async ({ answer }) => {
      await peerConnectionRef.current?.setRemoteDescription(new RTCSessionDescription(answer));
    });

    socket.on('ice-candidate', async ({ candidate }) => {
      try {
        await peerConnectionRef.current?.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore late/duplicate candidates.
      }
    });

    socket.on('chat-message', (payload) => {
      setMessages((prev) => [...prev, { ...payload, sender: 'Them' }]);
    });

    socket.on('user-left', () => {
      showToast('The other participant left the call', 'info');
      setConnectionState('disconnected');
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    });

    return () => {
      socket.off('offer');
      socket.off('answer');
      socket.off('ice-candidate');
      socket.off('chat-message');
      socket.off('user-left');
    };
  }, [roomId]);

  // Call duration timer
  useEffect(() => {
    if (isInCall) {
      timerRef.current = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isInCall]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isChatOpen]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      peerConnectionRef.current?.close();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      stopMicMeter();
      clearInterval(timerRef.current);
      clearTimeout(toastTimerRef.current);
    };
  }, []);

  // -------------------------------------------------------------------------
  // Derived UI state
  // -------------------------------------------------------------------------
  const statusMeta = {
    idle: { label: 'Not connected', dot: 'bg-slate-500' },
    connecting: { label: 'Connecting…', dot: 'bg-amber-400 animate-pulse' },
    connected: { label: 'Connected', dot: 'bg-emerald-400' },
    disconnected: { label: 'Disconnected', dot: 'bg-rose-500' },
    failed: { label: 'Connection failed', dot: 'bg-rose-500' },
  }[connectionState] ?? { label: connectionState, dot: 'bg-slate-500' };

  return (
    <div
      ref={containerRef}
      className="flex h-screen w-full flex-col bg-[#0A0B10] font-[Inter,system-ui,sans-serif] text-[#EDEFF4]"
    >
      {/* ============================= Top bar ============================= */}
      <header className="flex flex-shrink-0 items-center justify-between gap-3 border-b border-[#20232F] bg-[#0D0F16]/90 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#4C7CF3]/15">
            <Signal className="h-4 w-4 text-[#6E93F7]" />
          </div>
          <span className="hidden font-[JetBrains_Mono,monospace] text-sm font-medium tracking-tight text-[#EDEFF4] sm:block">
            Signal Room
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${statusMeta.dot}`} />
          <span className="hidden text-xs text-[#8890A3] sm:block">{statusMeta.label}</span>
          {isInCall && (
            <span className="ml-1 rounded-md bg-[#14161F] px-2 py-1 font-[JetBrains_Mono,monospace] text-xs text-[#B7BDCC]">
              {formatDuration(callSeconds)}
            </span>
          )}
        </div>
      </header>

      {/* ============================= Main stage ============================= */}
      <main className="relative flex-1 overflow-hidden">
        {!isInCall ? (
          // --------------------------- Join screen ---------------------------
          <div className="flex h-full items-center justify-center px-4">
            <div className="w-full max-w-sm rounded-2xl border border-[#20232F] bg-[#0D0F16] p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.02)] sm:p-8">
              <h1 className="font-[JetBrains_Mono,monospace] text-lg font-semibold text-[#EDEFF4]">
                Start or join a call
              </h1>
              <p className="mt-1 text-sm text-[#8890A3]">
                Use the same room ID on both ends to connect.
              </p>

              <label className="mt-6 block text-xs font-medium uppercase tracking-wide text-[#8890A3]">
                Room ID
              </label>
              <input
                type="text"
                placeholder="e.g. team-standup"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && startCall()}
                className="mt-2 w-full rounded-lg border border-[#262936] bg-[#14161F] px-3 py-2.5 text-sm text-[#EDEFF4] placeholder-[#565C6E] outline-none transition focus:border-[#4C7CF3] focus:ring-2 focus:ring-[#4C7CF3]/25"
              />

              <div className="mt-5 flex gap-2">
                <button
                  onClick={joinRoom}
                  disabled={!roomId.trim()}
                  className="flex-1 rounded-lg border border-[#262936] bg-[#14161F] px-4 py-2.5 text-sm font-medium text-[#EDEFF4] transition hover:border-[#333748] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Join room
                </button>
                <button
                  onClick={startCall}
                  disabled={!roomId.trim()}
                  className="flex-1 rounded-lg bg-[#4C7CF3] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#3E68DA] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Start call
                </button>
              </div>

              {hasJoined && (
                <p className="mt-4 text-center text-xs text-[#6FCF97]">
                  Waiting in room "{roomId}" for someone to call in…
                </p>
              )}
            </div>
          </div>
        ) : (
          // --------------------------- In-call layout ---------------------------
          <div className="flex h-full">
            <div className="relative flex-1">
              {/* Remote video (full stage) */}
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="h-full w-full bg-[#050609] object-cover"
              />
              {connectionState !== 'connected' && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#050609]/70">
                  <div className="text-center">
                    <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-2 border-[#4C7CF3] border-t-transparent" />
                    <p className="font-[JetBrains_Mono,monospace] text-sm text-[#8890A3]">
                      {statusMeta.label}
                    </p>
                  </div>
                </div>
              )}

              {/* Local video PiP */}
              <div
                className="absolute bottom-4 right-4 aspect-video w-32 overflow-hidden rounded-xl border-2 shadow-lg transition-all sm:w-48"
                style={{ borderColor: micLevel > 12 && !isMuted ? '#4C7CF3' : '#20232F' }}
              >
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-cover ${isVideoOff ? 'hidden' : 'block'}`}
                />
                {isVideoOff && (
                  <div className="flex h-full w-full items-center justify-center bg-[#14161F]">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#4C7CF3]/20 text-xs font-semibold text-[#8FADF9] sm:h-11 sm:w-11">
                      {initialsFromRoom(roomId)}
                    </div>
                  </div>
                )}
                {isMuted && (
                  <div className="absolute bottom-1 right-1 rounded-full bg-[#0A0B10]/80 p-1">
                    <MicOff className="h-3 w-3 text-rose-400" />
                  </div>
                )}
              </div>

              {/* Room badge */}
              <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-[#0A0B10]/70 px-3 py-1.5 backdrop-blur">
                <span className="font-[JetBrains_Mono,monospace] text-xs text-[#B7BDCC]">{roomId}</span>
                <button onClick={copyRoomId} className="text-[#8890A3] transition hover:text-[#EDEFF4]">
                  {copyOk ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {/* ----------------------------- Chat panel ----------------------------- */}
            {isChatOpen && (
              <div className="absolute inset-y-0 right-0 z-20 flex w-full flex-col border-l border-[#20232F] bg-[#0D0F16] sm:static sm:w-80">
                <div className="flex items-center justify-between border-b border-[#20232F] px-4 py-3">
                  <span className="text-sm font-medium">Chat</span>
                  <button onClick={() => setIsChatOpen(false)} className="text-[#8890A3] hover:text-[#EDEFF4]">
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
                  {messages.length === 0 && (
                    <p className="mt-6 text-center text-xs text-[#565C6E]">No messages yet — say hello.</p>
                  )}
                  {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.sender === 'You' ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${
                          m.sender === 'You' ? 'bg-[#4C7CF3] text-white' : 'bg-[#14161F] text-[#EDEFF4]'
                        }`}
                      >
                        {m.message}
                      </div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
                <div className="flex items-center gap-2 border-t border-[#20232F] p-3">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                    placeholder="Type a message"
                    className="flex-1 rounded-lg border border-[#262936] bg-[#14161F] px-3 py-2 text-sm text-[#EDEFF4] placeholder-[#565C6E] outline-none focus:border-[#4C7CF3]"
                  />
                  <button
                    onClick={sendMessage}
                    disabled={!chatInput.trim()}
                    className="rounded-lg bg-[#4C7CF3] p-2 text-white transition hover:bg-[#3E68DA] disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ============================= Control bar ============================= */}
      {isInCall && (
        <footer className="flex flex-shrink-0 items-center justify-center gap-2 border-t border-[#20232F] bg-[#0D0F16]/90 px-4 py-3 backdrop-blur sm:gap-3">
          <ControlButton onClick={toggleMute} active={isMuted} activeColor="bg-rose-500" label={isMuted ? 'Unmute' : 'Mute'}>
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </ControlButton>

          <ControlButton onClick={toggleVideo} active={isVideoOff} activeColor="bg-rose-500" label={isVideoOff ? 'Start video' : 'Stop video'}>
            {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </ControlButton>

          <ControlButton onClick={toggleScreenShare} active={isScreenSharing} activeColor="bg-[#4C7CF3]" label={isScreenSharing ? 'Stop sharing' : 'Share screen'}>
            {isScreenSharing ? <ScreenShareOff className="h-5 w-5" /> : <ScreenShare className="h-5 w-5" />}
          </ControlButton>

          <ControlButton onClick={() => setIsChatOpen((v) => !v)} active={isChatOpen} activeColor="bg-[#4C7CF3]" label="Chat">
            <MessageSquare className="h-5 w-5" />
          </ControlButton>

          <ControlButton onClick={toggleFullscreen} active={false} label="Fullscreen">
            {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </ControlButton>

          <button
            onClick={leaveCall}
            title="Leave call"
            className="ml-2 flex h-11 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-medium text-white transition hover:bg-rose-500"
          >
            <PhoneOff className="h-4 w-4" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </footer>
      )}

      {/* ============================= Toast ============================= */}
      {toast && (
        <div
          className={`pointer-events-none fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-lg px-4 py-2 text-sm shadow-lg ${
            toast.type === 'error'
              ? 'bg-rose-500/95 text-white'
              : toast.type === 'success'
              ? 'bg-emerald-500/95 text-white'
              : 'bg-[#14161F] text-[#EDEFF4]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reusable pill-style control button
// ---------------------------------------------------------------------------
function ControlButton({ onClick, active, activeColor = 'bg-[#4C7CF3]', label, children }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
        active
          ? `${activeColor} border-transparent text-white`
          : 'border-[#262936] bg-[#14161F] text-[#B7BDCC] hover:border-[#333748] hover:text-[#EDEFF4]'
      }`}
    >
      {children}
    </button>
  );
}

export default VideoCall;