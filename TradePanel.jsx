import React, { useRef, useState } from "react";
import {
  clearSource,
  RaiseCash,
  FundTerms,
  SettlementTable,
} from "./TradingControls.jsx";
import Papa from "papaparse";

const blankSale = { saleUnit: "none", saleSize: 0 };
const position = (fund, amount = 0, nav = 1) => ({
  fund,
  amount,
  nav,
  ...blankSale,
});
const initialBook = (date, holdings) => ({
  date,
  holdings,
  flowUsd: 0,
  maxTurnoverPct: 100,
  buyBps: 0,
  sellBps: 0,
  costWeight: 1,
  liquidateAll: false,
  allowBuyback: false,
  lockOthers: true,
});
const sum = (a, fn) => a.reduce((n, x) => n + fn(x), 0);
const numeric = (v, digits = 6) =>
  Number.isFinite(v)
    ? v.toLocaleString("en-US", { maximumFractionDigits: digits })
    : "—";
const cash = (v) =>
  Number.isFinite(v)
    ? v.toLocaleString("en-US", { style: "currency", currency: "USD" })
    : "—";
const forced = (p, all) =>
  all || p.saleUnit === "all"
    ? p.amount
    : p.saleUnit === "shares"
      ? p.saleSize * p.nav
      : p.saleUnit === "usd"
        ? p.saleSize
        : p.saleUnit === "percent"
          ? (p.saleSize * p.amount) / 100
          : 0;
