import React from 'react';
import { Send, X } from 'lucide-react';

function ChatPanel({ messages, chatInput, setChatInput, onSend, onClose, chatEndRef }) {
console.log(messages,"Messages")
console.log(onSend,"OnSend")
  return (
    <div className="absolute inset-y-0 right-0 z-20 flex w-full flex-col border-l border-[#20232F] bg-[#0D0F16] sm:static sm:w-80">
      <div className="flex items-center justify-between border-b border-[#20232F] px-4 py-3">
        <span className="text-sm font-medium">Chat</span>
        <button type="button" onClick={onClose} className="text-[#8890A3] hover:text-[#EDEFF4]">
          <X className="h-4 w-4" />
        </button>
      </div>

   <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
  {messages.length === 0 && (
    <p className="mt-6 text-center text-xs text-[#565C6E]">
      No messages yet — say hello.
    </p>
  )}

 {messages.map((message, index) => {
  const isOwn = message.isOwn;


  return (
    <div
      key={`${message.time}-${index}`}
      className={`flex ${isOwn ? "justify-end" : "justify-start"}`}
    >
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-2 shadow-md break-words ${
          isOwn
            ? "bg-emerald-300 text-black rounded-br-md"
            : "bg-gray-700 text-white rounded-bl-md"
        }`}
      >
        {!isOwn && (
          <p className="mb-1 text-xs font-semibold text-blue-300">
            {message.userName}
          </p>
        )}

        <p className="text-sm">{message.message}</p>

        <p
          className={`mt-1 text-right text-[10px] ${
            isOwn ? "text-blue-100" : "text-gray-300"
          }`}
        >
          {new Date(message.time).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </p>
      </div>
    </div>
  );
})}

  <div ref={chatEndRef} />
</div>

      <div className="flex items-center gap-2 border-t border-[#20232F] p-3">
        <input
          type="text"
          value={chatInput}
          onChange={(event) => setChatInput(event.target.value)}
          onKeyDown={(event) => event.key === 'Enter' && onSend()}
          placeholder="Type a message"
          className="flex-1 rounded-lg border border-[#262936] bg-[#14161F] px-3 py-2 text-sm text-[#EDEFF4] placeholder-[#565C6E] outline-none focus:border-[#4C7CF3]"
        />
        <button
          type="button"
          onClick={onSend}
          disabled={!chatInput.trim()}
          className="rounded-lg bg-[#4C7CF3] p-2 text-white transition hover:bg-[#3E68DA] disabled:opacity-40"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default ChatPanel;
