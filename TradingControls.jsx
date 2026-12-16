import React, { useState } from "react";
import { resolveGroup } from "./groups.mjs";

export const clearSource = {
  saleFunds: undefined,
  saleGroup: undefined,
  exactRaise: false,
};

export function RaiseCash({
  b,
  groups = [],
  change,
  current,
  NumberBox,
  cash,
}) {
  const [scope, choose] = useState(
    b.saleGroup ? "group" : b.saleFunds ? "manual" : "all",
  );
  const [names, select] = useState(b.saleFunds || []);
  const [group, setGroup] = useState(b.saleGroup || "");
  const [unit, setUnit] = useState(b.flowUsd < 0 ? "usd" : "percent");
  const [size, setSize] = useState(b.flowUsd < 0 ? -b.flowUsd : 10);
  const [extra, setExtra] = useState(
    b.flowUsd < 0 && !b.lockOthers && !b.exactRaise,
  );

  const available = b.holdings.filter((p) => p.amount > 0 && !p.locked);
  let selected = available,
    problem;
  if (scope === "manual")
    selected = available.filter((p) => names.includes(p.fund));
  if (scope === "group") {
    try {
      if (!group)
        throw Error("Choose a group in the list or create one in Mandates.");
      const members = resolveGroup(groups, group);
      selected = available.filter((p) => members.includes(p.fund));
    } catch (e) {
      selected = [];
      problem = e.message;
    }
  }
  const sources = new Set(selected.map((p) => p.fund));
  const capacity = selected.reduce((total, p) => total + p.amount, 0);
  const dollars = unit === "usd" ? size : capacity * (size / 100);
  const valid =
    capacity > 0 &&
    Number.isFinite(dollars) &&
    dollars > 0 &&
    dollars <= capacity;
  function plan(kind) {
    const optimize = kind === "optimize";
    const holdings = b.holdings.map((p) => {
      const directed = !optimize && sources.has(p.fund);
      return {
        ...p,
        saleUnit: directed ? "percent" : "none",
        saleSize: directed ? (dollars / capacity) * 100 : 0,
      };
    });
    change({
      ...clearSource,
      holdings,
      flowUsd: kind === "reinvest" ? 0 : -dollars,
      exactRaise: optimize && !extra,
      saleFunds: scope === "manual" ? [...sources] : undefined,
      saleGroup: scope === "group" ? group : undefined,
      lockOthers: !optimize,
      allowBuyback: false,
      liquidateAll: false,
    });
  }

  return (
    <section className="raise">
      <h3>
        Raise cash{" "}
        <small>
          Active sale universe ·{" "}
          {b.saleGroup || b.saleFunds?.join(", ") || "All unlocked funds"}
        </small>
        {(b.saleGroup || b.saleFunds) && (
          <button
            onClick={() =>
              change({ saleFunds: undefined, saleGroup: undefined })
            }
          >
            Clear source restriction
          </button>
        )}
      </h3>
      <div className="trade-fields">
        <label>
          Sale universe
          <select
            value={scope}
            aria-label="Sale universe"
            onChange={(e) => choose(e.target.value)}
          >
            <option value="all">All unlocked</option>
            <option value="manual">Select funds</option>
            <option value="group">Mandate group</option>
          </select>
        </label>
        {scope === "group" && (
          <label>
            Sale group
            <select
              aria-label="Sale group"
              value={group}
              onChange={(e) => setGroup(e.target.value)}
            >
              <option value="">Select group</option>
              {groups.map((g) => (
                <option key={g.name} value={g.name}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Cash unit
          <select
            value={unit}
            aria-label="Cash unit"
            onChange={(e) => setUnit(e.target.value)}
          >
            <option value="percent">% of selected</option>
            <option value="usd">USD</option>
          </select>
        </label>
        <label>
          Cash requested
          <NumberBox name="Cash requested" value={size} onChange={setSize} />
        </label>
        <div className="raise-kpi">
          Selected · {selected.length}{" "}
          {selected.length === 1 ? "fund" : "funds"}
          <b>{cash(capacity)}</b>
        </div>
        <div className="raise-kpi">
          Proposed sale<b>{cash(dollars)}</b>
        </div>
      </div>
      {scope === "manual" && (
        <div className="trade-actions sources">
          {b.holdings
            .filter((p) => p.amount > 0)
            .map((p) => (
              <label key={p.fund}>
                <input
                  type="checkbox"
                  aria-label={"Sell from " + p.fund}
                  checked={!p.locked && names.includes(p.fund)}
                  disabled={p.locked}
                  onChange={(e) =>
                    select(
                      e.target.checked
                        ? [...names, p.fund]
                        : names.filter((f) => f !== p.fund),
                    )
                  }
                />
                {p.fund}
                {p.locked ? " (locked)" : ""}
              </label>
            ))}
        </div>
      )}
      <div className="trade-actions">
        <button
          className="raise-button"
          disabled={!valid || dollars >= current}
          onClick={() => plan("optimize")}
        >
          Optimize cash raise
        </button>
        <label>
          <input
            type="checkbox"
            checked={extra}
            onChange={(e) => setExtra(e.target.checked)}
          />
          Allow additional trades
        </label>
        <button
          disabled={!valid || dollars >= current}
          onClick={() => plan("withdraw")}
        >
          Withdraw pro rata
        </button>
        <button disabled={!valid} onClick={() => plan("reinvest")}>
          Sell and reinvest
        </button>
      </div>
      <p>
        {problem ||
          (!capacity
            ? "Select a funded, unlocked position."
            : !valid
              ? "Enter a positive amount within the selected balance."
              : dollars >= current
                ? "Leave positive capital for withdrawals."
                : "The optimizer chooses which selected positions to sell. Additional trades permit purchases and extra sales within the turnover cap.")}{" "}
        Both pro rata withdrawal and reinvestment sell proportionally. Applying
        any plan replaces prior sales, net flow and source restrictions. Fund
        locks and dealing terms remain active.
      </p>
    </section>
  );
}

const terms = [
  ["buyBps", "Buy bp"],
  ["sellBps", "Sell bp"],
  ["buyDays", "Buy day"],
  ["sellDays", "Sell day"],
  ["minTradeUsd", "Min trade USD"],
  ["minPositionUsd", "Min position USD"],
  ["incrementUsd", "Increment USD"],
  ["shareDecimals", "Share decimals"],
];
export function FundTerms({ b, edit }) {
  return (
    <section className="fund-terms">
      <details>
        <summary>
          <b>Fund trading terms</b> · Overrides on{" "}
          {
            b.holdings.filter(
              (p) => p.locked || terms.some(([k]) => p[k] != null),
            ).length
          }{" "}
          of {b.holdings.length} funds
        </summary>
        <p>
          Locks prohibit purchases and sales. Blank costs inherit portfolio
          rates. Enter settlement offsets from the decision day (0–365), using
          the actual dealing calendar. Blank days settle on day 0. If a flexible
          position settles sales earlier than purchases, select MIP.
        </p>
        <p>
          Minimum tickets, minimum holdings and trade increments require MIP.
          Choose one increment convention per fund, USD or share decimals (0–8,
          where 0 means whole shares). Leave blank for continuous trades.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Fund</th>
                <th>Lock</th>
                {terms.map(([k, title]) => (
                  <th key={k}>{title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.holdings.map((p, i) => (
                <tr key={p.fund}>
                  <td>{p.fund}</td>
                  <td>
                    <input
                      aria-label={"Lock " + p.fund}
                      type="checkbox"
                      checked={!!p.locked}
                      onChange={(e) => edit(i, { locked: e.target.checked })}
                    />
                  </td>
                  {terms.map(([k, title]) => (
                    <td key={k}>
                      <input
                        type="number"
                        aria-label={title + " " + p.fund}
                        min={0}
                        step={
                          k.endsWith("Days") || k === "shareDecimals"
                            ? 1
                            : "any"
                        }
                        placeholder={String(
                          b[k] ?? (k.endsWith("Days") ? 0 : "—"),
                        )}
                        value={p[k] ?? ""}
                        onChange={(e) =>
                          edit(i, {
                            [k]:
                              e.target.value === ""
                                ? undefined
                                : Number(e.target.value),
                          })
                        }
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export function SettlementTable({ rows, date, download, cash }) {
  if (!rows?.length) return null;
  return (
    <section>
      <h3>
        Settlement cash flow
        <button
          onClick={() =>
            download(
              "CashAxis-settlements-" + date + ".csv",
              rows.map((row) => ({ date, ...row })),
            )
          }
        >
          Settlement CSV ↓
        </button>
      </h3>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Day offset",
                "Sales USD",
                "Purchases USD",
                "Net flow USD",
                "Closing cash USD",
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.day}>
                <td>+{row.day}</td>
                <td>{cash(row.salesUsd)}</td>
                <td>{cash(row.buysUsd)}</td>
                <td>{cash(row.flowUsd)}</td>
                <td>{cash(row.balanceUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Offsets start on {date}. Same-day settlement flows net together. Costs
        are funded separately.
      </p>
    </section>
  );
}
