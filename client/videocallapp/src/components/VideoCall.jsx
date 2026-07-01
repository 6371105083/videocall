import { useState, useRef, useEffect } from 'react';
import io from 'socket.io-client';

const socket = io('https://videocall-xzxp.onrender.com');

function VideoCall() {
  const [roomId, setRoomId] = useState('');
  const [isInCall, setIsInCall] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const localStreamRef = useRef(null);

  const config = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  };

  // ====================== 1. Camera & Microphone Access ======================
  const getLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true
      });
      localStreamRef.current = stream;
      localVideoRef.current.srcObject = stream;
      return stream;
    } catch (err) {
      alert("Cannot access camera/microphone: " + err.message);
    }
  };

  // ====================== 2. Create WebRTC Peer Connection ======================
  const createPeerConnection = (stream) => {
    const pc = new RTCPeerConnection(config);
    peerConnectionRef.current = pc;

    // Add local tracks to connection
    stream.getTracks().forEach(track => pc.addTrack(track, stream));

    // Receive remote stream
    pc.ontrack = (event) => {
      remoteVideoRef.current.srcObject = event.streams[0];
    };

    // ====================== 4. ICE Candidates ======================
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('ice-candidate', {
          roomId,
          candidate: event.candidate
        });
      }
    };

    return pc;
  };

  // ====================== Start Call (Offer) ======================
  const startCall = async () => {
    if (!roomId) return alert("Please enter Room ID");

    const stream = await getLocalStream();
    const pc = createPeerConnection(stream);

    // Create Offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    socket.emit('offer', { roomId, offer });
    setIsInCall(true);
  };

  // ====================== Handle Incoming Signaling ======================
  useEffect(() => {
    socket.on('offer', async ({ offer, from }) => {
      const stream = await getLocalStream();
      const pc = createPeerConnection(stream);

      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      socket.emit('answer', { roomId, answer });
    });

    socket.on('answer', async ({ answer }) => {
      await peerConnectionRef.current?.setRemoteDescription(new RTCSessionDescription(answer));
    });

    socket.on('ice-candidate', async ({ candidate }) => {
      await peerConnectionRef.current?.addIceCandidate(new RTCIceCandidate(candidate));
    });

    return () => {
      socket.off('offer');
      socket.off('answer');
      socket.off('ice-candidate');
    };
  }, [roomId]);

  return (
    <div style={{ textAlign: 'center', padding: '20px', fontFamily: 'Arial' }}>
      <h1>One-to-One Video Call (React + WebRTC)</h1>

      <input
        type="text"
        placeholder="Enter Room ID (same in both tabs)"
        value={roomId}
        onChange={(e) => setRoomId(e.target.value)}
        style={{ padding: '10px', fontSize: '16px', width: '300px' }}
      />
      <br /><br />

      <button onClick={() => socket.emit('join-room', roomId)} style={{ padding: '10px 20px' }}>
        Join Room
      </button>
      <button onClick={startCall} disabled={!roomId} style={{ padding: '10px 20px', marginLeft: '10px' }}>
        Start Call
      </button>

      <div style={{ display: 'flex', justifyContent: 'center', gap: '40px', marginTop: '30px' }}>
        <div>
          <h3>Local Video (You)</h3>
          <video ref={localVideoRef} autoPlay playsInline muted style={{ width: '450px', border: '2px solid #4CAF50' }} />
        </div>
        <div>
          <h3>Remote Video</h3>
          <video ref={remoteVideoRef} autoPlay playsInline style={{ width: '450px', border: '2px solid #2196F3' }} />
        </div>
      </div>
    </div>
  );
}

export default VideoCall;