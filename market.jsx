import React, { useState, useEffect } from "react";
import {
  CalendarDays,
  CandlestickChart,
  ChartLine,
  ChartColumn,
} from "lucide-react";
import Logo from "./logo";
import { getSeries } from "./services";
import { windows, movingAverage } from "./series";
import { date, last } from "./ledger";
import { ask } from "./sheet";

const tint = (v) => (v >= 0 ? "#21d4af" : "#ff527f");
const compact = (n) =>
  n == null
    ? "—"
    : n.toLocaleString("en", { notation: "compact", maximumFractionDigits: 2 });
const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const long = (day) =>
  new Date(day).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
/** Axis labels with just enough decimals to tell the lines apart. */
const scale = (v, step) =>
  Math.abs(v) >= 1e6
    ? compact(v)
    : v.toLocaleString("en", {
        maximumFractionDigits: Math.min(
          8,
          Math.max(0, Math.ceil(1 - Math.log10(step))),
        ),
      });
const percent = (n) => (n > 0 ? "+" : "") + n.toFixed(2) + "%";
export default function Market({ symbol, quote, fmt, hidden }) {
  // A preset name, or { from, to } for chosen dates.
  const [range, R] = useState("1M"),
    [loaded, L] = useState(null),
    [retry, T] = useState(0);
  const [candles, C] = useState(false),
    [volume, V] = useState(true),
    [averages, A] = useState(false),
    [cursor, P] = useState(null);
  useEffect(() => {
    let live = true;
    P(null);
    L(null);
    getSeries(symbol, quote.cur, range)
      .then((r) => {
        if (live) L({ ...r, range });
      })
      .catch((e) => {
        if (live) L({ range, failed: true, none: e.message === "No prices" });
      });
    return () => {
      live = false;
    };
  }, [symbol, quote.cur, range, retry]);
  const data = loaded?.range === range ? loaded : null;
  const custom = !!range.from,
    name = custom ? long(range.from) + " to " + long(range.to) : range;
  const inside = custom
    ? quote.points.filter((a) => a.day >= range.from && a.day <= range.to)
    : [];
  const fallback = (inside.length ? inside : quote.points.slice(-22)).map(
    (a) => ({ p: a.p, time: Date.parse(a.day) }),
  );
  const points = data?.points || fallback;
  const n = points.length,
    end = last(points),
    start = range === "1D" && data?.previous > 0 ? data.previous : points[0].p;
  const idx = cursor == null ? n - 1 : Math.min(n - 1, cursor),
    bar = points[idx],
    move = bar.p - start;
  const price = (v) => fmt(v, quote.cur);
  const canCandle = points.every((b) => b.high && b.low && b.open);
  const showCandles = candles && canCandle;
  const high = Math.max(...points.map((b) => b.high || b.p)),
    low = Math.min(...points.map((b) => b.low || b.p));
  const span = high - low || high * 0.01;
  const maxVol = Math.max(...points.map((p) => p.volume || 0));
  // The right edge is kept for the price labels.
  const plot = hidden ? 332 : 286,
    width = (plot - 8) / n,
    x = (i) => 6 + width * (i + 0.5),
    y = (v) => 14 + 171 * ((high - v) / span + (high === low ? 0.5 : 0));
  const coords = (prices) =>
    prices
      .map((p, i) => (p == null ? "" : x(i) + "," + y(p)))
      .join(" ")
      .trim();
  const line = coords(points.map((b) => b.p)),
    color = tint(end.p - start);
  const studies = [5, 10, 20].map((days, i) => ({
    days,
    color: ["#ff9b4c", "#ffd04c", "#b78aff"][i],
    values: movingAverage(points, days),
  }));
  const intraday = !!data?.intraday,
    years = end.time - points[0].time > 400 * 86400000;
  const dateOf = (b) =>
    new Date(b.time).toLocaleString("en-US", {
      timeZone: intraday ? data.zone : "UTC",
      month: "short",
      day: "numeric",
      ...(intraday
        ? { hour: "2-digit", minute: "2-digit" }
        : { year: "numeric" }),
    });
  const inspect = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    P(
      Math.max(
        0,
        Math.min(
          n - 1,
          Math.floor(
            (((e.clientX - rect.left) * 336) / rect.width - 6) / width,
          ),
        ),
      ),
    );
  };
  return (
    <div className="market">
      <div className="entry">
        <Logo symbol={symbol} name={quote.name} />
        <div className="grow">
          <h2>{symbol}</h2>
          <small>
            {quote.name} · {quote.exchange || quote.cur}
          </small>
        </div>
      </div>
      <div className="row">
        <div className="grow">
          <h1>{price(quote.p)}</h1>
          <b style={{ color: tint(quote.change) }}>
            {percent(quote.change)} last session
          </b>
        </div>
        <small className="right">
          Last quote
          <br />
          {new Date(quote.time).toLocaleString()}
        </small>
      </div>
      <section className="stock-chart">
        <div className="row">
          <strong style={{ color: tint(move) }}>
            {move > 0 ? "+" : ""}
            {price(move)} ({percent((move / start) * 100)})
          </strong>
          <small>
            {data?.points ? (custom ? "Chosen dates" : range) : "Saved daily"}
          </small>
        </div>
        <div className="chart-tools">
          <button
            aria-label="Line chart"
            aria-pressed={!showCandles}
            onClick={() => C(false)}
          >
            <ChartLine />
          </button>
          <button
            aria-label="Candlestick chart"
            disabled={!canCandle}
            aria-pressed={showCandles}
            onClick={() => C(true)}
          >
            <CandlestickChart />
          </button>
          <button aria-pressed={averages} onClick={() => A(!averages)}>
            MA
          </button>
          <button
            disabled={!maxVol}
            aria-pressed={volume && !!maxVol}
            onClick={() => V(!volume)}
          >
            <ChartColumn /> Vol
          </button>
        </div>
        {averages && (
          <div className="studies">
            {studies.map((m) => (
              <small key={m.days} style={{ color: m.color }}>
                MA{m.days} {m.values[idx] ? price(m.values[idx]) : "—"}
              </small>
            ))}
          </div>
        )}
        <svg
          className="plot"
          role="img"
          aria-label={symbol + " price history"}
          viewBox={"0 0 336 " + (volume && maxVol ? 241 : 198)}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            inspect(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons) inspect(e);
          }}
          onPointerUp={() => P(null)}
          onPointerCancel={() => P(null)}
        >
          <defs>
            <linearGradient id="marketFill" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor={color} stopOpacity=".28" />
              <stop offset="100%" stopColor={color} stopOpacity=".015" />
            </linearGradient>
          </defs>
          {[14, 71, 128, 185].map((h) => (
            <g key={h}>
              <path
                d={"M4 " + h + " H" + plot}
                stroke="#ffffff24"
                strokeDasharray="3 4"
              />
              {!hidden && (
                <text x="334" y={h + 3.5} textAnchor="end">
                  {scale(
                    high - ((h - 14) / 171 - (high === low ? 0.5 : 0)) * span,
                    span / 3,
                  )}
                </text>
              )}
            </g>
          ))}
          {showCandles ? (
            points.map((b, i) => (
              <g key={i} stroke={tint(b.p - b.open)}>
                <path
                  d={"M" + x(i) + " " + y(b.high) + " V" + y(b.low)}
                  strokeWidth=".9"
                />
                <path
                  d={
                    "M" +
                    x(i) +
                    " " +
                    y(b.open) +
                    " V" +
                    (y(b.p) + (b.p === b.open ? 0.6 : 0))
                  }
                  strokeWidth={Math.max(0.9, width * 0.67)}
                />
              </g>
            ))
          ) : (
            <>
              <polygon
                points={x(0) + ",194 " + line + " " + x(n - 1) + ",194"}
                fill="url(#marketFill)"
              />
              <polyline
                fill="none"
                points={line}
                stroke={color}
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </>
          )}
          {averages &&
            studies.map((m) => (
              <polyline
                fill="none"
                key={m.days}
                stroke={m.color}
                strokeWidth="1.25"
                points={coords(m.values)}
              />
            ))}
          {volume &&
            maxVol > 0 &&
            points.map((b, i) => (
              <path
                key={i}
                d={"M" + x(i) + " 240 v-" + (38 * b.volume) / maxVol}
                stroke={tint(b.p - (b.open || b.p))}
                strokeOpacity=".58"
                strokeWidth={width * 0.72}
              />
            ))}
          <path
            d={"M" + x(idx) + " 3 V196 M2 " + y(bar.p) + " H" + plot}
            stroke="#ffffff66"
            strokeDasharray="3 4"
          />
          <circle cx={x(idx)} cy={y(bar.p)} fill={color} stroke="white" r="3" />
        </svg>
        <div className="row axis">
          {[points[0], points[Math.floor(n / 2)], end].map((b, i) => (
            <small key={i}>
              {new Date(b.time).toLocaleString("en-US", {
                timeZone: intraday ? data.zone : "UTC",
                ...(intraday && (range === "1D" || range.from === range.to)
                  ? { hour: "numeric", minute: "2-digit" }
                  : years
                    ? { month: "short", year: "numeric" }
                    : { month: "short", day: "numeric" }),
              })}
            </small>
          ))}
        </div>
        <div className="row">
          <small>{dateOf(bar)}</small>
          <b>{price(bar.p)}</b>
        </div>
        <div className="ranges">
          {Object.keys(windows).map((k) => (
            <button
              key={k}
              className={range === k ? "on" : ""}
              onClick={() => R(k)}
            >
              {k}
            </button>
          ))}
          <button
            aria-label="Choose dates"
            className={custom ? "on" : ""}
            onClick={async () => {
              const dates = await ask({
                title: "Choose dates",
                dates: {
                  from: dayOf(points[0].time),
                  to: dayOf(end.time),
                  max: date(),
                },
                action: "Show",
              });
              if (dates) R(dates);
            }}
          >
            <CalendarDays />
          </button>
        </div>
        {!data ? (
          <small>Loading {name}…</small>
        ) : data.none ? (
          <small>
            No prices from {name}. Markets may have been closed. Showing saved
            prices.
          </small>
        ) : data.failed ? (
          <button onClick={() => T(retry + 1)}>
            Showing cached prices · Retry {name}
          </button>
        ) : (
          <small>
            Drag across the chart to inspect prices
            {intraday ? " · " + data.zone : ""}
          </small>
        )}
        <div className="quote-stats">
          {[
            ["Range high", price(high)],
            ["Range low", price(low)],
            [
              cursor == null ? "Range volume" : "Bar volume",
              hidden
                ? "••"
                : compact(
                    cursor == null
                      ? points.some((b) => b.volume != null)
                        ? points.reduce((s, b) => s + (b.volume ?? 0), 0)
                        : null
                      : bar.volume,
                  ),
            ],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              {v}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
