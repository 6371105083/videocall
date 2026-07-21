import { useState, useRef, useEffect, useCallback } from 'react';
import io from 'socket.io-client';
import {
  Mic, MicOff, Video, VideoOff, PhoneOff, ScreenShare, ScreenShareOff,
  MessageSquare, Maximize, Minimize
} from 'lucide-react';
import JoinRoomCard from './join/JoinRoomCard';
import ControlButton from './controls/ControlButton';
import CallHeader from './layout/CallHeader';
import VideoStage from './video/VideoStage';
import ChatPanel from './chats/ChatPanel';

const api = (import.meta.env.VITE_API_URL || 'http://localhost:3000').trim();
const socket = io(api, { transports: ['websocket'], reconnection: true, reconnectionAttempts: 5, reconnectionDelay: 500 });

const ICE_CONFIG = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

// function formatDuration(totalSeconds) {
//   const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
//   const s = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
//   return `${m}:${s}`;
// }

function initialsFromRoom(roomId) {
  if (!roomId) return '?';
  return roomId.slice(0, 2).toUpperCase();
}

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

  const [connectionState, setConnectionState] = useState('idle');
  const [callSeconds, setCallSeconds] = useState(0);
  const [micLevel, setMicLevel] = useState(0);
  const [toast, setToast] = useState(null);

  const [messages, setMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [userName, setUserName] = useState(() => {
    if (typeof window === 'undefined') return 'Guest';
    const stored = window.localStorage.getItem('videocall-username');
    return stored || `Guest-${Math.floor(100 + Math.random() * 900)}`;
  });
  const [isTyping, setIsTyping] = useState(false);
  const [typingUser, setTypingUser] = useState('');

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
  // const timerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    setToast({ message, type });
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const createPeerConnection = useCallback((stream) => {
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
  }, [roomId, showToast]);

  const getLocalStream = async () => {
    if (localStreamRef.current) return localStreamRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      startMicMeter(stream);
      return stream;
    } catch (error) {
      showToast(`Camera or microphone unavailable: ${error.message}`, 'error');
      throw error;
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

  const joinRoom = () => {
    if (!roomId.trim()) return showToast('Enter a room ID first', 'error');
    if (socketConnected) {
      socket.emit('join-room', roomId);
    }
    setHasJoined(true);
    setMessages([]);
    showToast(`Joined room ${roomId}`, 'success');
  };

  const startCall = async () => {
    if (!roomId.trim()) return showToast('Enter a room ID first', 'error');
    try {
      if (socketConnected) {
        socket.emit('join-room', roomId);
      }
      setMessages([]);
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

    localStreamRef.current?.getTracks().forEach((track) => track.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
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
    const cameraTrack = localStreamRef.current?.getVideoTracks()[0];
    const sender = peerConnectionRef.current?.getSenders().find((item) => item.track && item.track.kind === 'video');
    if (sender && cameraTrack) await sender.replaceTrack(cameraTrack);
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    screenStreamRef.current = null;
    setIsScreenSharing(false);
  };

  const toggleScreenShare = async () => {
    if (isScreenSharing) return stopScreenShare();
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const screenTrack = screenStream.getVideoTracks()[0];
      const sender = peerConnectionRef.current?.getSenders().find((item) => item.track && item.track.kind === 'video');
      if (sender) await sender.replaceTrack(screenTrack);

      screenStreamRef.current = screenStream;
      if (localVideoRef.current) localVideoRef.current.srcObject = screenStream;
      screenTrack.onended = () => stopScreenShare();

      setIsScreenSharing(true);
    } catch (error) {
      showToast(`Screen share was not started: ${error.message}`, 'error');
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
    const payload = {
      roomId,
      message: text,
      sender: userName,
      isOwn: true,
      time: Date.now(),
      userName,
    };
    setChatInput('');
    socket.emit('chat-message', payload);
    // setMessages((prev) => [...prev, payload]);
    socket.emit('typing', { roomId, userName, isTyping: false });
  };

  const handleChatInput = (value) => {
    setChatInput(value);
    if (!roomId) return;

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    if (value.trim()) {
      socket.emit('typing', { roomId, userName, isTyping: true });
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('typing', { roomId, userName, isTyping: false });
      }, 1200);
    } else {
      socket.emit('typing', { roomId, userName, isTyping: false });
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const savedMessages = window.localStorage.getItem(`videocall-messages-${roomId}`);
    if (roomId && savedMessages) {
      try {
        setMessages(JSON.parse(savedMessages));
      } catch {
        setMessages([]);
      }
    } else {
      setMessages([]);
    }
  }, [roomId]);

  useEffect(() => {
    if (!roomId) return;
    window.localStorage.setItem(`videocall-messages-${roomId}`, JSON.stringify(messages));
  }, [messages, roomId]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('videocall-username', userName);
    }
  }, [userName]);

  useEffect(() => {
    const handleConnect = () => {
      setSocketConnected(true);
      if (roomId.trim()) {
        socket.emit('join-room', roomId);
      }
    };

    const handleDisconnect = () => {
      setSocketConnected(false);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    if (socket.connected && roomId.trim()) {
      socket.emit('join-room', roomId);
      setSocketConnected(true);
    }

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

socket.on("chat-message", (payload) => {
  setMessages((prev) => [
    ...prev,
    {
      ...payload,
      isOwn: payload.userName === userName,
    },
  ]);
});

    socket.on('room-history', (history) => {
      setMessages(history || []);
    });

    socket.on('typing', ({ roomId: typingRoomId, userName: typingUserName, isTyping: typingState }) => {
      if (typingRoomId !== roomId) return;
      if (typingState) {
        setTypingUser(typingUserName);
        setIsTyping(true);
      } else {
        setIsTyping(false);
        setTypingUser('');
      }
    });

    socket.on('user-left', () => {
      showToast('The other participant left the call', 'info');
      setConnectionState('disconnected');
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    });

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('offer');
      socket.off('answer');
      socket.off('ice-candidate');
      socket.off('chat-message');
      socket.off('room-history');
      socket.off('typing');
      socket.off('user-left');
    };
  }, [createPeerConnection, roomId, showToast]);

  useEffect(() => {
    if (isInCall && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [isInCall]);

  // useEffect(() => {
  //   if (isInCall) {
  //     timerRef.current = setInterval(() => setCallSeconds((seconds) => seconds + 1), 1000);
  //   } else {
  //     clearInterval(timerRef.current);
  //   }
  //   return () => clearInterval(timerRef.current);
  // }, [isInCall]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isChatOpen]);

  useEffect(() => {
    setIsTyping(false);
    setTypingUser('');
  }, [roomId]);

  useEffect(() => {
    return () => {
      peerConnectionRef.current?.close();
      localStreamRef.current?.getTracks().forEach((track) => track.stop());
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
      stopMicMeter();
      // clearInterval(timerRef.current);
      clearTimeout(toastTimerRef.current);
      clearTimeout(typingTimeoutRef.current);
    };
  }, []);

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
      className="flex h-screen w-full flex-col bg-[#53ae21] font-[Inter,system-ui,sans-serif] text-[#EDEFF4]"
    >
      <CallHeader
        statusMeta={statusMeta}
        isInCall={isInCall}
        // formattedDuration={formatDuration(callSeconds)}
      />

      <main className="relative flex-1 overflow-hidden">
        {!isInCall ? (
          <JoinRoomCard
            roomId={roomId}
            setRoomId={setRoomId}
            onJoin={joinRoom}
            onStart={startCall}
            hasJoined={hasJoined}
            onInputKeyDown={(event) => event.key === 'Enter' && startCall()}
          />
        ) : (
          <VideoStage
            remoteVideoRef={remoteVideoRef}
            localVideoRef={localVideoRef}
            roomId={roomId}
            copyRoomId={copyRoomId}
            copyOk={copyOk}
            isMuted={isMuted}
            isVideoOff={isVideoOff}
            micLevel={micLevel}
            connectionState={connectionState}
            statusMeta={statusMeta}
            initials={initialsFromRoom(roomId)}
          >
            {isChatOpen && (
              <ChatPanel
                messages={messages}
                chatInput={chatInput}
                setChatInput={handleChatInput}
                onSend={sendMessage}
                onClose={() => setIsChatOpen(false)}
                chatEndRef={chatEndRef}
                userName={userName}
                setUserName={setUserName}
                isTyping={isTyping}
                typingUser={typingUser}
              />
            )}
          </VideoStage>
        )}
      </main>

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

          <ControlButton onClick={() => setIsChatOpen((value) => !value)} active={isChatOpen} activeColor="bg-[#4C7CF3]" label="Chat">
            <MessageSquare className="h-5 w-5" />
          </ControlButton>

          <ControlButton onClick={toggleFullscreen} active={false} label="Fullscreen">
            {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
          </ControlButton>

          <button
            type="button"
            onClick={leaveCall}
            title="Leave call"
            className="ml-2 flex h-11 items-center gap-2 rounded-full bg-rose-600 px-5 text-sm font-medium text-white transition hover:bg-rose-500"
          >
            <PhoneOff className="h-4 w-4" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </footer>
      )}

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

export default VideoCall;
