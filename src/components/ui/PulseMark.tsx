/** The DataPulse heartbeat line, drawn in the current text colour. */
export function PulseMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M5 17h5l3-8 5 15 3-9 2 2h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A long heartbeat trace: draws itself once, or keeps running while work is in progress. */
export function PulseLine({ className, running = false }: { className?: string; running?: boolean }) {
  return (
    <svg className={className} viewBox={running ? '0 0 72 32' : '0 0 640 64'} aria-hidden="true">
      <path
        d={
          running
            ? 'M2 17h20l5-10 8 21 6-15 4 4h25'
            : 'M2 36h214l12-20 20 42 16-32 8 10h150l7-12 12 24 9-18 5 6h183'
        }
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={running ? 2.5 : 3}
        strokeLinejoin="round"
        style={{ strokeDasharray: 1, animation: running ? 'run 1.5s linear infinite' : 'draw 1.1s ease-out' }}
      />
    </svg>
  );
}
