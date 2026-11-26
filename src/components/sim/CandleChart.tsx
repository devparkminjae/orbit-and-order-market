import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useT } from "@/lib/i18n";
import { averageAt, tenCandleMovingAverage } from "@/lib/chart-indicators";
import { fmtNum } from "@/lib/money";
import { Button } from "@/components/ui/button";
export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };

const finiteOr = (value: unknown, fallback: number) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

export function CandleChart({
  candles,
  history = [],
  format,
}: {
  candles: Candle[];
  history?: Candle[];
  format: (n: number) => string;
}) {
  const t = useT();
  const [showAverage, setShowAverage] = useState(true);
  const W = 900,
    H = 340,
    PAD_R = 80,
    PAD_B = 24,
    PAD_T = 12;
  if (!candles.length)
    return (
      <div className="flex h-[340px] items-center justify-center text-muted-foreground">—</div>
    );
  const averages = tenCandleMovingAverage(candles, history);
  const ma = candles.map((c) => (showAverage ? averageAt(c.t, averages) : undefined));
  const validMa = ma.filter((value): value is number => value !== undefined);
  const hi = Math.max(...candles.map((c) => c.h), ...validMa);
  const lo = Math.min(...candles.map((c) => c.l), ...validMa);
  const span = hi - lo || hi * 0.02 || 1;
  const top = hi + span * 0.1,
    bot = lo - span * 0.1;
  const y = (p: number) => PAD_T + ((top - p) / (top - bot)) * (H - PAD_T - PAD_B);
  const cw = (W - PAD_R) / candles.length;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => bot + (top - bot) * f);
  const last = candles[candles.length - 1]?.c ?? 0;
  const maxVolume = Math.max(1, ...candles.map((c) => c.v));
  const averagePath = ma
    .map((value, i) =>
      value === undefined
        ? ""
        : `${i === 0 || ma[i - 1] === undefined ? "M" : "L"}${i * cw + cw / 2},${y(value)}`,
    )
    .join(" ");

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-primary">
        <span className="h-0.5 w-5 bg-primary" />
        {t("ma10")}
        <span className="num">
          {showAverage && validMa.length ? format(validMa[validMa.length - 1] ?? 0) : "—"}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="ml-auto"
          aria-pressed={showAverage}
          onClick={() => setShowAverage((visible) => !visible)}
        >
          {showAverage ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          {t(showAverage ? "ma10Hide" : "ma10Show")}
        </Button>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-[340px] min-h-[340px] w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label={t("chart")}
      >
        <rect x={0} y={0} width={W - PAD_R} height={H} fill="var(--background)" />
        {ticks.map((p) => (
          <g key={p}>
            <line
              x1={0}
              x2={W - PAD_R}
              y1={y(p)}
              y2={y(p)}
              stroke="var(--grid)"
              strokeDasharray="3 4"
            />
            <text
              x={W - PAD_R + 6}
              y={y(p) + 4}
              className="num fill-muted-foreground"
              fontSize={11}
            >
              {format(p)}
            </text>
          </g>
        ))}
        {candles.map((c, i) => {
          const up = c.c >= c.o;
          const color = up ? "var(--up)" : "var(--down)";
          const x = i * cw + cw / 2;
          const bodyTop = y(Math.max(c.o, c.c));
          const bodyH = Math.max(2.5, Math.abs(y(c.o) - y(c.c)));
          return (
            <g key={c.t} fill={color} stroke={color}>
              <line
                x1={x}
                x2={x}
                y1={y(c.h)}
                y2={y(c.l)}
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
              <rect x={x - cw * 0.32} width={cw * 0.64} y={bodyTop} height={bodyH} />
            </g>
          );
        })}
        {showAverage && (
          <path
            d={averagePath}
            fill="none"
            className="stroke-primary"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        )}
        <line
          x1={0}
          x2={W - PAD_R}
          y1={y(last)}
          y2={y(last)}
          className="stroke-primary"
          strokeDasharray="3 4"
          strokeWidth={1}
        />
        <rect
          x={W - PAD_R}
          y={y(last) - 9}
          width={PAD_R}
          height={18}
          className="fill-primary"
          rx={2}
        />
        <text
          x={W - PAD_R + 6}
          y={y(last) + 4}
          className="num fill-primary-foreground"
          fontSize={11}
          fontWeight={600}
        >
          {format(last)}
        </text>
      </svg>
      <div className="mt-2 flex items-center gap-2 border-t pt-2 text-xs text-muted-foreground">
        {t("chartVolume")}{" "}
        <span className="num">{fmtNum(candles[candles.length - 1]?.v ?? 0)}</span>
      </div>
      <svg
        viewBox={`0 0 ${W} 100`}
        className="block h-[100px] min-h-[100px] w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label={t("chartVolume")}
      >
        {candles.map((c, i) => {
          const height = (c.v / maxVolume) * 75;
          return (
            <rect
              key={c.t}
              x={i * cw + cw * 0.18}
              y={85 - height}
              width={cw * 0.64}
              height={height}
              fill={c.c >= c.o ? "var(--up)" : "var(--down)"}
            >
              <title>{fmtNum(c.v)}</title>
            </rect>
          );
        })}
        <line x1={0} x2={W - PAD_R} y1={85} y2={85} stroke="var(--grid)" />
        <text x={W - PAD_R + 6} y={15} fontSize={11} className="num fill-muted-foreground">
          {fmtNum(maxVolume)}
        </text>
        <text x={W - PAD_R + 6} y={85} fontSize={11} className="num fill-muted-foreground">
          0
        </text>
      </svg>
    </div>
  );
}

// Fill empty buckets so there are always exactly `count` candles.
export function buildCandles(
  rows: { bucket: number; o: number; h: number; l: number; c: number; v: number }[],
  bucket: number,
  count: number,
  fallback: number,
): Candle[] {
  const now = Math.floor(Date.now() / 1000 / bucket) * bucket;
  const map = new Map(rows.map((r) => [Number(r.bucket), r]));
  const out: Candle[] = [];
  let prev = finiteOr(rows[0]?.o, finiteOr(fallback, 1));
  for (let i = count - 1; i >= 0; i--) {
    const t = now - i * bucket;
    const r = map.get(t);
    if (r) {
      const o = finiteOr(r.o, prev);
      const c = finiteOr(r.c, o);
      const high = Math.max(o, c, finiteOr(r.h, Math.max(o, c)));
      const low = Math.min(o, c, finiteOr(r.l, Math.min(o, c)));
      const candle = { t, o, h: high, l: low, c, v: Math.max(0, finiteOr(r.v, 0)) };
      out.push(candle);
      prev = candle.c;
    } else out.push({ t, o: prev, h: prev, l: prev, c: prev, v: 0 });
  }
  return out;
}
