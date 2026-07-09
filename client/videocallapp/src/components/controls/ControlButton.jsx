import React from 'react';

function ControlButton({ onClick, active, activeColor = 'bg-[#4C7CF3]', label, children }) {
  return (
    <button
      type="button"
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

export default ControlButton;
