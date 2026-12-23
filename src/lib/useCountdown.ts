import { useEffect, useState } from "react";

export function useCountdown(targetIso: string) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const diffMs = new Date(targetIso).getTime() - now;
  const expired = diffMs <= 0;
  const urgent = !expired && diffMs <= 90 * 60 * 1000;

  if (expired) {
    return { label: "Expired", expired: true, urgent: false, diffMs: 0 };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return {
      label: `${hours}h ${minutes}m left`,
      expired: false,
      urgent,
      diffMs
    };
  }

  return {
    label: `${minutes}m ${String(seconds).padStart(2, "0")}s left`,
    expired: false,
    urgent: true,
    diffMs
  };
}
