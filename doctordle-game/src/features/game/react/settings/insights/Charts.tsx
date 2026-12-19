import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { accuracy, attempts, duration, percent, time, type Entry, type calendar } from './model'
type Range = ReturnType<typeof calendar>
type Inspect = { inspect: (title: string, items: Entry[]) => void }
const dayLabel = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
export function Toggle({
  labels,
  index,
  change,
}: {
  labels: string[]
  index: number
  change: (n: number) => void
}) {
  return (
    <div className="seg">
      {labels.map((label, i) => (
        <button type="button" aria-pressed={i === index} key={label} onClick={() => change(i)}>
          {label}
        </button>
      ))}
    </div>
  )
}
const measures = [
  { label: 'Accuracy', get: accuracy, fmt: percent, unit: 'pp' },
  {
    label: 'Attempts',
    get: attempts,
    fmt: (n: number | null) => n?.toFixed(1) ?? '—',
    unit: 'attempts',
  },
  { label: 'Time', get: duration, fmt: time, unit: 'sec' },
]
export function Trend({ range, inspect, initial = 0 }: Inspect & { range: Range; initial?: number }) {
  const [metric, setMetric] = useState(initial)
  const [selection, select] = useState<number | null>(null)
  const { periods, items } = range
  const m = measures[metric]
  const points = periods.map((w) => m.get(w.items))
  const max = metric === 0 ? 100 : Math.max(1, ...points.map((n) => n ?? 0)) * 1.12
  const split = periods.length / 2
  const before = m.get(periods.slice(0, split).flatMap((w) => w.items)),
    after = m.get(periods.slice(split).flatMap((w) => w.items))
  const delta = before == null || after == null ? null : Math.round((after - before) * 10) / 10
  const active = selection ?? periods.length - 1
  const week = periods[active]
  const x = (i: number) => 5 + (90 * i) / (periods.length - 1)
  const y = (n: number) => 88 - (n / max) * 78
  return (
    <section className="panel">
      <h2>Performance trend</h2>
      <Toggle labels={measures.map((x) => x.label)} index={metric} change={setMetric} />
      <div className="horizontal">
        <b className="large">{m.fmt(m.get(items))}</b>
        {delta != null && (
          <small>
            {delta > 0 ? '+' : ''}
            {delta} {m.unit} · second half vs first
          </small>
        )}
      </div>
      <div className="plot">
        <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
          {[10, 36, 62, 88].map((v) => (
            <path
              key={v}
              d={'M0 ' + v + 'H100'}
              stroke="#ffffff22"
              strokeDasharray="1 1"
              strokeWidth=".35"
            />
          ))}
          {points.map((v, i) => {
            const prev = points[i - 1]
            return v == null || prev == null ? null : (
              <g key={i}>
                <polygon
                  fill="#00b4a620"
                  points={[
                    [x(i - 1), 88],
                    [x(i - 1), y(prev)],
                    [x(i), y(v)],
                    [x(i), 88],
                  ].join(' ')}
                />
                <line
                  x1={x(i - 1)}
                  x2={x(i)}
                  y1={y(prev)}
                  y2={y(v)}
                  stroke="#2adcc6"
                  strokeWidth={3}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
            )
          })}
        </svg>
        {points.map((v, i) => (
          <button
            key={i}
            style={{ width: 90 / (points.length - 1) + '%', left: x(i) + '%' }}
            aria-label={'Week ending ' + dayLabel(periods[i].end) + ' · ' + m.fmt(v)}
            aria-pressed={i === active}
            onClick={() => select(i)}
          >
            <i
              style={{
                top: (v === null ? 88 : y(v)) + '%',
                background: v === null ? 'transparent' : undefined,
              }}
            />
          </button>
        ))}
      </div>
      <div className="spread">
        <small>{dayLabel(periods[0].end)}</small>
        <small>{dayLabel(periods[periods.length - 1].end)}</small>
      </div>
      <button
        className="line"
        disabled={!week.items.length}
        onClick={() => inspect(dayLabel(week.end), week.items)}
      >
        Week ending {dayLabel(week.end)}
        <strong>
          {m.fmt(points[active])} · {week.items.length} cases
        </strong>
        <ChevronRight />
      </button>
      <p>
        {
          [
            'Solved cases as a share of all completed cases.',
            'Average attempts on solved cases with a recorded attempt count.',
            'Average duration of timed cases.',
          ][metric]
        }{' '}
        Gaps mean no data.
      </p>
    </section>
  )
}
export function Activity({ range, inspect }: Inspect & { range: Range }) {
  const { days, items } = range
  const [index, set] = useState(days.length - 1)
  const chosen = days[index]
  return (
    <section className="panel">
      <h2>Practice activity</h2>
      <p>
        {days.filter((d) => d.items.length).length} active days · {items.length} cases
      </p>
      <div className="heat">
        {days.map(({ date, items }, i) => (
          <button
            key={i}
            aria-label={dayLabel(date) + ' · ' + items.length + ' cases'}
            aria-pressed={i === index}
            style={{
              background: ['#ffffff10', '#176764', '#00a599', '#42e7cb'][Math.min(3, items.length)],
            }}
            onClick={() => set(i)}
          />
        ))}
      </div>
      <div className="spread">
        <small>{dayLabel(days[0].date)}</small>
        <small>Brighter = more cases</small>
        <small>Today</small>
      </div>
      <button
        className="line"
        disabled={!chosen.items.length}
        onClick={() => inspect(dayLabel(chosen.date), chosen.items)}
      >
        {dayLabel(chosen.date)}
        <strong>
          {chosen.items.length} cases · {percent(accuracy(chosen.items))}
        </strong>
        <ChevronRight />
      </button>
    </section>
  )
}
