import React, { useMemo, useState } from "react";
import { solve } from "./engine.mjs";
import {
  capture,
  duplicate,
  decode,
  replay,
  runId,
  versionKey,
  applySettings,
  MAX_BYTES,
} from "./scenarios.mjs";

// Memory survives tab changes but not page reload. Only explicitly marked
// versions are written to this browser, one key per immutable record.
const prefix = "cashaxis.scenario.v1/";
let session;
function openShelf() {
  if (session) return session;
  const all = [],
    kept = new Set();
  let warning = "";
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      try {
        const row = decode(localStorage.getItem(key));
        if (key !== prefix + versionKey(row)) throw Error();
        all.push(row);
        kept.add(versionKey(row));
      } catch {
        warning = "Some invalid device records were skipped.";
      }
    }
  } catch {
    warning =
      "Device storage unavailable. You can save in memory and export JSON.";
  }
  return {
    all,
    kept,
    a: all[0] ? versionKey(all[0]) : "",
    b: all[1] ? versionKey(all[1]) : "",
    warning,
    account: all[0]?.account || "Primary",
    mandate: all[0]?.mandate || "Core",
    name: all[0]?.name || "Baseline",
  };
}
function exportFile(record) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(record)], { type: "application/json" }),
  );
  a.download = record.runId + "-v" + record.version + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const format = (v, d = 2) =>
  v == null
    ? "—"
    : v.toLocaleString("en-US", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });
