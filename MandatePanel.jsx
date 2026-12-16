import React from "react";
import { label } from "./engine.mjs";

const display = (k) => (k === "__weight" ? "Group exposure %" : label(k));
const fmt = (x) => Number(x.toFixed(6)).toString();
function Field({ title, value, options, update }) {
  return (
    <label>
      {title}
      <select
        aria-label={title}
        value={value}
        onChange={(e) => update(e.target.value)}
      >
        {options.map((k) => (
          <option key={k} value={k}>
            {display(k)}
          </option>
        ))}
      </select>
    </label>
  );
}
function Numeric({ title, value, update }) {
  return (
    <label>
      {title}
      <input
        aria-label={title}
        type="number"
        step="any"
        value={value}
        onChange={(e) => update(e.target.value === "" ? "" : +e.target.value)}
      />
    </label>
  );
}
export default function MandatePanel({ c, set, data, r }) {
  const rules = c.rules || [],
    universe = [...data.at.get(c.date).keys()];
  function change(next) {
    set({ ...c, rules: next });
  }
  function add() {
    let i = 1;
    while (rules.some((t) => t.name.trim() === "Rule " + i)) i++;
    change([
      ...rules,
      {
        name: "Rule " + i,
        key: "yield",
        op: ">=",
        limit: 0,
        soft: false,
        penalty: 1,
        funds: [],
      },
    ]);
  }
  return (
    <div className="mandates">
      <section>
        <h3>
          Portfolio mandates{" "}
          <button className="on" onClick={add}>
            ＋ Add rule
          </button>
        </h3>
        <p>
          Set a floor or ceiling on snapshot metrics or group exposure. Hard
          limits must hold. Soft limits deduct points for each unit missed. Base
          portfolio limits always apply.
        </p>
        {!rules.length && (
          <p>
            For example, choose Group exposure %, select your treasury funds and
            set a minimum of 50.
          </p>
        )}
      </section>
      {rules.map((rule, i) => {
        const patch = (p) =>
          change(rules.map((t, j) => (i === j ? { ...t, ...p } : t)));
        const d = r?.mandates.details[i],
          w = rule.when;
        const matched = universe.filter((f) => {
          const v = w && data.at.get(c.date).get(f)[w.key];
          return (
            (!rule.funds.length || rule.funds.includes(f)) &&
            (!w || (w.op === ">=" ? v >= w.limit : v <= w.limit))
          );
        });
        const ids = [...new Set([...universe, ...rule.funds])];
        return (
          <section key={i}>
            <h3>
              Mandate {i + 1}{" "}
              <button
                aria-label={"Remove mandate " + (i + 1)}
                onClick={() => change(rules.filter((_, j) => j !== i))}
              >
                Remove
              </button>
            </h3>
            <div className="mandate-fields">
              <label>
                Name
                <input
                  type="text"
                  value={rule.name}
                  onChange={(e) => patch({ name: e.target.value })}
                />
              </label>
              <Field
                title="Measure"
                value={rule.key}
                options={["__weight", ...data.keys]}
                update={(key) => patch({ key })}
              />
              <Field
                title="Comparison"
                value={rule.op}
                options={[">=", "<="]}
                update={(op) => patch({ op })}
              />
              <Numeric
                title="Limit"
                value={rule.limit}
                update={(limit) => patch({ limit })}
              />
              <Field
                title="Enforcement"
                options={["Hard", "Soft"]}
                value={rule.soft ? "Soft" : "Hard"}
                update={(v) => patch({ soft: v === "Soft" })}
              />
              {rule.soft && (
                <Numeric
                  title="Points per unit"
                  value={rule.penalty}
                  update={(penalty) => patch({ penalty })}
                />
              )}
            </div>
            <details open={rule.funds.length > 0 || !!w || undefined}>
              <summary>
                Scope · {matched.length} of {universe.length} funds ·{" "}
                {rule.funds.length ? "Selected funds" : "All funds"}
                {w ? " with filter" : ""}
              </summary>
              <div className="fundchoices">
                {ids.map((f) => (
                  <button
                    className={rule.funds.includes(f) ? "on" : ""}
                    key={f}
                    aria-pressed={rule.funds.includes(f)}
                    onClick={() =>
                      patch({
                        funds: rule.funds.includes(f)
                          ? rule.funds.filter((t) => t !== f)
                          : [...rule.funds, f],
                      })
                    }
                  >
                    {f}
                    {!universe.includes(f) ? " (absent)" : ""}
                  </button>
                ))}
              </div>
              <div className="mandate-fields">
                <button onClick={() => patch({ funds: [] })}>Select all</button>
                <button
                  onClick={() =>
                    patch({
                      when: w
                        ? undefined
                        : { key: "daily", op: ">=", limit: 40 },
                    })
                  }
                >
                  {w ? "Remove filter" : "Add filter"}
                </button>
                {w && (
                  <>
                    <Field
                      title="Filter field"
                      options={data.keys}
                      value={w.key}
                      update={(key) => patch({ when: { ...w, key } })}
                    />
                    <Field
                      title="Filter operator"
                      options={[">=", "<="]}
                      value={w.op}
                      update={(op) => patch({ when: { ...w, op } })}
                    />
                    <Numeric
                      title="Threshold"
                      value={w.limit}
                      update={(limit) => patch({ when: { ...w, limit } })}
                    />
                  </>
                )}
              </div>
              <p>
                Leave all names unselected to include the full universe. The
                filter applies within your selection. Each matching fund
                contributes its portfolio weight times the metric, without
                rescaling.
              </p>
            </details>
            {d && (
              <div className="mandate-result">
                <b
                  className={
                    d.violation > 1e-6
                      ? "red"
                      : d.slack < 1e-6
                        ? "gold"
                        : "green"
                  }
                >
                  {d.violation > 1e-6
                    ? "Soft breach"
                    : d.slack < 1e-6
                      ? "Binding"
                      : "Pass"}
                </b>
                Actual {fmt(d.actual)} · Slack {fmt(d.slack)} · Violation{" "}
                {fmt(d.violation)} · Penalty {fmt(d.penalty)}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
