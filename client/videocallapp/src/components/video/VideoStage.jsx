import React from 'react';
import { Check, Copy, MicOff } from 'lucide-react';

function VideoStage({
  remoteVideoRef,
  localVideoRef,
  roomId,
  copyRoomId,
  copyOk,
  isMuted,
  isVideoOff,
  micLevel,
  connectionState,
  statusMeta,
  initials,
  children,
}) {
  return (
    <div className="flex h-full">
      <div className="relative flex-1">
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
                {initials}
              </div>
            </div>
          )}
          {isMuted && (
            <div className="absolute bottom-1 right-1 rounded-full bg-[#0A0B10]/80 p-1">
              <MicOff className="h-3 w-3 text-rose-400" />
            </div>
          )}
        </div>

        <div className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-[#0A0B10]/70 px-3 py-1.5 backdrop-blur">
          <span className="font-[JetBrains_Mono,monospace] text-xs text-[#B7BDCC]">{roomId}</span>
          <button type="button" onClick={copyRoomId} className="text-[#8890A3] transition hover:text-[#EDEFF4]">
            {copyOk ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {children}
    </div>
  );
}

export default VideoStage;