const fields = [
  ["7-day net yield %", (r) => r.metrics.yield.target, 4],
  ["Daily liquidity %", (r) => r.metrics.daily.target],
  ["Weekly liquidity %", (r) => r.metrics.weekly.target],
  ["WAM days", (r) => r.metrics.wam.target],
  ["Final capital USD", (r) => r.config.amount],
  ["HHI", (r) => r.hhi, 5],
  ["Sales USD", (r) => r.rebalance?.sellUsd],
  ["Purchases USD", (r) => r.rebalance?.buyUsd],
  ["Net flow USD", (r) => r.rebalance?.flowUsd],
  ["Turnover %", (r) => r.rebalance?.turnoverPct],
  ["Cost USD", (r) => r.rebalance?.costUsd],
];
function Comparison({ a, b, r }) {
  const results = [a, b, r],
    maps = results.map(
      (x) => new Map(x?.rows.map((t) => [t.fund, t.weight * 100])),
    );
  const names = Array.from(new Set(maps.flatMap((m) => [...m.keys()])));
  function line(label, values, d = 2, unit = "") {
    const change =
      values[0] != null && values[1] != null ? values[1] - values[0] : null;
    return (
      <tr key={label}>
        <td>{label}</td>
        {values.map((v, i) => (
          <td key={i}>{format(v, d)}</td>
        ))}
        <td>
          {change != null && change > 0 ? "+" : ""}
          {format(change, d)}
          {change != null ? unit : ""}
        </td>
      </tr>
    );
  }
  function header(name) {
    return (
      <thead>
        <tr>
          <th>{name}</th>
          <th>A · Baseline</th>
          <th>B · Alternative</th>
          <th>Current</th>
          <th>B − A</th>
        </tr>
      </thead>
    );
  }
  return (
    <>
      <div className="scroll">
        <table>
          {header("Portfolio")}
          <tbody>
            <tr>
              <td>Cutoff · mode</td>
              {results.map((x, i) => (
                <td key={i}>
                  {x ? x.config.date + " · " + x.config.mode : "—"}
                </td>
              ))}
              <td />
            </tr>
            {fields.map(([name, get, d]) =>
              line(
                name,
                results.map((x) => (x ? get(x) : null)),
                d,
                name.includes("%") ? " pp" : "",
              ),
            )}
          </tbody>
        </table>
      </div>
      <h3>Fund weights · % of final capital</h3>
      <div className="scroll">
        <table>
          {header("Fund")}
          <tbody>
            {names.map((n) =>
              line(
                n,
                maps.map((m) => m.get(n)),
                4,
                " pp",
              ),
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
function tryReplay(h, row) {
  try {
    return { value: row && replay(h, row) };
  } catch (e) {
    return { error: e.message };
  }
}
export default function Scenarios({ h, data, c, r, source, restore, set }) {
  const [state, update] = useState(openShelf);
  const [keep, toggle] = useState(false);
  const [message, say] = useState("");
  const [error, warn] = useState("");
  const { all, kept, a, b, warning } = state;
  const A = all.find((x) => versionKey(x) === a),
    B = all.find((x) => versionKey(x) === b);
  const left = useMemo(() => tryReplay(h, A), [A, h]),
    right = useMemo(() => tryReplay(h, B), [B, h]);
  const id = useMemo(() => (r ? runId(data, c) : "—"), [r, data, c]);
  function patch(p) {
    session = { ...state, ...p };
    update(session);
  }
  function act(fn) {
    say("");
    warn("");
    try {
      fn();
    } catch (e) {
      warn(e.message);
    }
  }
  function details(x) {
    return { account: x.account, mandate: x.mandate, name: x.name };
  }
  function add(record) {
    const key = versionKey(record);
    const prior = all.find((v) => versionKey(v) === key);
    if (prior && prior.checksum !== record.checksum)
      throw Error(
        "This version already exists with different inputs. Existing records retained.",
      );
    const marks = new Set(kept);
    if (keep && !marks.has(key)) {
      try {
        if (localStorage.getItem(prefix + key) != null)
          throw Error("Version already present. Reload and retry.");
        localStorage.setItem(prefix + key, JSON.stringify(record));
        marks.add(key);
      } catch (e) {
        throw Error(
          "Device save failed. Uncheck Keep on device to save in memory. " +
            e.message,
        );
      }
    }
    patch({
      all: prior ? all : [record, ...all],
      kept: marks,
      a: key,
      b: a === key ? b : a,
      ...details(record),
    });
    say(
      (prior ? "Selected" : "Saved") +
        " v" +
        record.version +
        " · " +
        record.runId +
        (marks.has(key) ? " · On device" : " · In memory"),
    );
    toggle(false);
  }
  function remove() {
    if (
      !window.confirm("Delete this saved version from memory and this device?")
    )
      return;
    const marks = new Set(kept);
    if (marks.has(a)) {
      const current = localStorage.getItem(prefix + a);
      if (current && decode(current).checksum !== A.checksum)
        throw Error("Device version changed. Reload before deleting.");
      localStorage.removeItem(prefix + a);
      marks.delete(a);
    }
    const list = all.filter((x) => versionKey(x) !== a);
    patch({
      all: list,
      kept: marks,
      a: list.length ? versionKey(list[0]) : "",
      b: b === a ? "" : b,
    });
    say("Version deleted.");
  }
  function selector(slot) {
    const key = state[slot];
    return (
      <label>
        Compare {slot.toUpperCase()}
        <select
          aria-label={"Compare " + slot.toUpperCase()}
          value={key}
          onChange={(e) => patch({ [slot]: e.target.value })}
        >
          <option value="">Select version</option>
          {all.map((x) => (
            <option key={versionKey(x)} value={versionKey(x)}>
              {x.account} / {x.mandate} / {x.name} · v{x.version} ·{" "}
              {x.config.date}
              {kept.has(versionKey(x)) ? " · Device" : ""}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <section className="scenarios">
      <h3>
        Scenario library{" "}
        <small>
          {all.length} versions · Current run {id}
        </small>
      </h3>
      <div className="scontrols">
        {Object.entries({
          account: "Account",
          mandate: "Mandate",
          name: "Scenario name",
        }).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              type="text"
              maxLength={100}
              value={state[key]}
              onChange={(e) => patch({ [key]: e.target.value })}
            />
          </label>
        ))}
        <button
          className="on"
          disabled={!r}
          onClick={() =>
            act(() => add(capture(data, c, { ...details(state), source }, all)))
          }
        >
          Save version
        </button>
      </div>
      <div className="scontrols">
        <label className="scheck">
          <input
            type="checkbox"
            checked={keep}
            onChange={(e) => toggle(e.target.checked)}
          />
          Keep on device
        </label>
        <label className="upload">
          Import scenario JSON
          <input
            type="file"
            accept=".json"
            aria-label="Import scenario JSON"
            onChange={(e) => {
              const file = e.target.files[0];
              e.target.value = "";
              if (!file) return;
              if (file.size > MAX_BYTES)
                return warn("Scenario limit is 16 MiB.");
              const reader = new FileReader();
              reader.onload = () =>
                act(() => {
                  if (session && session !== state)
                    throw Error("Library changed during import. Retry.");
                  const entry = decode(reader.result);
                  replay(h, entry);
                  add(entry);
                });
              reader.onerror = () => warn("Cannot read scenario file.");
              reader.readAsText(file);
            }}
          />
        </label>
      </div>
      <p>
        Save the current solution under the same names to append a version.
        Account and mandate are labels, not access controls. The next save, copy
        or import stays in memory unless checked. Device copies and JSON include
        unencrypted holdings and released history through the cutoff. Export
        before reloading or moving the HTML file.
      </p>
      {warning && <p>{warning}</p>}
      {error && (
        <p className="red" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="green" role="status">
          {message}
        </p>
      )}
      <h3>Side-by-side comparison</h3>
      <div className="spicks">
        {selector("a")}
        {selector("b")}
      </div>
      <div className="scontrols">
        <button
          disabled={!left.value}
          onClick={() =>
            act(() => {
              patch(details(A));
              restore(
                structuredClone(A.observations),
                structuredClone(A.config),
                A.source,
              );
            })
          }
        >
          Load A
        </button>
        <button
          disabled={!left.value}
          onClick={() =>
            act(() => {
              const next = applySettings(A, c);
              solve(h, data, next);
              set(next);
              say("Applied A settings to current data and holdings.");
            })
          }
        >
          Apply settings A
        </button>
        <button
          disabled={!left.value}
          onClick={() => act(() => add(duplicate(A, all)))}
        >
          Duplicate A
        </button>
        <button disabled={!A} onClick={() => act(() => exportFile(A))}>
          Export A JSON
        </button>
        <button disabled={!A} onClick={() => act(remove)}>
          Delete A
        </button>
      </div>
      <p>
        Load replaces live inputs. Apply settings keeps the current data, date,
        capital and trade instructions. Dashes indicate unavailable values.
        Changes in percentages are in percentage points.
      </p>
      {A && (
        <p>
          A · {A.runId} · {A.source}{" "}
          {B && (
            <>
              {" "}
              &nbsp; B · {B.runId} · {B.source}
            </>
          )}
        </p>
      )}
      {A && B && A.config.date !== B.config.date && (
        <p className="gold">
          Different cutoffs. Data changes may explain the differences.
        </p>
      )}
      {[left, right].map(
        (x, i) =>
          x.error && (
            <p className="red" key={i}>
              {i ? "B" : "A"} failed · {x.error}
            </p>
          ),
      )}
      <Comparison a={left.value} b={right.value} r={r} />
    </section>
  );
}
