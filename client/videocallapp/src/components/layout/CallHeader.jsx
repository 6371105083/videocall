import React from 'react';
import { Signal } from 'lucide-react';

function CallHeader({ statusMeta, isInCall, formattedDuration }) {
  return (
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
            {formattedDuration}
          </span>
        )}
      </div>
    </header>
  );
}

export default CallHeader;
