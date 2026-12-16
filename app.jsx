import Forecast from "./Forecast.jsx";
import { forecastDefaults } from "./engine.mjs";
import Scenarios from "./Scenarios.jsx";
import Diagnostics from "./Diagnostics.jsx";
import { runId } from "./scenarios.mjs";
import Research from "./Research.jsx";
import MandatePanel from "./MandatePanel.jsx";
import TradePanel from "./TradePanel.jsx";
import React, { useState as state, useMemo } from "react";
import { createRoot } from "react-dom/client";
import Papa from "papaparse";
import {
  demo,
  prepare,
  asOf,
  initial,
  solve,
  label,
  ops,
  factor,
  feature,
} from "./engine.mjs";
const highs = require("highs");
const sample = demo(),
  fixed = (v, n = 2) => v.toFixed(n).replace(/^-0(?=\.0+$)/, "0"),
  pct = (v) => fixed(v) + "%",
  money = (v) =>
    v.toLocaleString("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    });
function save(file, s, type = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([s], { type }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const csv = (rows) => Papa.unparse(rows, { escapeFormulae: true });
function Menu({ value, options, onChange, title }) {
  return (
    <select
      aria-label={title}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((x) => (
        <option key={x} value={x}>
          {label(x)}
        </option>
      ))}
    </select>
  );
}
function Num({ name, v, set, step = "any" }) {
  return (
    <label>
      {name}
      <input
        type="number"
        step={step}
        value={v}
        onChange={(e) => set(e.target.value === "" ? "" : +e.target.value)}
      />
    </label>
  );
}
function Panel({ c, set, keys }) {
  const change = (p) => set({ ...c, ...p }),
    update = (i, p) =>
      change({
        factors: c.factors.map((f, j) => (i === j ? { ...f, ...p } : f)),
      });
  const input = (k, n) => (
    <Num name={n} v={c[k]} set={(v) => change({ [k]: v })} />
  );
  return (
    <aside>
      <h3>
        Optimization model <small>HiGHS</small>
      </h3>
      <div className="pad">
        <div className="seg">
          {["LP", "MIP", "QP"].map((x, i) => (
            <button
              className={x === c.mode ? "on" : ""}
              key={x}
              onClick={() => change({ mode: x })}
            >
              {["LP · Linear", "MIP · Integer", "QP · Quadratic"][i]}
            </button>
          ))}
        </div>
        {c.rebalance ? (
          <p>
            Target capital · {money(c.amount)}
            <br />
            Edit positions and cash flow in Trading.
          </p>
        ) : (
          input("amount", "Capital · USD")
        )}
        {c.mode === "QP" && (
          <>
            {input("penalty", "Concentration penalty λ")}
            <p>Subtract λ × sum of squared weights from the score.</p>
          </>
        )}
        {c.mode === "MIP" && (
          <div className="pair">
            {input("count", "Max holdings")}
            {input("floor", "Min if held %")}
          </div>
        )}
      </div>
      <h3>
        Score factors{" "}
        <button
          onClick={() =>
            change({
              factors: [
                ...c.factors,
                factor(
                  keys.find((k) => !c.factors.some((f) => f.key === k)) ||
                    keys[0],
                  10,
                ),
              ],
            })
          }
        >
          ＋ Add factor
        </button>
      </h3>
      {c.factors.map((f, i) => (
        <div className="fac" key={i}>
          <div className="line">
            <Menu
              title="Metric"
              value={f.key}
              options={keys}
              onChange={(key) => update(i, { key, dir: factor(key).dir })}
            />
            <Num
              name="Wt"
              v={f.weight}
              set={(weight) => update(i, { weight })}
            />
            <button
              aria-label="Remove factor"
              disabled={c.factors.length === 1}
              onClick={() =>
                change({ factors: c.factors.filter((_, j) => j !== i) })
              }
            >
              ×
            </button>
          </div>
          <div className="line">
            <button className="dir" onClick={() => update(i, { dir: -f.dir })}>
              {f.dir === 1 ? "↑ Higher" : "↓ Lower"}
            </button>
            <button
              className={f.z ? "z" : ""}
              onClick={() => update(i, { z: !f.z })}
            >
              {f.z ? "Z-score" : "Raw"}
            </button>
            <Menu
              title="Statistic"
              value={f.op}
              options={ops}
              onChange={(op) => update(i, { op })}
            />
          </div>
          <label>
            Subtract benchmark
            <select
              aria-label="Subtract benchmark"
              value={f.benchmark || ""}
              onChange={(e) => update(i, { benchmark: e.target.value })}
            >
              <option value="">None</option>
              {keys.map((k) => (
                <option key={k} value={k}>
                  {label(k)}
                </option>
              ))}
            </select>
          </label>
          {f.op !== "Snapshot" && (
            <>
              <Num
                name="Minimum observations"
                v={f.minObs ?? f.window}
                set={(minObs) =>
                  update(i, { minObs: minObs === "" ? undefined : minObs })
                }
              />
              {f.op === "EWMA" && (
                <Num
                  name="Half-life · sessions"
                  v={f.halfLife ?? 5}
                  set={(halfLife) => update(i, { halfLife })}
                />
              )}
              <Num
                name="Trailing observations"
                v={f.window}
                set={(window) => update(i, { window })}
              />
            </>
          )}
        </div>
      ))}
      <p>
        Weights normalize to 100%.{" "}
        {c.factors.some((f) => !f.z)
          ? "Raw units can dominate mixed scores."
          : "Z-scores compare funds on the selected date."}
      </p>
      <h3>Portfolio limits</h3>
      <div className="pad pair">
        {input("cap", "Fund cap %")}
        {input("wam", "Max WAM · d")}
        {input("daily", "Min daily %")}
        {input("weekly", "Min weekly %")}
      </div>
      <button
        className="reset"
        onClick={() =>
          set({
            ...c,
            ...initial,
            factors: initial.factors.filter((f) => keys.includes(f.key)),
            date: c.date,
            rules: c.rules,
            rebalance: c.rebalance,
            amount: c.rebalance ? c.amount : initial.amount,
          })
        }
      >
        Reset factors and limits
      </button>
    </aside>
  );
}
function History({ data, r }) {
  const [k, K] = state("yield"),
    [fund, F] = state("Target mix"),
    [n, N] = state(60),
    [w, W] = state(10),
    [hover, H] = state(null);
  const dates = data.dates.filter((d) => d <= r.config.date);
  const a = dates.map((d) => {
    const day = data.at.get(d);
    if (fund !== "Target mix") return day.get(fund)?.[k] ?? null;
    return r.rows
      .filter((t) => t.weight > 0)
      .reduce(
        (v, t) =>
          v === null || !day.has(t.fund)
            ? null
            : v + t.weight * day.get(t.fund)[k],
        0,
      );
  });
  const b = a.map((v, i) => {
    const s = a.slice(Math.max(0, i - w + 1), i + 1);
    return s.length === w && !s.includes(null) ? feature(s, "Mean") : null;
  });
  const x = a.slice(-n),
    y = b.slice(-n),
    ds = dates.slice(-n),
    all = [...x, ...y].filter((v) => v !== null),
    min = Math.min(...all),
    max = Math.max(...all),
    range = max - min || 1;
  const X = (i) => 14 + (690 * i) / Math.max(1, x.length - 1),
    Y = (v) => 144 - (122 * (v - min)) / range;
  const path = (s) =>
    s
      .map((v, i) =>
        v === null
          ? ""
          : (i && s[i - 1] !== null ? "L" : "M") + X(i) + "," + Y(v),
      )
      .join(" ");
  const idx = Math.min(hover ?? x.length - 1, x.length - 1);
  return (
    <section>
      <h3>
        Field history{" "}
        <span className="toolbar">
          <Menu
            title="Historical metric"
            value={k}
            options={data.keys}
            onChange={K}
          />
          <Menu
            title="Series"
            value={fund}
            options={["Target mix", ...r.rows.map((t) => t.fund)]}
            onChange={F}
          />
        </span>
      </h3>
      <div className="legend">
        <b>{ds[idx]}</b>
        <span className="gold">
          ━ Observed {x[idx] === null ? "—" : fixed(x[idx], 3)}
        </span>
        <span className="blue">
          ━{" "}
          <select
            aria-label="Average window"
            value={w}
            onChange={(e) => W(+e.target.value)}
          >
            {[5, 10, 20, 60].map((t) => (
              <option key={t} value={t}>
                {t} obs MA
              </option>
            ))}
          </select>{" "}
          {y[idx] == null ? "—" : fixed(y[idx], 3)}
        </span>
        <div>
          {[20, 60, 120].map((t) => (
            <button
              key={t}
              onClick={() => N(t)}
              className={n === t ? "on" : ""}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <svg
        viewBox="0 0 780 177"
        onMouseLeave={() => H(null)}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          H(
            Math.max(
              0,
              Math.round(
                ((((e.clientX - box.left) / box.width) * 780 - 14) / 690) *
                  (x.length - 1),
              ),
            ),
          );
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <path
              d={"M14 " + (22 + i * 30.5) + "H710"}
              stroke="#2b3035"
              strokeDasharray="3 3"
            />
            <text x="720" y={26 + i * 30.5}>
              {fixed(min + (range * (4 - i)) / 4, 2)}
            </text>
          </g>
        ))}
        {ds.map(
          (d, i) =>
            i % Math.ceil(x.length / 6) === 0 && (
              <text key={d} x={X(i)} y="166">
                {d.slice(5)}
              </text>
            ),
        )}
        <path d={path(x)} fill="none" stroke="#ffa023" strokeWidth="2" />
        <path d={path(y)} fill="none" stroke="#62b9ef" strokeWidth="2" />
        {x[idx] != null && (
          <>
            <path
              d={"M" + X(idx) + " 12V150"}
              stroke="#61666a"
              strokeDasharray="3 3"
            />
            <circle cx={X(idx)} cy={Y(x[idx])} r="4" fill="#ffac38" />
          </>
        )}
      </svg>
      <p>
        {fund === "Target mix"
          ? "Current target weights applied to prior observations. This is a historical comparison, not a backtest."
          : "Gaps indicate missing observations."}
      </p>
    </section>
  );
}
function Results({ r, data, tab }) {
  const { metrics: m, rows, config: c } = r;
  const bp = (m.yield.target - m.yield.equal) * 100;
  return (
    <>
      <div className="kpis">
        {[
          [
            "7D net yield",
            pct(m.yield.target),
            (bp >= 0 ? "+" : "") + fixed(bp, 1) + " bp vs equal",
          ],
          ["Daily liquid", pct(m.daily.target), "Floor " + c.daily + "%"],
          ["Weekly liquid", pct(m.weekly.target), "Floor " + c.weekly + "%"],
          ["WAM", fixed(m.wam.target, 1) + " d", "Ceiling " + c.wam + " d"],
          ["Holdings", r.count + " / " + rows.length, "HHI " + fixed(r.hhi, 3)],
        ].map(([k, v, s], i) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
            <span className={i ? "" : bp >= 0 ? "green" : "red"}>{s}</span>
          </div>
        ))}
      </div>
      {tab === 0 && (
        <>
          <section>
            <h3>
              Target allocation <small>{money(c.amount)} · USD</small>
            </h3>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Fund",
                      "Weight",
                      "Target USD",
                      "Score",
                      "7D yield",
                      "Daily",
                      "Weekly",
                      "WAM",
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.fund} className={t.weight ? "held" : ""}>
                      <td>{t.fund}</td>
                      <td>
                        <div className="bar">
                          <i style={{ width: t.weight * 100 + "%" }} />
                          {pct(t.weight * 100)}
                        </div>
                      </td>
                      <td>{money(t.dollars)}</td>
                      <td className={t.score < 0 ? "red" : "green"}>
                        {fixed(t.score, 3)}
                      </td>
                      <td>{pct(t.stats.yield)}</td>
                      <td>{pct(t.stats.daily)}</td>
                      <td>{pct(t.stats.weekly)}</td>
                      <td>{fixed(t.stats.wam, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <History key={c.date} data={data} r={r} />
        </>
      )}
      {tab === 1 && (
        <>
          <section>
            <h3>
              Score attribution <small>Signed contributions</small>
            </h3>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Fund</th>
                    {c.factors.map((f, i) => (
                      <th key={i}>
                        {f.key} · {f.op}
                        <br />
                        Input / points
                      </th>
                    ))}
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((t) => (
                    <tr key={t.fund}>
                      <td>{t.fund}</td>
                      {t.parts.map((p, i) => (
                        <td key={i} title={p.observations + " observations"}>
                          {fixed(p.raw, 3)} /{" "}
                          <span
                            className={p.contribution < 0 ? "red" : "green"}
                          >
                            {fixed(p.contribution, 3)}
                          </span>
                        </td>
                      ))}
                      <td>{fixed(t.score, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <History key={c.date} data={data} r={r} />
        </>
      )}
      {tab === 2 && (
        <>
          <section>
            <h3>
              Constraint checks <small>Snapshot</small>
            </h3>
            <table>
              <thead>
                <tr>
                  <th>Rule</th>
                  <th>Limit</th>
                  <th>Actual</th>
                  <th>Slack</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {r.checks.map((t) => (
                  <tr key={t.key}>
                    <td>{label(t.key)}</td>
                    <td>
                      {t.op} {t.limit}
                    </td>
                    <td>{fixed(t.actual)}</td>
                    <td>{fixed(t.slack)}</td>
                    <td className={t.slack < 1e-6 ? "gold" : "green"}>
                      {t.slack < 1e-6 ? "Binding" : "Pass"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3>Portfolio comparison</h3>
            <table>
              <thead>
                <tr>
                  <th>Statistic</th>
                  <th>Equal weight</th>
                  <th>Target</th>
                  <th>Difference</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(m).map(([k, v]) => (
                  <tr key={k}>
                    <td>{label(k)}</td>
                    <td>{fixed(v.equal, 3)}</td>
                    <td>{fixed(v.target, 3)}</td>
                    <td>{fixed(v.target - v.equal, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section>
            <h3>Solver evidence</h3>
            <p>
              Composite {fixed(r.composite, 6)} · Objective{" "}
              {fixed(r.objective, 6)} · Budget 100% · {r.solver} {c.mode}
            </p>
            <pre>{r.lp}</pre>
          </section>
        </>
      )}
    </>
  );
}
function report(r, data, source, kind) {
  const identity = runId(data, r.config);
  const base = "CashAxis-" + r.config.date + "-" + r.config.mode;
  if (kind === "JSON")
    return save(
      base + ".json",
      JSON.stringify(
        {
          ...r,
          runId: identity,
          source,
          observations: data.versioned
            ? data.observations
            : data.dates
                .filter((d) => d <= r.config.date)
                .flatMap((date) =>
                  [...data.at.get(date)].map(([fund, v]) => ({
                    date,
                    fund,
                    ...v,
                  })),
                ),
        },
        null,
        2,
      ),
      "application/json",
    );
  const legs = new Map(r.rebalance?.details.map((x) => [x.fund, x]) || []);
  if (kind === "CSV")
    return save(
      base + ".csv",
      csv(
        r.rows.map((t) => ({
          run_id: identity,
          date: r.config.date,
          fund: t.fund,
          target_fraction: t.weight,
          target_usd: t.dollars,
          composite: t.score,
          ...(legs.has(t.fund)
            ? Object.fromEntries(
                Object.entries(legs.get(t.fund))
                  .filter(([k]) => k !== "fund")
                  .map(([k, v]) => ["trade_" + k, v]),
              )
            : {}),
          ...Object.fromEntries(
            Object.entries(t.stats).map(([k, v]) => ["stat_" + k, v]),
          ),
        })),
      ),
      "text/csv",
    );
  const esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const table = (name, heads, rows) =>
    "<h2>" +
    name +
    "</h2><table><tr>" +
    heads.map((h) => "<th>" + esc(h) + "</th>").join("") +
    "</tr>" +
    rows
      .map(
        (row) =>
          "<tr>" + row.map((v) => "<td>" + esc(v) + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</table>";
  const c = r.config;
  save(
    base + ".html",
    "<!doctype html><meta charset=utf-8><title>" +
      base +
      "</title><style>body{margin:4%;font:14px Arial;color:#182635}table{width:100%;border-collapse:collapse}td,th{padding:6px;border-bottom:1px solid #ccc;text-align:right}td:first-child,th:first-child{text-align:left}th{background:#eee}h2{border-left:5px solid orange;padding-left:10px}tr{break-inside:avoid}</style><h1>CashAxis / Allocation decision</h1>" +
      esc(source) +
      " · " +
      identity +
      " · " +
      c.date +
      " · HiGHS " +
      c.mode +
      " · Optimal<p>" +
      money(c.amount) +
      " across " +
      r.count +
      " funds · Composite " +
      fixed(r.composite, 5) +
      " · Objective " +
      fixed(r.objective, 5) +
      " · HHI " +
      fixed(r.hhi, 4) +
      (c.mode === "QP"
        ? " · λ " + c.penalty
        : c.mode === "MIP"
          ? " · Minimum held " + c.floor + "%"
          : "") +
      "</p>" +
      table(
        "Snapshot",
        ["Field", "Equal weight", "Target"],
        Object.entries(r.metrics).map(([k, v]) => [
          label(k),
          fixed(v.equal, 4),
          fixed(v.target, 4),
        ]),
      ) +
      table(
        "Allocation",
        ["Fund", "Target", "USD", "Score"],
        r.rows.map((t) => [
          t.fund,
          pct(t.weight * 100),
          money(t.dollars),
          fixed(t.score, 5),
        ]),
      ) +
      table(
        "Limits",
        ["Measure", "Limit", "Actual", "Slack"],
        r.checks.map((t) => [
          label(t.key),
          t.op + " " + t.limit,
          fixed(t.actual, 4),
          fixed(t.slack, 4),
        ]),
      ) +
      table(
        "Drivers",
        ["Field", "Direction", "Scale", "Statistic", "Weight"],
        c.factors.map((f) => [
          label(f.key),
          f.dir === 1 ? "Higher" : "Lower",
          f.z ? "Z" : "Raw",
          f.op +
            (f.op === "Snapshot"
              ? ""
              : " " + f.window + " min " + (f.minObs ?? f.window)) +
            (f.op === "EWMA" ? " half-life " + (f.halfLife ?? 5) : "") +
            (f.benchmark ? " vs " + f.benchmark : ""),
          f.weight,
        ]),
      ) +
      (r.mandates.eligibility
        ? table(
            "Eligibility",
            ["Policy", "Funds"],
            [
              ["Permitted", r.mandates.eligibility.allowed.join(", ")],
              ["Excluded", r.mandates.eligibility.excluded.join(", ")],
            ],
          )
        : "") +
      (r.mandates.groups?.length
        ? table(
            "Group exposures",
            ["Name", "Type", "Resolved members", "Target %"],
            r.mandates.groups.map((g) => [
              g.name,
              g.kind,
              g.funds.join(", "),
              fixed(g.exposure, 6),
            ]),
          )
        : "") +
      (r.mandates.details.length
        ? table(
            "Mandates",
            [
              "Name",
              "Type",
              "Target",
              "Actual",
              "Slack",
              "Shortfall / excess",
              "Penalty",
            ],
            r.mandates.details.map((d) => [
              d.name,
              d.soft ? "Soft" : "Hard",
              d.op + " " + d.limit,
              fixed(d.actual, 6),
              fixed(d.slack, 6),
              fixed(d.violation, 6),
              fixed(d.penalty, 6),
            ]),
          )
        : "") +
      (r.rebalance
        ? "<p>Holdings as of " +
          esc(c.rebalance.date) +
          " · Cash flow USD " +
          fixed(r.rebalance.flowUsd, 2) +
          " · Turnover " +
          pct(r.rebalance.turnoverPct) +
          " · Estimated external cost USD " +
          fixed(r.rebalance.costUsd, 2) +
          " · Trade penalty " +
          fixed(r.rebalance.penalty, 6) +
          "</p>" +
          table(
            "Indicative trades",
            [
              "Fund",
              "NAV",
              "Start USD",
              "Directed USD",
              "Sell USD",
              "Sell shares",
              "Buy USD",
              "Buy shares",
              "Target shares",
              "Cost USD",
            ],
            r.rebalance.details.map((d) => [
              d.fund,
              d.nav,
              fixed(d.currentUsd, 2),
              fixed(d.forcedUsd, 2),
              fixed(d.soldUsd, 2),
              fixed(d.soldShares, 6),
              fixed(d.boughtUsd, 2),
              fixed(d.boughtShares, 6),
              fixed(d.targetShares, 6),
              fixed(d.costUsd, 2),
            ]),
          )
        : "") +
      (r.rebalance?.settlements?.length
        ? table(
            "Settlement funding · USD",
            ["Day", "Flow", "Sales", "Purchases", "Balance"],
            r.rebalance.settlements.map((d) =>
              [d.day, d.flowUsd, d.salesUsd, d.buysUsd, d.balanceUsd].map(
                (v, i) => (i ? fixed(v, 2) : v),
              ),
            ),
          )
        : "") +
      "<p>Weights are relative. Equal weight is an unconstrained reference. Snapshot measures are weighted averages. Fund liquidity does not guarantee redemption availability.</p>",
    "text/html",
  );
}
const demoData = prepare(sample);
function App({ h }) {
  const [f, F] = state(forecastDefaults);
  const [archive, D] = state(demoData),
    [source, S] = state("Synthetic"),
    [c, C] = state({ ...initial, date: archive.dates.at(-1) }),
    [tab, T] = state(0),
    [err, E] = state(""),
    [help, B] = state(false);
  const data = useMemo(() => asOf(archive, c.date), [archive, c.date]);
  const { r, error } = useMemo(() => {
    try {
      return { r: solve(h, data, c) };
    } catch (e) {
      return { error: e.message };
    }
  }, [data, c]);
  function restore(rows, config, name) {
    // Reconstruct from released inputs. Never trust a stored result.
    const next = prepare(rows);
    solve(h, next, config);
    D(next);
    F(forecastDefaults);
    C(config);
    S(name);
    E("");
    B(false);
    T(0);
  }
  function load(rows, name) {
    const d = prepare(rows);
    D(d);
    F(forecastDefaults);
    S(name);
    C({
      ...initial,
      date: d.dates.at(-1),
      factors: initial.factors.filter((f) => d.keys.includes(f.key)),
    });
    E("");
    T(0);
    B(false);
  }
  async function upload(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    try {
      const parsed = Papa.parse(await file.text(), {
        header: true,
        skipEmptyLines: "greedy",
        transformHeader: (h) => h.trim(),
      });
      if (
        parsed.errors.length ||
        Object.keys(parsed.meta.renamedHeaders || {}).length
      )
        throw Error("Check CSV columns and duplicate headers.");
      load(parsed.data, file.name);
    } catch (e) {
      E("Import rejected. Previous dataset retained. " + e.message);
    }
  }
  return (
    <>
      <header>
        <b>
          <em>◢</em> CASH<span>AXIS</span>
        </b>
        <small>MMF</small>
        <span className="sub">Money market optimizer</span>
        <div className="right" />
        <button onClick={() => B(!help)}>Data guide</button>
        <label className="upload">
          ↑ Import CSV
          <input type="file" accept=".csv" onChange={upload} />
        </label>
      </header>
      {help && (
        <section className="guide">
          <button onClick={() => save("funds.csv", csv(sample), "text/csv")}>
            Example CSV ↓
          </button>{" "}
          <button onClick={() => load(sample, "Synthetic")}>Load demo</button>
          <p>
            One row per date, fund and integer revision (default 0). Required
            columns are date (YYYY-MM-DD), fund, yield, daily, weekly and wam.
            Use percentage points (4.25 means 4.25%) and days. Add numeric
            fields such as expense, wal, aum or flow. Import resets the model.
            Optional available_at accepts YYYY-MM-DD or UTC timestamps with
            seconds ending in Z. Default is observation day. Highest revision
            known at selected UTC close wins. Only published funds enter the
            current universe.
          </p>
          <p>
            Rolling windows include the selected observation. Change is last
            minus first. Volatility uses population standard deviation. Use the
            direction and scale buttons to toggle each factor. Equal weight is a
            reference without constraints. A benchmark subtracts a same-row
            field in matching units. Minimum observations defaults to the full
            window. Rolling Z uses fund history. Percentile uses midranks.
            Persistence counts nondeclining steps (%), deterioration is a
            positive drop and stability is negative volatility. Calculations run
            locally.
          </p>
        </section>
      )}
      {err && <p className="red">{err}</p>}
      <nav>
        <span className="gold">{source}</span>
        <span>As of</span>
        <Menu
          title="As of"
          value={c.date}
          options={[...archive.dates].reverse()}
          onChange={(date) => {
            if (
              c.rebalance &&
              !window.confirm(
                "Changing the date clears current holdings and sale instructions. Continue?",
              )
            )
              return;
            C({
              ...c,
              date,
              rebalance: null,
              amount: c.rebalance ? initial.amount : c.amount,
            });
          }}
        />
        <span className="sub">
          {data.at.get(c.date)?.size ?? 0} funds · {data.dates.length}{" "}
          observations
        </span>
        <div className="right" />
        {["HTML", "JSON", "CSV"].map((k) => (
          <button
            key={k}
            disabled={!r}
            onClick={() => report(r, data, source, k)}
          >
            {k} ↓
          </button>
        ))}
      </nav>
      {archive.versioned && (
        <div className="costline">
          UTC close · {data.observations.length} released fund-days ·{" "}
          {data.versions.length - data.observations.length} superseded · Check
          current membership against expected holdings.
        </div>
      )}
      <main className={[4, 7, 8].includes(tab) ? "trade-layout" : ""}>
        <article>
          <div className="tabs">
            {[
              "Allocation",
              "Attribution",
              "Diagnostics",
              "Mandates",
              "Trading",
              "Frontier",
              "Sensitivity",
              "Scenarios",
              f.enabled ? "Forecast • On" : "Forecast",
            ].map((t, i) => (
              <button
                key={t}
                className={tab === i ? "active" : ""}
                onClick={() => T(i)}
              >
                {t}
              </button>
            ))}
            <div className="right" />
            <span className={r ? "green" : "red"}>
              ● {r ? "Optimal" : "No solution"} · {c.mode}
            </span>
          </div>
          {!r && (
            <section className="error" role="alert">
              {error}
              {tab !== 2 && data.at.has(c.date) && (
                <button className="diagnose-link" onClick={() => T(2)}>
                  Inspect limits
                </button>
              )}
            </section>
          )}
          {r && (c.rules?.length || r.rebalance) ? (
            <section className="costline">
              Score {fixed(r.composite, 6)} · Mandate penalty{" "}
              {fixed(r.mandates.penalty, 6)} · Trade penalty{" "}
              {fixed(r.rebalance?.penalty || 0, 6)} · Concentration penalty{" "}
              {fixed(c.mode === "QP" ? c.penalty * r.hhi : 0, 6)} ·{" "}
              <b className="gold">Net objective {fixed(r.objective, 6)}</b>
              {r.rebalance && (
                <>
                  {" "}
                  · Sell {money(r.rebalance.sellUsd)} · Buy{" "}
                  {money(r.rebalance.buyUsd)} · Cost{" "}
                  {money(r.rebalance.costUsd)}
                </>
              )}
            </section>
          ) : null}
          {tab === 8 ? (
            <Forecast
              {...{ h, r, f, save }}
              set={F}
              date={c.date}
              id={r ? runId(data, c) : null}
            />
          ) : tab === 7 ? (
            <Scenarios
              {...{ h, archive, data, c, r, source, restore }}
              set={C}
            />
          ) : !data.at.has(c.date) ? null : tab >= 5 ? (
            r && (
              <Research key={tab} {...{ h, data, r, tab, save, csv, source }} />
            )
          ) : tab === 3 ? (
            <MandatePanel c={c} set={C} data={data} r={r} />
          ) : tab === 4 ? (
            <TradePanel key={c.date} c={c} set={C} data={data} r={r} />
          ) : r ? (
            <Results key={source} {...{ r, data, tab }} />
          ) : null}
          {tab === 2 && data.at.has(c.date) && (
            <Diagnostics {...{ h, data, c, r, error }} />
          )}
        </article>
        <Panel c={c} set={C} keys={data.keys} />
      </main>
      <footer>
        {r && <span className="run-label">{runId(data, c)} · </span>}
        HiGHS · Auto-solve on edit · {source} · Snapshot limits apply in all
        modes · Research only
      </footer>
    </>
  );
}
const root = createRoot(document.getElementById("root"));
root.render(<p>Loading HiGHS…</p>);
highs({
  instantiateWasm: (imports, ready) => {
    const mod = new WebAssembly.Module(
      Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0)),
    );
    const inst = new WebAssembly.Instance(mod, imports);
    ready(inst, mod);
    return inst.exports;
  },
})
  .then((h) => root.render(<App h={h} />))
  .catch((e) => root.render(<p>Solver unavailable • {e.message}</p>));
