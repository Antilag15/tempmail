import { useEffect, useState } from 'react';
import { formatCountdown } from '../lib/format.js';

/** Circular countdown showing how long the inbox has left. */
export default function CountdownRing({ createdAt, expiresAt, size = 72 }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const total = Math.max(1, expiresAt - createdAt);
  const remaining = Math.max(0, expiresAt - now);
  const fraction = remaining / total;

  const stroke = 6;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const color = fraction > 0.25 ? 'text-indigo-500' : fraction > 0.1 ? 'text-amber-500' : 'text-rose-500';

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="timer"
      aria-label={`Inbox expires in ${formatCountdown(remaining)}`}
      title="Time until this inbox and all its emails are deleted"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" className="stroke-slate-200 dark:stroke-slate-800" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - fraction)}
          className={`${color} transition-[stroke-dashoffset] duration-1000 ease-linear`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="font-mono text-sm font-semibold tabular-nums">{formatCountdown(remaining)}</span>
      </div>
    </div>
  );
}
