import { groupIndex, kinds } from "./groups.mjs";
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
function Checks({ prefix, values, options, update, current }) {
  return (
    <div className="group-grid">
      {[...new Set([...options, ...values])].map((id) => (
        <label key={id}>
          <input
            type="checkbox"
            aria-label={prefix + " " + id}
            checked={values.includes(id)}
            onChange={(e) =>
              update(
                e.target.checked
                  ? [...values, id]
                  : values.filter((x) => x !== id),
              )
            }
          />
          <span>
            {id}
            {current && !current.includes(id) ? " (absent)" : ""}
          </span>
        </label>
      ))}
    </div>
  );
}

function GroupEditor({ c, set, universe, r }) {
  const [open, show] = React.useState(false);
  const [draft, edit] = React.useState({
    name: "",
    kind: "family",
    funds: [],
    children: [],
  });
  const [original, select] = React.useState(null);
  const [error, alert] = React.useState("");
  const { groups = [], approved, restricted = [], rules = [] } = c;
  const patch = (p) => edit({ ...draft, ...p });
  function reset() {
    select(null);
    edit({ name: "", kind: "family", funds: [], children: [] });
    alert("");
  }
  function save() {
    try {
      const name = draft.name.trim();
      if (!name) throw Error("Enter a group name.");
      const item = { ...draft, name };
      const rename = (value) => (value === original ? name : value);
      const next = original
        ? groups.map((g) =>
            g.name === original
              ? item
              : { ...g, children: (g.children || []).map(rename) },
          )
        : [...groups, item];
      const index = groupIndex(next);
      const funds = [...index.get(name)];
      if (!funds.length || funds.some((f) => !universe.includes(f)))
        throw Error("Choose members available on this date.");
      const config = { ...c, groups: next };
      if (original && original !== name) {
        config.rules = rules.map((t) =>
          t.group === original ? { ...t, group: name } : t,
        );
        if (c.rebalance?.saleGroup === original)
          config.rebalance = { ...c.rebalance, saleGroup: name };
      }
      set(config);
      reset();
    } catch (e) {
      alert(e.message);
    }
  }
  function used(name) {
    return (
      rules.some((t) => t.group === name) ||
      groups.some((g) => g.children?.includes(name)) ||
      c.rebalance?.saleGroup === name
    );
  }
  const active = approved !== undefined;
  return (
    <section className="group-editor">
      <h3>
        <button onClick={() => show(!open)} aria-expanded={open}>
          Groups and eligibility
        </button>
        <small>
          {groups.length} groups ·{" "}
          {active ? approved.length + " approved" : "Open list"} ·{" "}
          {restricted.length} restricted
        </small>
      </h3>
      {open && (
        <>
          <p>
            Groups can include other groups. Overlaps count once per group.
            Apply limits separately using Add rule.
          </p>
          {groups.map((g, i) => (
            <div key={g.name} className="group-row">
              <strong>{g.name}</strong>
              <span>
                {g.kind || "custom"} · {(g.funds || []).length} direct ·{" "}
                {(g.children || []).length} nested
              </span>
              <b className="gold">
                {r?.mandates.groups?.[i]
                  ? fmt(r.mandates.groups[i].exposure) + "%"
                  : "—"}
              </b>
              <button
                aria-label={"Edit group " + g.name}
                onClick={() => {
                  edit({ kind: "custom", funds: [], children: [], ...g });
                  select(g.name);
                  alert("");
                }}
              >
                Edit
              </button>
              <button
                disabled={used(g.name)}
                title={
                  used(g.name)
                    ? "Remove rules, sale instructions and parent references first."
                    : ""
                }
                aria-label={"Delete group " + g.name}
                onClick={() => {
                  set({ ...c, groups: groups.filter((t) => t !== g) });
                  reset();
                }}
              >
                Delete
              </button>
            </div>
          ))}
          <div className="mandate-fields">
            <label>
              Group name
              <input
                type="text"
                value={draft.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <label>
              Group type
              <select
                aria-label="Group type"
                value={draft.kind}
                onChange={(e) => patch({ kind: e.target.value })}
              >
                {kinds.map((k) => (
                  <option key={k} value={k}>
                    {k[0].toUpperCase() + k.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <button className="on" onClick={save}>
              Save group
            </button>
            <button onClick={reset}>
              {original ? "Cancel edit" : "Clear draft"}
            </button>
          </div>
          {error && (
            <p role="alert" className="red">
              {error}
            </p>
          )}
          <h4>
            {original ? "Edit " + original : "New group"} · Direct members
          </h4>
          <Checks
            prefix="Member"
            values={draft.funds}
            options={universe}
            current={universe}
            update={(funds) => patch({ funds })}
          />
          {groups.some((g) => g.name !== original) && (
            <>
              <h4>Include other groups</h4>
              <Checks
                prefix="Include group"
                values={draft.children}
                options={groups
                  .filter((g) => g.name !== original)
                  .map((g) => g.name)}
                update={(children) => patch({ children })}
              />
            </>
          )}
          <h4>Final holdings</h4>
          <p>
            Unapproved and restricted funds must end at zero weight.
            Restrictions take precedence. All published funds still count in
            peer scores. Verify required sales in Trading.
          </p>
          <div className="group-policy">
            <label>
              <input
                type="checkbox"
                checked={active}
                onChange={(e) =>
                  set({
                    ...c,
                    approved: e.target.checked ? universe : undefined,
                  })
                }
              />
              Use approved list
            </label>
            {active && (
              <button onClick={() => set({ ...c, approved: universe })}>
                Approve all
              </button>
            )}
            {active && (
              <button onClick={() => set({ ...c, approved: [] })}>
                Clear approvals
              </button>
            )}
          </div>
          {active && (
            <Checks
              prefix="Approve"
              options={universe}
              current={universe}
              values={approved}
              update={(approved) => set({ ...c, approved })}
            />
          )}
          <h4>Restricted funds</h4>
          <Checks
            prefix="Restrict"
            options={universe}
            current={universe}
            values={restricted}
            update={(restricted) => set({ ...c, restricted })}
          />
        </>
      )}
    </section>
  );
}
export default function MandatePanel({ c, set, data, r }) {
  const rules = c.rules || [],
    universe = [...data.at.get(c.date).keys()];
  let index;
  try {
    index = groupIndex(c.groups);
  } catch {
    index = new Map();
  }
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
    <>
      <GroupEditor c={c} set={set} universe={universe} r={r} />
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
            limits must hold. Soft limits deduct points for each unit missed.
            Base portfolio limits always apply.
          </p>
          {!rules.length && (
            <p>
              For example, choose Group exposure %, select your treasury funds
              and set a minimum of 50.
            </p>
          )}
        </section>
        {rules.map((rule, i) => {
          const patch = (p) =>
            change(rules.map((t, j) => (i === j ? { ...t, ...p } : t)));
          const funds = rule.funds || [];
          const d = r?.mandates.details[i],
            w = rule.when;
          const matched = universe.filter((f) => {
            const v = w && data.at.get(c.date).get(f)[w.key];
            return (
              (!rule.group || index.get(rule.group)?.has(f)) &&
              (!funds.length || funds.includes(f)) &&
              (!w || (w.op === ">=" ? v >= w.limit : v <= w.limit))
            );
          });
          const ids = [...new Set([...universe, ...funds])];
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
                {!!c.groups?.length && (
                  <label>
                    Fund group
                    <select
                      aria-label="Fund group"
                      value={rule.group ?? ""}
                      onChange={(e) =>
                        patch({ group: e.target.value || undefined })
                      }
                    >
                      <option value="">All groups</option>
                      {c.groups.map((g) => (
                        <option key={g.name} value={g.name}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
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
              <details open={funds.length > 0 || !!w || undefined}>
                <summary>
                  Scope · {matched.length} of {universe.length} funds ·{" "}
                  {rule.group
                    ? rule.group + (funds.length ? " ∩ selected funds" : "")
                    : funds.length
                      ? "Selected funds"
                      : "All funds"}
                  {w ? " with filter" : ""}
                </summary>
                <div className="fundchoices">
                  {ids.map((f) => (
                    <button
                      className={funds.includes(f) ? "on" : ""}
                      key={f}
                      aria-pressed={funds.includes(f)}
                      onClick={() =>
                        patch({
                          funds: funds.includes(f)
                            ? funds.filter((t) => t !== f)
                            : [...funds, f],
                        })
                      }
                    >
                      {f}
                      {!universe.includes(f) ? " (absent)" : ""}
                    </button>
                  ))}
                </div>
                <div className="mandate-fields">
                  <button onClick={() => patch({ funds: [] })}>
                    Select all
                  </button>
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
                  Selected names intersect the fund group. Leave all names
                  unselected to include the entire group or universe. The filter
                  applies within your selection. Each matching fund contributes
                  its portfolio weight times the metric, without rescaling.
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
    </>
  );
}
