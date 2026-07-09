import React from 'react';

function JoinRoomCard({ roomId, setRoomId, onJoin, onStart, hasJoined, onInputKeyDown }) {
  return (
    <div className="flex h-full items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-[#20232F] bg-[#0b0824] p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.02)] sm:p-8">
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
          onChange={(event) => setRoomId(event.target.value)}
          onKeyDown={onInputKeyDown}
          className="mt-2 w-full rounded-lg border border-[#262936] bg-[#14161F] px-3 py-2.5 text-sm text-[#EDEFF4] placeholder-[#565C6E] outline-none transition focus:border-[#4C7CF3] focus:ring-2 focus:ring-[#4C7CF3]/25"
        />

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onJoin}
            disabled={!roomId.trim()}
            className="flex-1 rounded-lg border border-[#262936] bg-[#14161F] px-4 py-2.5 text-sm font-medium text-[#EDEFF4] transition hover:border-[#333748] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Join room
          </button>
          <button
            type="button"
            onClick={onStart}
            disabled={!roomId.trim()}
            className="flex-1 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#3E68DA] disabled:cursor-not-allowed disabled:opacity-40"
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
  );
}

export default JoinRoomCard;
