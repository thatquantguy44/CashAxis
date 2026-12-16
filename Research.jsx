import React, { useState, useEffect, useRef } from "react";
import {
  axes,
  measure,
  opening,
  sweep,
  classify,
  lexicographic,
  limits,
  sensitivity,
  explain,
} from "./research.mjs";
const fmt = (x, n = 4) => (x == null ? "—" : x.toFixed(n));
function Grid({ headers, children }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((v) => (
              <th key={v}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
function Plot({ points, axis, pick, chosen }) {
  const a = points.filter((p) => p.result);
  if (!a.length) return null;
  const xs = a.map((p) => p.x),
    ys = a.map((p) => p.yield);
  const lo = Math.min(...xs),
    hi = Math.max(...xs),
    bot = Math.min(...ys),
    top = Math.max(...ys);
  return (
    <svg viewBox="0 0 640 205" aria-label="Achieved yield trade-offs">
      {[0, 0.5, 1].map((i) => (
        <g key={i}>
          <path stroke="#343d44" d={"M65 " + (165 - 140 * i) + "H605"} />
          <text x="8" y={169 - 140 * i}>
            {fmt(bot + i * (top - bot), 3)}%
          </text>
          <text textAnchor="middle" x={65 + 540 * i} y="183">
            {fmt(lo + i * (hi - lo), 2)}
          </text>
        </g>
      ))}
      <text x="8" y="12">
        7-day yield
      </text>
      <text x="335" y="201" textAnchor="middle">
        {axes[axis]}
      </text>
      {a.map((p) => (
        <circle
          key={p.limit}
          cx={65 + (540 * (p.x - lo)) / (hi - lo || 1)}
          cy={165 - (140 * (p.yield - bot)) / (top - bot || 1)}
          r={chosen === p ? 7 : 5}
          fill={chosen === p ? "#ffbc52" : p.efficient ? "#4ad6a1" : "#85919a"}
          onClick={() => pick(p)}
        >
          <title>
            {fmt(p.x)} · {fmt(p.yield)}%
          </title>
        </circle>
      ))}
    </svg>
  );
}
function Compare({ r, trial }) {
  const map = new Map(r.rows.map((x) => [x.fund, x.weight]));
  return (
    <>
      <h3>
        Scenario allocation · {trial.config.mode} · Yield{" "}
        {fmt(measure(trial, "yield"))}% · HHI {fmt(trial.hhi)} · Cost USD{" "}
        {fmt(trial.rebalance?.costUsd, 2)}
      </h3>
      <Grid
        headers={["Fund", "Baseline %", "Scenario %", "Δ pp", "Target USD"]}
      >
        {trial.rows.map((x) => (
          <tr key={x.fund}>
            <td>{x.fund}</td>
            <td>{fmt(map.get(x.fund) * 100)}</td>
            <td>{fmt(x.weight * 100)}</td>
            <td>{fmt(100 * (x.weight - map.get(x.fund)))}</td>
            <td>{fmt(x.dollars, 2)}</td>
          </tr>
        ))}
      </Grid>
    </>
  );
}
export default function Research({ r, h, data, tab, save, csv, source }) {
  const c = r.config,
    front = tab === 5,
    rules = limits(r);
  const [opts, set] = useState({
    axis: "daily",
    from: c.daily,
    to: Math.min(100, c.daily + 25),
    steps: 11,
    net: c.mode === "QP",
    bps: 5,
    id: "daily",
    bump: 1,
  });
  const { axis, from, to, steps, net, bps, id, bump } = opts;
  const [run, show] = useState(null),
    [chosen, pick] = useState(null),
    [busy, wait] = useState(false),
    cancel = useRef(false);
  useEffect(() => {
    cancel.current = false;
    return () => {
      cancel.current = true;
    };
  }, []);
  const active = run?.base === r ? run : null,
    points = active?.points,
    trial = active && (chosen?.result || active.trial);
  function edit(changes) {
    set({ ...opts, ...changes });
    show(null);
    pick(null);
  }
  function num(key, name) {
    return (
      <label>
        {name}
        <input
          type="number"
          step="any"
          value={opts[key]}
          onChange={(e) =>
            edit({ [key]: e.target.value === "" ? "" : +e.target.value })
          }
        />
      </label>
    );
  }
  async function go(kind) {
    pick(null);
    show(null);
    wait(true);
    cancel.current = false;
    try {
      if (kind === "grid") {
        const a = [];
        for (const p of sweep(h, data, c, opts)) {
          a.push(p);
          await new Promise((ok) => setTimeout(ok, 0));
          if (cancel.current) break;
        }
        classify(a, axis);
        pick(a.find((p) => p.result));
        show({
          base: r,
          kind,
          points: a,
          partial:
            a.length < steps || a.some((p) => p.error?.startsWith("Skipped")),
        });
      } else if (kind === "lex")
        show({ base: r, kind, trial: lexicographic(h, data, c, axis, bps) });
      else {
        const { result, ...check } = sensitivity(h, data, r, id, bump);
        show({ base: r, kind, trial: result, check, error: check.error });
      }
    } catch (e) {
      show({ base: r, error: e.message });
    } finally {
      wait(false);
    }
  }
  const bridge = explain(r);
  return (
    <section className="research">
      {front ? (
        <>
          <h3>Yield frontier · {c.mode}</h3>
          <p>
            Each solve tightens one limit. Gross yield keeps hard constraints
            and sales, excludes soft rules and sets trade cost weight to zero.
            Penalized yield retains configured penalties in yield-point units.
            Review scaling before comparing.
          </p>
          <fieldset disabled={busy}>
            <label>
              Trade-off
              <select
                value={axis}
                onChange={(e) => {
                  const axis = e.target.value,
                    bound =
                      axis === "turnover"
                        ? (c.rebalance?.maxTurnoverPct ?? 100)
                        : c[axis],
                    up = ["daily", "weekly"].includes(axis);
                  edit({
                    axis,
                    from: up ? bound : 0,
                    to: up ? Math.min(100, bound + 25) : bound,
                  });
                }}
              >
                {Object.entries(axes).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {num("from", "From")}
            {num("to", "To")}
            {num("steps", "Points")}
            <label>
              Objective
              <select
                value={net ? "net" : "gross"}
                onChange={(e) => edit({ net: e.target.value === "net" })}
              >
                <option value="gross">Gross yield</option>
                <option value="net">Penalized yield</option>
              </select>
            </label>
            <button onClick={() => go("grid")}>Run frontier</button>
          </fieldset>
          {["daily", "weekly", "wam"].includes(axis) && !net && (
            <fieldset disabled={busy}>
              {num("bps", "Yield budget · bp")}
              <button onClick={() => go("lex")}>
                Optimize in two passes
              </button>{" "}
              Maximize gross yield first, then improve {axes[axis]}.
            </fieldset>
          )}
          <p>
            Baseline yield {fmt(measure(r, "yield"))}% · {axes[axis]}{" "}
            {fmt(measure(r, axis))} &nbsp; / &nbsp; Opening yield{" "}
            {fmt(opening(r, "yield"))} · {axes[axis]} {fmt(opening(r, axis))}
          </p>
          {busy && (
            <button onClick={() => (cancel.current = true)}>
              Stop after current solve
            </button>
          )}
          {points && (
            <>
              {active.partial && <p className="red">Incomplete sweep</p>}
              <Plot {...{ points, axis, pick, chosen }} />
              <p>
                Green points are nondominated within this sample. Select a point
                to inspect weights. Marginal cost is yield bp per unit of
                improvement between adjacent efficient points.
              </p>
              <Grid
                headers={[
                  "Limit",
                  "Achieved",
                  "Yield %",
                  "Marginal bp",
                  "Status",
                ]}
              >
                {points.map((p) => (
                  <tr key={p.limit}>
                    <td>
                      {p.result ? (
                        <button
                          className={chosen === p ? "gold" : ""}
                          onClick={() => pick(p)}
                        >
                          {fmt(p.limit, 2)}
                        </button>
                      ) : (
                        fmt(p.limit, 2)
                      )}
                    </td>
                    <td>{fmt(p.x)}</td>
                    <td>{fmt(p.yield)}</td>
                    <td>{fmt(p.marginal)}</td>
                    <td>
                      {p.error || (p.efficient ? "Efficient" : "Dominated")}
                    </td>
                  </tr>
                ))}
              </Grid>
              <button
                onClick={() =>
                  save(
                    "frontier.csv",
                    csv(
                      points.map(({ result, ...p }) => ({
                        date: c.date,
                        axis,
                        net,
                        limit: p.limit,
                        achieved: p.x,
                        yieldPct: p.yield,
                        marginal: p.marginal,
                        efficient: p.efficient,
                        error: p.error,
                      })),
                    ),
                    "text/csv",
                  )
                }
              >
                Frontier CSV ↓
              </button>
            </>
          )}
          {active?.kind === "lex" && (
            <p>
              Best yield {fmt(trial.primaryYield)}% · Concession{" "}
              {fmt(trial.concessionBps)} bp · {axes[axis]}{" "}
              {fmt(measure(trial, axis))}
            </p>
          )}
        </>
      ) : (
        <>
          <h3>Net objective · {fmt(r.objective, 6)}</h3>
          <Grid headers={["Weighted driver", "Score points"]}>
            {bridge.map((b, i) => (
              <tr key={i}>
                <td>{b.name}</td>
                <td>{fmt(b.value, 7)}</td>
              </tr>
            ))}
          </Grid>
          <h3>Policy sensitivity · {c.mode}</h3>
          <p>
            {r.prices
              ? "LP shadow prices estimate net score change per +1 limit unit. At a kink, one-sided changes can differ."
              : "No LP shadow prices for this mode. Use a finite re-solve."}{" "}
            Slack within 0.000001 is binding. A dash indicates unavailable.
          </p>
          <Grid
            headers={["Rule", "Limit", "Actual", "Slack", "State", "Shadow"]}
          >
            {rules.map((v) => (
              <tr key={v.id}>
                <td>
                  {v.key}
                  {v.soft ? " (soft)" : ""}
                </td>
                <td>
                  {v.op} {v.limit}
                </td>
                <td>{fmt(v.actual)}</td>
                <td>{fmt(v.slack)}</td>
                <td>
                  {Math.abs(v.slack) <= 1e-6
                    ? "Binding"
                    : v.slack < 0
                      ? "Exceeded"
                      : "Open"}
                </td>
                <td>{fmt(v.shadow, 7)}</td>
              </tr>
            ))}
          </Grid>
          <fieldset>
            <label>
              Rule
              <select value={id} onChange={(e) => edit({ id: e.target.value })}>
                {rules.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.key}
                  </option>
                ))}
              </select>
            </label>
            {num("bump", "Signed change")}
            <button onClick={() => go("check")}>Re-solve</button>
          </fieldset>
          {active?.check && (
            <p>
              New limit {fmt(active.check.newLimit)} · Predicted Δ{" "}
              {fmt(active.check.predicted, 7)} · Actual Δ{" "}
              {fmt(active.check.delta, 7)} · Slope {fmt(active.check.slope, 7)}{" "}
              · Yield Δ {fmt(active.check.yieldBps)} bp
            </p>
          )}
        </>
      )}
      {active?.error && <p className="red">{active.error}</p>}
      {active && (
        <button
          onClick={() =>
            save(
              "research.json",
              JSON.stringify(
                {
                  schema: "cashaxis/research/1",
                  source,
                  observations: data.observations,
                  opts,
                  bridge,
                  rules,
                  ...active,
                  selectedLimit: chosen?.limit,
                },
                null,
                2,
              ),
              "application/json",
            )
          }
        >
          Research JSON ↓
        </button>
      )}
      {trial && <Compare {...{ trial, r }} />}
    </section>
  );
}