function parseBook(text, ids, asOf) {
  const parsed = Papa.parse(text, {
    delimiter: ",",
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim(),
  });
  const keys = parsed.meta.fields || [];
  const byShares = keys.includes("shares");
  if (
    parsed.errors.length ||
    Object.keys(parsed.meta.renamedHeaders || {}).length ||
    !parsed.data.length ||
    keys.length !== 4 ||
    !["date", "fund", "nav", byShares ? "shares" : "amount"].every((k) =>
      keys.includes(k),
    )
  )
    throw Error("Use date,fund,amount,nav or date,fund,shares,nav.");
  const date = parsed.data[0].date;
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    date > asOf
  )
    throw Error("Provide one valid ISO date on or before " + asOf + ".");
  const rows = new Map(),
    allowed = new Set(ids);
  for (const [i, row] of parsed.data.entries()) {
    const { fund, nav } = row,
      size = byShares ? row.shares : row.amount;
    if (date !== row.date || !allowed.has(fund) || rows.has(fund))
      throw Error(
        "Row " +
          (i + 2) +
          " has a mismatched date, unknown fund or duplicate holding.",
      );
    const amount = byShares ? +size * +nav : +size;
    if (
      ![size, nav].every(
        (x) => /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(x) && Number.isFinite(+x),
      ) ||
      +nav <= 0 ||
      !Number.isFinite(amount)
    )
      throw Error("Invalid amount, shares or NAV for " + fund + ".");
    rows.set(fund, position(fund, amount, +nav));
  }
  const book = initialBook(
    date,
    ids.map((id) => rows.get(id) || position(id)),
  );
  if (!Number.isFinite(sum(book.holdings, (p) => p.amount)))
    throw Error("Portfolio total exceeds numeric range.");
  return { book, byShares };
}
function NumberBox({ name, value, onChange, disabled = false }) {
  // Preserve fractional share input while the underlying USD amount is recalculated.
  const [draft, setDraft] = useState(null);
  return (
    <input
      aria-label={name}
      type="number"
      step="any"
      disabled={disabled}
      value={draft ?? (Number.isFinite(value) ? value : "")}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        const text = e.target.value;
        setDraft(text);
        onChange(text === "" ? "" : Number(text));
      }}
    />
  );
}
function download(name, rows) {
  const url = URL.createObjectURL(
    new Blob([Papa.unparse(rows, { escapeFormulae: true })], {
      type: "text/csv",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export default function TradePanel({ c, set, data, r }) {
  const b = c.rebalance,
    result = r?.rebalance;
  const ids = [...data.at.get(c.date).keys()];
  const [shares, setShares] = useState(false),
    [error, setError] = useState("");
  const file = useRef(null);
  const [portion, setPortion] = useState(10);
  const [portionUnit, setPortionUnit] = useState("percent");
  const current = sum(b?.holdings || [], (p) => Number(p.amount));
  const opening = current > 0 ? current : c.amount > 0 ? c.amount : 100000000;
  const planned = b
    ? sum(b.holdings, (p) => Number(forced(p, b.liquidateAll)))
    : 0;
  const apply = (next) => {
    setError("");
    const total =
      sum(next.holdings, (p) => Number(p.amount)) + Number(next.flowUsd);
    set({ ...c, amount: total, rebalance: next });
  };
  const change = (patch) => apply({ ...b, ...patch });
  const edit = (i, patch) =>
    change({
      holdings: b.holdings.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    });
  function seed(equal) {
    setShares(false);
    apply(
      initialBook(
        c.date,
        ids.map((id) => position(id, equal ? opening / ids.length : 0)),
      ),
    );
  }
  function withdrawProRata() {
    const ratio = portionUnit === "percent" ? portion / 100 : portion / current;
    const holdings = b.holdings.map((p) => ({
      ...p,
      saleUnit: p.amount > 0 ? "percent" : "none",
      saleSize: p.amount > 0 ? ratio * 100 : 0,
    }));
    change({
      ...clearSource,
      holdings,
      flowUsd: -current * ratio,
      lockOthers: true,
      allowBuyback: false,
      liquidateAll: false,
    });
  }
  async function upload(e) {
    const input = e.target,
      f = input.files[0];
    if (!f) return;
    input.value = "";
    try {
      const text = await f.text();
      if (file.current !== input) return;
      const { book, byShares } = parseBook(text, ids, c.date);
      setShares(byShares);
      apply(book);
    } catch (err) {
      setError(err.message);
    }
  }
  const field = (key, name) => (
    <label>
      {name}
      <NumberBox
        name={name}
        value={b[key]}
        onChange={(v) => change({ [key]: v })}
      />
    </label>
  );
  return (
    <div className="trade">
      <section>
        <h3>
          Opening positions{" "}
          <span className="toolbar">
            {!b && r && (
              <button
                onClick={() =>
                  apply(
                    initialBook(
                      c.date,
                      ids.map((f) =>
                        position(f, r.rows.find((t) => t.fund === f).dollars),
                      ),
                    ),
                  )
                }
              >
                Use current target
              </button>
            )}
            <button onClick={() => seed(true)}>Equal-weight demo</button>
            <button onClick={() => seed(false)}>Enter holdings</button>
            <input
              ref={file}
              type="file"
              aria-label="Holdings CSV"
              accept=".csv"
              onChange={upload}
            />
            <button className="upload" onClick={() => file.current.click()}>
              ↑ Import holdings CSV
            </button>
            {b && (
              <button
                onClick={() => {
                  setError("");
                  set({ ...c, rebalance: null, amount: opening });
                }}
              >
                Reset trading
              </button>
            )}
          </span>
        </h3>
        {error && (
          <p role="alert" className="red">
            Import rejected. {error} Existing holdings retained.
          </p>
        )}
        {!b && (
          <div className="trade-intro">
            <b>Plan sales and reinvestment</b>
            <p>
              Start with equal weights, enter current positions or import
              holdings for the selected fund universe. Model purchases and sales
              in USD or fractional shares.
            </p>
          </div>
        )}
        <p>
          Import one date through {c.date} with{" "}
          <code>date,fund,amount,nav</code> or <code>date,fund,shares,nav</code>
          . Omitted funds start at zero. Starting a new book replaces the
          current plan.{" "}
          <button
            onClick={() =>
              download(
                "holdings-template.csv",
                ids.map((fund) => ({ date: c.date, fund, amount: 0, nav: 1 })),
              )
            }
          >
            Template ↓
          </button>
        </p>
      </section>
      {b && (
        <>
          <section>
            <h3>
              Sale instructions{" "}
              <span className="toolbar">
                <button
                  className={!b.liquidateAll ? "on" : ""}
                  onClick={() => change({ liquidateAll: false })}
                >
                  Per fund
                </button>
                <button
                  className={b.liquidateAll ? "on" : ""}
                  onClick={() =>
                    change({ ...clearSource, liquidateAll: true, flowUsd: 0 })
                  }
                >
                  Sell all &amp; reinvest
                </button>
                <button
                  onClick={() =>
                    change({
                      liquidateAll: false,
                      holdings: b.holdings.map((p) => ({ ...p, ...blankSale })),
                    })
                  }
                >
                  Clear sales
                </button>
              </span>
            </h3>
            <div className="trade-fields">
              <label>
                Holdings date
                <input
                  type="date"
                  max={c.date}
                  value={b.date}
                  onChange={(e) => change({ date: e.target.value })}
                />
              </label>
              {field("flowUsd", "Net flow USD")}
              <label>
                Withdrawal day
                <NumberBox
                  name="Withdrawal day"
                  value={b.withdrawalDays ?? 0}
                  onChange={(v) =>
                    change({ withdrawalDays: v === "" ? undefined : v })
                  }
                />
              </label>
              {field("maxTurnoverPct", "Turnover cap %")}
              {field("buyBps", "Buy cost bp")}
              {field("sellBps", "Sell cost bp")}
              {field("costWeight", "Cost weight")}
            </div>
            <div className="trade-actions pro-rata">
              <span>Pro rata withdrawal</span>
              <select
                aria-label="Withdrawal unit"
                value={portionUnit}
                onChange={(e) => setPortionUnit(e.target.value)}
              >
                <option value="percent">% of portfolio</option>
                <option value="usd">USD</option>
              </select>
              <NumberBox
                name="Withdrawal size"
                value={portion}
                onChange={setPortion}
              />
              <button
                disabled={
                  !(
                    current > 0 &&
                    portion > 0 &&
                    portion < (portionUnit === "percent" ? 100 : current)
                  )
                }
                onClick={withdrawProRata}
              >
                Apply across holdings
              </button>
              <small>
                Replaces individual sales, source restrictions and net flow
              </small>
            </div>
            <div className="trade-actions">
              <button
                disabled={!(planned > 0 && planned < current)}
                onClick={() => change({ exactRaise: false, flowUsd: -planned })}
              >
                Withdraw planned sales
              </button>
              <button
                className={b.flowUsd === 0 ? "on" : ""}
                onClick={() => change({ exactRaise: false, flowUsd: 0 })}
              >
                Reinvest proceeds
              </button>
              <label>
                <input
                  type="checkbox"
                  checked={b.lockOthers}
                  disabled={b.liquidateAll || b.exactRaise}
                  onChange={(e) => change({ lockOthers: e.target.checked })}
                />
                Only sell specified amounts
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={b.allowBuyback || b.liquidateAll}
                  disabled={b.liquidateAll || b.exactRaise}
                  onChange={(e) => change({ allowBuyback: e.target.checked })}
                />
                Allow buybacks
              </label>
            </div>
            {b.exactRaise && (
              <div className="trade-actions exact-raise">
                <b>Exact cash raise active · purchases disabled</b>
                <button onClick={() => change({ exactRaise: false })}>
                  Allow purchases
                </button>
              </div>
            )}
            <p>
              {b.exactRaise
                ? "Sales must equal the requested withdrawal. "
                : b.liquidateAll
                  ? "All holdings sell first. Individual sale instructions are suspended. Every eligible fund may be repurchased."
                  : (b.lockOthers
                      ? "Only instructed sales are permitted. Clear the lock to let the optimizer sell other positions. "
                      : "The optimizer may sell additional holdings. ") +
                    (b.allowBuyback
                      ? "Funds sold by instruction may be repurchased."
                      : "After a specified sale the fund cannot exceed its remaining balance.")}{" "}
              Positive flow adds cash. Negative flow withdraws it. Withdrawal
              sets flow once to the current planned sales. Target capital must
              stay positive.
            </p>
            <p>
              Turnover excludes net flow. Cost weight multiplies trading cost
              divided by target capital. Costs are paid externally. $1 NAV is
              illustrative for new and omitted positions.
            </p>
          </section>
          <RaiseCash
            {...{ b, groups: c.groups, change, current, NumberBox, cash }}
          />
          <FundTerms {...{ b, edit }} />
          <div className="trade-totals">
            {[
              ["Opening USD", cash(current)],
              ["Planned sales", cash(planned)],
              ["Target USD", cash(c.amount)],
              ["Gross sell", cash(result?.sellUsd), "red"],
              ["Gross buy", cash(result?.buyUsd), "green"],
              ["Turnover", result ? numeric(result.turnoverPct, 3) + "%" : "—"],
              ["Est. cost", cash(result?.costUsd)],
            ].map(([title, value, color]) => (
              <div key={title}>
                <small>{title}</small>
                <b className={color}>{value}</b>
              </div>
            ))}
          </div>
          <section>
            <h3>
              Holdings and planned sales{" "}
              <span className="toolbar">
                Enter position in
                <button
                  className={!shares ? "on" : ""}
                  onClick={() => setShares(false)}
                >
                  USD
                </button>
                <button
                  className={shares ? "on" : ""}
                  onClick={() => setShares(true)}
                >
                  Shares
                </button>
              </span>
            </h3>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Fund",
                      "NAV $",
                      shares ? "Shares" : "Opening $",
                      shares ? "Opening $" : "Shares",
                      "Sell by",
                      "Size",
                      "Planned $",
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.holdings.map((p, i) => {
                    const sale = b.liquidateAll ? "all" : p.saleUnit;
                    const amount = forced(p, b.liquidateAll);
                    const qty =
                      p.nav > 0 && Number.isFinite(p.amount)
                        ? p.amount / p.nav
                        : null;
                    const sized = ["shares", "usd", "percent"].includes(sale);
                    return (
                      <tr key={p.fund} className={amount > 0 ? "held" : ""}>
                        <td>{p.fund}</td>
                        <td>
                          <NumberBox
                            name={"NAV " + p.fund}
                            value={p.nav}
                            onChange={(v) => edit(i, { nav: v })}
                          />
                        </td>
                        <td>
                          <NumberBox
                            key={String(shares)}
                            name={
                              (shares ? "Holding shares " : "Holding USD ") +
                              p.fund
                            }
                            disabled={shares && !(p.nav > 0)}
                            value={shares ? qty : p.amount}
                            onChange={(v) =>
                              edit(i, {
                                amount: v !== "" && shares ? v * p.nav : v,
                              })
                            }
                          />
                        </td>
                        <td>{shares ? cash(p.amount) : numeric(qty)}</td>
                        <td>
                          <select
                            aria-label={"Sale unit " + p.fund}
                            value={sale}
                            disabled={b.liquidateAll}
                            onChange={(e) =>
                              edit(i, { saleUnit: e.target.value, saleSize: 0 })
                            }
                          >
                            <option value="none">None</option>
                            <option value="usd">USD</option>
                            <option value="shares">Shares</option>
                            <option value="percent">% held</option>
                            <option value="all">All</option>
                          </select>
                        </td>
                        <td>
                          {sized ? (
                            <NumberBox
                              name={"Sale size " + p.fund}
                              value={p.saleSize}
                              onChange={(v) => edit(i, { saleSize: v })}
                            />
                          ) : (
                            "—"
                          )}
                        </td>
                        <td
                          className={
                            amount > p.amount ? "red" : amount > 0 ? "gold" : ""
                          }
                        >
                          {cash(amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p>
              NAV changes preserve the USD holding and recalculate shares. Use
              “All” for a full exit. A zero-sized sale requires “None”.
            </p>
          </section>
          <SettlementTable
            rows={result?.settlements}
            date={c.date}
            download={download}
            cash={cash}
          />
          {result && (
            <section>
              <h3>
                Projected trades{" "}
                <button
                  onClick={() =>
                    download(
                      "CashAxis-trades-" + c.date + ".csv",
                      result.details.map((t) => ({ date: c.date, ...t })),
                    )
                  }
                >
                  Trade CSV ↓
                </button>
              </h3>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Fund",
                        "Sell $",
                        "Sell shares",
                        "Buy $",
                        "Buy shares",
                        "Target $",
                        "Target shares",
                        "Cost $",
                        "Buy bp",
                        "Sell bp",
                        "Buy day",
                        "Sell day",
                        "Locked",
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.details.map((t) => (
                      <tr key={t.fund}>
                        <td>{t.fund}</td>
                        <td className={t.soldUsd > 0 ? "red" : ""}>
                          {cash(t.soldUsd)}
                        </td>
                        <td>{numeric(t.soldShares)}</td>
                        <td className={t.boughtUsd > 0 ? "green" : ""}>
                          {cash(t.boughtUsd)}
                        </td>
                        <td>{numeric(t.boughtShares)}</td>
                        <td>{cash(t.targetUsd)}</td>
                        <td>{numeric(t.targetShares)}</td>
                        <td>{cash(t.costUsd)}</td>
                        <td>{numeric(t.buyBps)}</td>
                        <td>{numeric(t.sellBps)}</td>
                        <td>{numeric(t.buyDays)}</td>
                        <td>{numeric(t.sellDays)}</td>
                        <td>{t.locked ? "Yes" : "No"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                Research simulation only. Share counts use the entered NAV. CSV
                retains unrounded values.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
