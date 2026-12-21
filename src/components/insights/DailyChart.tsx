import { useState } from 'react';
import styles from './Insights.module.css';

interface Day {
  date: string;
  queries: number;
}

const W = 440;
const H = 168;
const PAD = { top: 22, right: 8, bottom: 26, left: 30 };
const BAR_MAX = 24;

/** A tick step that gives at most ~4 clean gridlines: 1, 2, 5, 10, 20, 50… */
function niceStep(max: number) {
  const raw = Math.max(1, max) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
}

const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' });
const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * Questions per day as columns: one series, so no legend; the title says
 * what is plotted. Only the busiest day and today carry a value label; every
 * value is in the tooltip (hover or keyboard focus) and the table view.
 */
export function DailyChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...days.map((d) => d.queries));
  const step = niceStep(max);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const band = plotW / days.length;
  const barW = Math.min(BAR_MAX, band * 0.6);
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH;
  const busiest = days.reduce((best, d, i) => (d.queries > days[best].queries ? i : best), 0);
  const labelled = new Set([busiest, days.length - 1]);

  return (
    <div className={styles.chartWrap}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.chart} role="img" aria-label="Questions asked per day, last 7 days">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className={styles.grid} />
            <text x={PAD.left - 8} y={y(t)} className={styles.tick} textAnchor="end" dominantBaseline="middle">
              {t.toLocaleString()}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          const cx = PAD.left + band * i + band / 2;
          const h = (d.queries / top) * plotH;
          const x = cx - barW / 2;
          const base = PAD.top + plotH;
          const r = Math.min(4, h, barW / 2);
          // Rounded data end, square at the baseline
          const path =
            h > 0
              ? `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + barW - r} Q${x + barW},${base - h} ${x + barW},${base - h + r} V${base} Z`
              : '';
          return (
            <g key={d.date}>
              {path && <path d={path} className={`${styles.bar} ${active === i ? styles.barActive : ''}`} />}
              {labelled.has(i) && d.queries > 0 && (
                <text x={cx} y={base - h - 6} className={styles.value} textAnchor="middle">
                  {d.queries.toLocaleString()}
                </text>
              )}
              <text x={cx} y={H - 8} className={styles.tick} textAnchor="middle">
                {i === days.length - 1 ? 'Today' : weekday(d.date)}
              </text>
              {/* Hit target: the whole band, taller than the mark */}
              <rect
                x={PAD.left + band * i}
                y={PAD.top}
                width={band}
                height={plotH}
                className={styles.hit}
                tabIndex={0}
                aria-label={`${longDate(d.date)}: ${d.queries} questions`}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              />
            </g>
          );
        })}
      </svg>
      {active !== null && (
        <div
          className={styles.tooltip}
          style={{ left: `${((PAD.left + band * active + band / 2) / W) * 100}%` }}
          role="status"
        >
          <strong>{days[active].queries.toLocaleString()}</strong> {days[active].queries === 1 ? 'question' : 'questions'}
          <span>{longDate(days[active].date)}</span>
        </div>
      )}
    </div>
  );
}
