import React, { useState } from "react";
import { forecast, forecastDefaults } from "./engine.mjs";
const usd = (x) =>
  x == null
    ? "—"
    : (x === 0 ? 0 : x).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
export default function Forecast({ h, r, f, set, date, save, id }) {
  const [run, R] = useState(null);
  const edit = (patch) => {
    set({ ...f, ...patch });
    R(null);
  };
  const current = run?.source === r && run?.inputs === f ? run : null;
  const plan = current?.plan,
    gaps = plan?.days.filter((d) => d.gap > 1e-6);
  const number = (label, key, max, step = "any") => (
    <label>
      {label}
      <input
        type="number"
        min="0"
        max={max}
        step={step}
        value={f[key]}
        onChange={(e) =>
          edit({ [key]: e.target.value === "" ? "" : +e.target.value })
        }
      />
    </label>
  );
  const update = (i, patch) =>
    edit({
      events: f.events.map((v, j) => (i === j ? { ...v, ...patch } : v)),
    });
  function solve() {
    try {
      R({ source: r, inputs: f, plan: forecast(h, r, f) });
    } catch (e) {
      R({ source: r, inputs: f, error: e.message });
    }
  }
  return (
    <section className="research planner">
      <fieldset>
        <label>
          <input
            type="checkbox"
            checked={f.enabled}
            onChange={(e) => edit({ enabled: e.target.checked })}
          />
          Enable forecast
        </label>
        <span>
          Session only · {date} · Snapshot exports and saved scenarios exclude
          forecasts
        </span>
        <button
          onClick={() => {
            set(forecastDefaults);
            R(null);
          }}
        >
          Clear forecast
        </button>
      </fieldset>
      {f.enabled && (
        <>
          <p>
            Maximize invested dollar-days at fixed target weights with a small
            turnover penalty. Start with a settled allocation plus additional
            cash. Buys debit immediately. All sales share one lag. Weekends and
            closures block dealing and settlement. External flows still post on
            their dates.
          </p>
          <fieldset>
            {number("Calendar days", "days", 366, 1)}
            {number("Additional cash USD", "cash")}
            {number("Daily reserve USD", "reserve")}
            {number("Sale lag (business days)", "lag", 30, 1)}
            {number("Subscription haircut %", "haircut", 100)}
            {number("Redemption buffer %", "buffer", 100)}
            <label>
              Closures (YYYY-MM-DD, comma separated)
              <input
                value={f.holidays}
                onChange={(e) => edit({ holidays: e.target.value })}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={f.missed}
                onChange={(e) => edit({ missed: e.target.checked })}
              />
              Past dealing cutoff today
            </label>
          </fieldset>
          <p>
            Events repeat through the horizon. Monthly dates clamp to month-end.
            The largest applicable reserve sets the closing cash floor.
          </p>
          {f.events.map((v, i) => (
            <fieldset key={i}>
              <label>
                Start date
                <input
                  type="date"
                  value={v.date}
                  onChange={(e) => update(i, { date: e.target.value })}
                />
              </label>
              <label>
                Event
                <select
                  value={v.type}
                  onChange={(e) => update(i, { type: e.target.value })}
                >
                  {["Subscription", "Redemption", "Reserve"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Event USD
                <input
                  type="number"
                  min="0"
                  value={v.amount}
                  onChange={(e) => update(i, { amount: +e.target.value })}
                />
              </label>
              <label>
                Repeat
                <select
                  value={v.repeat}
                  onChange={(e) => update(i, { repeat: e.target.value })}
                >
                  {["Once", "Daily", "Weekly", "Monthly"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <button
                onClick={() =>
                  edit({ events: f.events.filter((_, j) => j !== i) })
                }
              >
                Remove event
              </button>
            </fieldset>
          ))}
          <fieldset>
            <button
              disabled={f.events.length >= 200}
              onClick={() =>
                edit({
                  events: [
                    ...f.events,
                    { date, type: "Redemption", amount: 100, repeat: "Once" },
                  ],
                })
              }
            >
              Add event
            </button>
            <button onClick={solve}>Run forecast</button>
            {plan && (
              <button
                onClick={() =>
                  save(
                    "forecast.json",
                    JSON.stringify(
                      {
                        schema: "cashaxis/forecast/1",
                        snapshot: id,
                        config: r.config,
                        basket: r.rows.map(({ fund, weight }) => ({
                          fund,
                          weight,
                        })),
                        inputs: f,
                        ...plan,
                      },
                      null,
                      2,
                    ),
                    "application/json",
                  )
                }
              >
                Forecast JSON
              </button>
            )}
          </fieldset>
          {current?.error && (
            <p role="alert" className="red">
              {current.error}
            </p>
          )}
          {plan && (
            <>
              <p
                role="status"
                className={plan.status === "Optimal" ? "green" : "red"}
              >
                Forecast {plan.status} ·{" "}
                {gaps.length
                  ? "First no-trade gap " +
                    gaps[0].date +
                    " · Peak USD " +
                    usd(Math.max(...gaps.map((d) => d.gap)))
                  : "No gaps without trades"}
                {plan.status === "Infeasible" && " · No plan issued"}
              </p>
              <div className="ladder">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Date",
                        "Sale settles",
                        "In",
                        "Out",
                        "Floor",
                        "No trade",
                        "Gap",
                        "Buy",
                        "Sell",
                        "Received",
                        "Pending",
                        "Cash",
                        "Invested",
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {plan.days.map((d) => (
                      <tr key={d.date}>
                        <td>{d.date}</td>
                        <td>
                          {d.settles ?? (d.trade ? "Beyond end" : "Closed")}
                        </td>
                        {[
                          "inflow",
                          "outflow",
                          "floor",
                          "noTrade",
                          "gap",
                          "buy",
                          "sell",
                          "receipt",
                          "pending",
                          "cash",
                          "invested",
                        ].map((k) => (
                          <td
                            key={k}
                            className={k === "gap" && d.gap > 1e-6 ? "red" : ""}
                          >
                            {usd(d[k])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
