import React, { useRef, useState, useEffect } from "react";
import Papa from "papaparse";
import { diagnosticSteps } from "./diagnostics.mjs";

const fmt = (v) => Number(v.toPrecision(10)).toString();
const signed = (v) => (Math.abs(v) < 1e-9 ? "0" : (v > 0 ? "+" : "") + fmt(v));
function rows(report) {
  if (!report.joint) return report.options;
  const { edits, ...cost } = report.joint;
  return edits.map((edit) => ({ ...edit, ...cost }));
}

function download(report, c) {
  const csv = Papa.unparse(
    rows(report).map((row) => ({
      date: c.date,
      mode: c.mode,
      status: report.status,
      comparison: report.joint
        ? "joint (cost shared across edits)"
        : report.status === "feasible"
          ? "baseline vs endpoint"
          : "repair vs endpoint",
      ...row,
    })),
    { escapeFormulae: true },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "CashAxis-limit-review-" + c.date + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function Report({ report, c }) {
  const { status, options, conflict, joint, reason, calls } = report;
  const baseline = status === "feasible";
  if (!options) {
    return (
      <p role="status" className="red">
        {status === "fixed"
          ? "Still infeasible after loosening all tested limits. Inspect fixed restrictions, trading instructions and eligible funds."
          : status === "invalid"
            ? "Check inputs before diagnosis."
            : "Analysis incomplete."}{" "}
        {reason}
      </p>
    );
  }
  return (
    <>
      {conflict && (
        <p role="status">
          <strong className="gold">Conflict · </strong>
          {conflict.map((a) => a.name + " (" + a.original + ")").join(" + ")}.
          One irreducible set among tested limits. Other conflicts can exist.
        </p>
      )}
      {joint ? (
        <p>
          No isolated edit restored feasibility. Apply the displayed edits
          together in a separate scenario to test the smallest common fraction
          of the distance to each loose endpoint, approximately{" "}
          {fmt(100 * joint.fraction)}%. Count rounds down. Costs describe the
          entire set and repeat on each line.
        </p>
      ) : (
        <p>
          {baseline
            ? "Each row compares the current portfolio with a separate re-solve at the loose endpoint."
            : "Each row is a separate repair. All other limits stay unchanged. Feasible limits are numerical estimates under solver tolerances. Bracket gives the search width in native units."}
        </p>
      )}
      {rows(report).length ? (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Limit</th>
                  <th>Original</th>
                  {!baseline && (
                    <>
                      <th>Feasible limit</th>
                      <th>Change</th>
                      <th>Bracket</th>
                    </>
                  )}
                  <th>Endpoint</th>
                  <th>{baseline ? "Current" : "Repair"} yield %</th>
                  <th>Yield cost bp</th>
                  <th>Score cost</th>
                </tr>
              </thead>
              <tbody>
                {rows(report).map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.original}</td>
                    {!baseline && (
                      <>
                        <td className="gold" title={String(row.proposed)}>
                          {fmt(row.proposed)}
                        </td>
                        <td>{signed(row.change)}</td>
                        <td>{fmt(row.precision)}</td>
                      </>
                    )}
                    <td>{fmt(row.endpoint)}</td>
                    <td>{fmt(row.yield)}</td>
                    <td>{signed(row.yieldCostBps)}</td>
                    <td>{signed(row.scoreCost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Cost equals the loose endpoint result minus the{" "}
            {baseline ? "current" : "repaired"} result. Positive values indicate
            sacrifice. Negative yield cost means the tighter policy earned more
            quoted yield. Score units follow the net objective.
          </p>
          <div className="actions">
            <button onClick={() => download(report, c)}>
              Limit review CSV ↓
            </button>
            <small>{calls} solver requests · Full precision in CSV</small>
          </div>
        </>
      ) : (
        <p>No adjustable limit can be loosened.</p>
      )}
    </>
  );
}
export default function Diagnostics({ h, data, c, r }) {
  const [state, setState] = useState(null),
    active = useRef(null);
  useEffect(
    () => () => {
      active.current = null;
    },
    [c, data],
  );
  const current = state?.c === c && state?.data === data ? state : null;
  function stop() {
    active.current = null;
    setState(null);
  }
  async function analyze() {
    const job = diagnosticSteps(h, data, c);
    active.current = job;
    setState({ c, data, running: true });
    while (active.current === job) {
      const { done, value } = job.next();
      if (done) {
        setState({ c, data, report: value });
        active.current = null;
        return;
      }
      setState({ c, data, running: true, calls: value });
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
  return (
    <section className="limit-review">
      <h3>
        Limit review
        {current?.running ? (
          <button onClick={stop}>Stop analysis</button>
        ) : (
          <button onClick={analyze}>Analyze limits</button>
        )}
      </h3>
      <p>
        {r
          ? "Measure the cost of each adjustable hard limit."
          : "Find a conflicting set and estimate the minimum change needed."}{" "}
        The review never edits the portfolio. Eligibility, trading instructions
        and soft preferences stay fixed.
      </p>
      {current?.running && (
        <p role="status">Testing limits · {current.calls || 0} requests</p>
      )}
      {current?.report && <Report c={c} report={current.report} />}
      <details>
        <summary>Scope and limits</summary>
        <p>
          Tests the fund cap, liquidity floors, WAM, hard mandates, turnover and
          MIP position controls. Loose endpoints use long-only bounds and the
          current panel. MIP minimum position is relaxed down to 0.00001% or the
          current minimum if smaller. Joint proposals minimize the largest
          proportional move toward those endpoints. This is a feasibility test,
          not authorization to waive a rule.
        </p>
        <p>
          Stops between solves after 256 requests or 15 seconds. Review all
          controls before using any proposed change.
        </p>
      </details>
    </section>
  );
}
