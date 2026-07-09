import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import JoinRoomCard from '../components/join/JoinRoomCard';

function HomePage() {
  const [roomId, setRoomId] = useState('');
  const navigate = useNavigate();

  const goToRoom = () => {
    const nextRoomId = roomId.trim();
    if (!nextRoomId) return;
    navigate(`/room/${encodeURIComponent(nextRoomId)}`);
  };

  return (
    <div className="min-h-screen bg-[#0A0B10]">
      <JoinRoomCard
        roomId={roomId}
        setRoomId={setRoomId}
        onJoin={goToRoom}
        onStart={goToRoom}
        hasJoined={false}
        onInputKeyDown={(event) => event.key === 'Enter' && goToRoom()}
      />
    </div>
  );
}

export default HomePage;
