import React, { useId } from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
export default function Chart({ data, fmt, mini = false, color = "#6757ef" }) {
  const id = "a" + useId().replace(/\W/g, "");
  return (
    <div
      style={{
        height: mini ? 35 : 218,
        width: mini ? 76 : "100%",
        minWidth: 0,
      }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ left: 4, right: 4, top: 8, bottom: 0 }}
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity=".31" />
              <stop offset="100%" stopColor={color} stopOpacity=".01" />
            </linearGradient>
          </defs>
          {!mini && (
            <CartesianGrid
              vertical={false}
              strokeDasharray="3 5"
              stroke="#9293ae35"
            />
          )}
          <XAxis dataKey="day" hide />
          <YAxis
            domain={["auto", "auto"]}
            hide={mini || fmt(1) === "••••"}
            width={58}
            tickFormatter={(v) =>
              v.toLocaleString("en", {
                notation: "compact",
                maximumSignificantDigits: 5,
              })
            }
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
          />
          {!mini && (
            <Tooltip
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="tip">
                    {label}
                    <br />
                    {fmt(payload[0].value)}
                  </div>
                ) : null
              }
            />
          )}
          <Area
            type="monotone"
            isAnimationActive={false}
            dataKey="v"
            stroke={color}
            strokeWidth={mini ? 2 : 2.8}
            dot={data.length === 1}
            fill={"url(#" + id + ")"}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
