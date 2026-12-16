import { prepare, asOf, solve, initial } from "./engine.mjs";

export const MAX_BYTES = 16 * 1024 * 1024;
const schema = "cashaxis/scenario/1";

function check(condition, message = "Invalid scenario format.") {
  if (!condition) throw Error(message);
}

// Object fields are order independent. Array order is preserved because it
// determines LP column order and can affect tie-breaking.
function canonical(value) {
  return JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}

// Fast deterministic input fingerprint for reconciliation, never authentication.
function fingerprint(value) {
  let a = 0x811c9dc5,
    b = 0x9747b28c;
  const s = canonical(value);
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 16777619);
    b = Math.imul(b ^ s.charCodeAt(i), 0x5bd1e995);
    b ^= b >>> 15;
  }
  return [a, b].map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
export function runId(data, c) {
  return "CA1-" + fingerprint([asOf(data, c.date).observations, c]);
}
export function versionKey({ account, mandate, name, version }) {
  return JSON.stringify([account, mandate, name, version]);
}
function nextVersion(meta, all) {
  return (
    1 +
    all.reduce(
      (v, r) =>
        r.account === meta.account &&
        r.mandate === meta.mandate &&
        r.name === meta.name
          ? Math.max(v, r.version)
          : v,
      0,
    )
  );
}
const num = "number",
  str = "string",
  bool = "boolean";
const condition = { key: str, op: str, limit: num };
const rule = {
  ...condition,
  name: str,
  soft: bool,
  penalty: num,
  funds: [str],
  group: str,
  when: condition,
};
const position = {
  fund: str,
  amount: num,
  nav: num,
  saleUnit: str,
  saleSize: num,
  buyBps: num,
  sellBps: num,
  minTradeUsd: num,
  minPositionUsd: num,
  incrementUsd: num,
  shareDecimals: num,
  locked: bool,
  buyDays: num,
  sellDays: num,
};
const book = {
  date: str,
  holdings: [position],
  flowUsd: num,
  maxTurnoverPct: num,
  buyBps: num,
  sellBps: num,
  costWeight: num,
  liquidateAll: bool,
  allowBuyback: bool,
  lockOthers: bool,
  exactRaise: bool,
  withdrawalDays: num,
  saleFunds: [str],
  saleGroup: str,
};
const config = {
  ...Object.fromEntries(Object.keys(initial).map((k) => [k, num])),
  mode: str,
  date: str,
  factors: [
    {
      key: str,
      dir: num,
      weight: num,
      z: bool,
      op: str,
      window: num,
      minObs: num,
      benchmark: str,
      halfLife: num,
    },
  ],
  rebalance: book,
  rules: [rule],
  groups: [{ name: str, kind: str, funds: [str], children: [str] }],
  approved: [str],
  restricted: [str],
};
function validate(v, shape) {
  if (typeof shape === "string") {
    check(typeof v === shape && (shape !== num || Number.isFinite(v)));
  } else if (Array.isArray(shape)) {
    check(Array.isArray(v));
    v.forEach((row) => validate(row, shape[0]));
  } else {
    check(v && typeof v === "object" && !Array.isArray(v));
    for (const [k, x] of Object.entries(v)) {
      check(Object.hasOwn(shape, k), "Unsupported scenario field • " + k);
      if (x === null && ["rebalance", "when"].includes(k)) continue;
      validate(x, shape[k]);
    }
  }
}

function checkedData(entry) {
  const { version, observations, config: c } = entry;
  check(entry.schema === schema, "Use a CashAxis scenario JSON file.");
  for (const key of ["account", "mandate", "name", "source"]) {
    const s = entry[key];
    check(
      typeof s === "string" &&
        s.trim() &&
        s.length <= (key === "source" ? 1024 : 100),
      "Provide a valid " + key + ".",
    );
  }
  check(
    Number.isSafeInteger(version) &&
      version > 0 &&
      version < Number.MAX_SAFE_INTEGER,
  );
  check(Array.isArray(observations) && observations.length > 0);
  validate(c, config);
  check(
    Object.keys(initial).every((k) => Object.hasOwn(c, k)) &&
      typeof c.date === "string",
  );
  check(
    c.factors.length > 0 &&
      c.factors.length <= 100 &&
      c.factors.every((f) => typeof f.z === "boolean"),
  );
  check(
    !c.rules ||
      (c.rules.length <= 500 &&
        c.rules.every((r) => typeof r.name === "string")),
  );
  check(!c.rebalance || Array.isArray(c.rebalance.holdings));
  check(
    !c.groups ||
      (c.groups.length <= 500 &&
        c.groups.every((g) => typeof g.name === "string")),
  );
  const keys = Object.keys(observations[0]);
  for (const row of observations) {
    check(
      Object.keys(row).length === keys.length &&
        keys.every(
          (k) =>
            Object.hasOwn(row, k) &&
            (["date", "fund", "available_at"].includes(k)
              ? typeof row[k] === "string"
              : Number.isFinite(row[k])),
        ),
    );
    check(
      row.date <= c.date && row.available_at?.slice(0, 10) <= c.date,
      "Scenario includes unreleased data.",
    );
  }
  const data = prepare(observations);
  check(
    entry.runId === runId(data, c),
    "Run ID mismatch. Check the scenario inputs.",
  );
  return data;
}

function seal(raw) {
  const body = JSON.parse(JSON.stringify(raw));
  return { ...body, checksum: fingerprint(body) };
}
export function capture(data, c, { account, mandate, name, source }, all) {
  const meta = {
    account: account.trim(),
    mandate: mandate.trim(),
    name: name.trim(),
    source,
  };
  // Include prior released revisions for a correct rewind, never future ones.
  const observations = asOf(data, c.date).versions.map(
    ({ date, fund, available_at, revision, v }) => ({
      date,
      fund,
      available_at,
      revision,
      ...v,
    }),
  );
  const record = seal({
    schema,
    ...meta,
    version: nextVersion(meta, all),
    observations,
    config: c,
    runId: runId(data, c),
  });
  return decode(JSON.stringify(record));
}
export function duplicate(record, all) {
  const { checksum, ...body } = record;
  body.name = body.name.slice(0, 93) + " · copy";
  return seal({ ...body, version: nextVersion(body, all) });
}
export function decode(text) {
  check(
    typeof text === "string" &&
      new TextEncoder().encode(text).length <= MAX_BYTES,
    "Scenario limit is 16 MiB.",
  );
  const value = JSON.parse(text, (k, v) => {
    check(!["__proto__", "prototype", "constructor"].includes(k));
    return v;
  });
  const { checksum, ...body } = value;
  const keys = [
    "schema",
    "account",
    "mandate",
    "name",
    "source",
    "version",
    "observations",
    "config",
    "runId",
  ];
  check(
    Object.keys(body).length === keys.length &&
      keys.every((k) => Object.hasOwn(body, k)),
  );
  checkedData(body);
  check(checksum === fingerprint(body), "Scenario checksum mismatch.");
  return value;
}
export function replay(h, entry) {
  return solve(h, checkedData(entry), entry.config);
}
export function applySettings(entry, live) {
  const c = structuredClone(entry.config);
  c.date = live.date;
  c.amount = live.amount;
  if (Object.hasOwn(live, "rebalance")) c.rebalance = live.rebalance;
  else delete c.rebalance;
  return c;
}
