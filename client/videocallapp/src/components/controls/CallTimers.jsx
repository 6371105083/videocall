import React, { useEffect, useRef, useState } from "react";

function formatDuration(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  return [hrs, mins, secs]
    .map((value) => value.toString().padStart(2, "0"))
    .join(":");
}

function CallTimer({ isInCall }) {
  const [callSeconds, setCallSeconds] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!isInCall) {
      setCallSeconds(0);
      return;
    }

    timerRef.current = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timerRef.current);
  }, [isInCall]);

  return (
    <span className="text-sm font-medium text-white">
      {formatDuration(callSeconds)}
    </span>
  );
}

export default React.memo(CallTimer);