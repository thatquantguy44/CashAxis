import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { check } from "./specs.mjs";

const master = "HANDOFF.md";
const normalize = (s) => s.replaceAll("\r\n", "\n");
const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: "pipe",
    maxBuffer: 16 * 1024 * 1024,
  });
function read(file) {
  if (!fs.existsSync(file)) return null;
  if (!fs.lstatSync(file).isFile())
    throw Error("Expected regular file " + file);
  return normalize(fs.readFileSync(file, "utf8"));
}
function links(text, dir) {
  return text.replace(
    /\]\((?![a-z]+:|\/|#)([^)]+)\)/gi,
    (_, href) => "](" + path.posix.normalize("specs/" + dir + "/" + href) + ")",
  );
}
function render(root) {
  check(root);
  const hash = createHash("sha256");
  const items = [],
    active = [],
    closed = [];
  for (const dir of fs
    .readdirSync(root)
    .filter((d) => /^\d{4}-/.test(d))
    .sort()) {
    const id = dir.slice(0, 4);
    const docs = {};
    for (const name of ["spec", "tasks", "handoff", "roadmap"]) {
      const s = read(path.join(root, dir, name + ".md"));
      hash.update(JSON.stringify([dir, name, s]));
      docs[name] = s;
    }
    const work = docs.tasks.split("## Work breakdown\n")[1].split("\n## ")[0];
    const pending = [];
    for (const [, state, tid, rest] of work.matchAll(
      /^- \[([ xX])\] (T\d{2,})\b(.*)$/gm,
    )) {
      const [, rank, blocked, desc] = rest
        .trim()
        .match(/^(?:\[(P[0-3])\]\s+)?(?:\[(blocked)\]\s+)?(.*)$/);
      if (/^\[(?:p\d*|blocked)[^\]]*\](?!\()/i.test(desc) || !desc)
        throw Error(
          "Invalid priority, blocker or description for " + id + "/" + tid,
        );
      if (state !== " ") continue;
      const key = id + "/" + tid;
      const line =
        "**" +
        (rank || "P2") +
        "** [" +
        key +
        "](specs/" +
        dir +
        "/tasks.md) " +
        links(desc, dir);
      pending.push({
        rank: rank || "P2",
        id,
        number: Number(tid.slice(1)),
        blocked,
        line,
      });
    }
    items.push(...pending);
    const title = docs.spec
      .split("\n")[0]
      .slice(2)
      .replace(/ · Specification$/, "");
    const ref = "[" + title + "](specs/" + dir + "/spec.md)";
    if (!pending.length) {
      closed.push("- " + ref + " · [Handoff](specs/" + dir + "/handoff.md)");
      continue;
    }
    const context = docs.handoff
      .split("## Current state and next action\n")[1]
      .split("\n## ")[0]
      .trim();
    active.push(
      "### " +
        ref +
        "\n\n" +
        links(context, dir) +
        "\n\n[Handoff](specs/" +
        dir +
        "/handoff.md) · [Tasks](specs/" +
        dir +
        "/tasks.md) · [Roadmap](specs/" +
        dir +
        "/roadmap.md)",
    );
  }
  items.sort(
    (a, b) =>
      a.rank.localeCompare(b.rank) ||
      Number(a.id) - Number(b.id) ||
      a.number - b.number,
  );
  const ready = items.filter((t) => !t.blocked),
    held = items.filter((t) => t.blocked);
  const list = (rows) => rows.map((t) => "- " + t.line).join("\n") || "None.";
  return (
    [
      "# CashAxis · Master handoff",
      "Generated from [spec records](specs/README.md). Edit the source tasks and handoffs. Run `npm run handoff:sync` to refresh.",
      "## Next action",
      ready[0]?.line ??
        (held.length
          ? "All open tasks are blocked. Resolve a dependency below."
          : "No open tasks."),
      "## Open priorities",
      list(ready),
      "## Blocked",
      list(held),
      "## Active handoffs",
      active.join("\n\n") || "None.",
      "## Completed packages",
      closed.join("\n") || "None.",
      "Source fingerprint `" +
        hash.digest("hex").slice(0, 16) +
        "` · See [commit history](https://github.com/thatquantguy44/CashAxis/commits/main/HANDOFF.md) for changes.",
    ].join("\n\n") + "\n"
  );
}
function install() {
  let current;
  try {
    current = git("config", "--get", "core.hooksPath").trim();
  } catch (error) {
    if (error.status !== 1) throw error;
  }
  if (current === ".githooks") return;
  if (current !== undefined)
    throw Error(
      "Existing core.hooksPath " +
        current +
        " retained. Chain node scripts/handoff.mjs staged from its pre-commit hook.",
    );
  const folder = git("rev-parse", "--git-path", "hooks").trim();
  if (
    fs.existsSync(folder) &&
    fs.readdirSync(folder).some((f) => !f.endsWith(".sample"))
  )
    throw Error(
      "Existing Git hooks retained. Chain node scripts/handoff.mjs staged from pre-commit.",
    );
  git("config", "--local", "core.hooksPath", ".githooks");
  console.log("Installed CashAxis hooks for this clone.");
}
// Assess the index locally and the proposed merge tree in pull requests.
function impact(base) {
  const range = base ? [base, "HEAD"] : ["--cached"];
  if (!base && !git("rev-list", "--all", "--max-count=1").trim()) return;
  const diff = (...args) =>
    git("diff", "--no-renames", "--no-ext-diff", ...range, ...args);
  const files = diff("--name-only", "-z").split("\0").filter(Boolean);
  const records = diff("--diff-filter=AM", "--name-only", "-z")
    .split("\0")
    .filter((f) => /^specs\/\d{4}-[^/]+\/handoff\.md$/.test(f));
  const hasReview = (path) => {
    const post = git("show", (base ? "HEAD:" : ":") + path);
    const decisions =
      normalize(post)
        .split("\n## Recovery and decisions\n")[1]
        ?.split("\n## ")[0]
        .split("\n") ?? [];
    return diff("--unified=0", "--", path)
      .split("\n")
      .some(
        (line) =>
          /^\+Publication impact — (?:None|(?:White Paper|Business Guide|User Guide|Validation Report)(?:, (?:White Paper|Business Guide|User Guide|Validation Report))*) — \S.*\S\s*$/.test(
            line,
          ) &&
          decisions.includes(line.slice(1).trimEnd()) &&
          !/\{\{|\b(TODO|TBD|FIXME)\b/.test(line),
      );
  };
  for (const file of diff("--diff-filter=A", "--name-only", "-z").split("\0")) {
    if (
      /^specs\/\d{4}-[^/]+\/spec\.md$/.test(file) &&
      !hasReview(file.replace(/spec\.md$/, "handoff.md"))
    )
      throw Error(
        "Publication impact missing for " + file + ". See specs/README.md.",
      );
  }
  const runtime = files.some(
    (f) =>
      /^(?:specs|docs)\/.*\.(?:csv|json|png)$/.test(f) ||
      /^scripts\/(?:qa_|validation-cases)/.test(f) ||
      (!/^(specs|docs|scripts)\//.test(f) &&
        /(?:\.(?:[cm]?[jt]sx?|css|html|wasm|csv)$|^package(?:-lock)?\.json$)/.test(
          f,
        )),
  );
  if (runtime && !records.some(hasReview))
    throw Error(
      "Publication impact required in a spec handoff. See specs/README.md.",
    );
}
function staged() {
  impact();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cashaxis-index-"));
  try {
    // Read only regular Markdown blobs from the index. Never copy working-tree edits.
    const files = git("ls-files", "--stage", "-z", "--", "specs")
      .split("\0")
      .filter(Boolean);
    for (const entry of files) {
      const [meta, file] = entry.split("\t");
      const [mode, sha, stage] = meta.split(" ");
      if (stage !== "0") throw Error("Resolve spec merge conflicts first.");
      if (!/^specs\/[^/]+\/(spec|handoff|tasks|roadmap)\.md$/.test(file))
        continue;
      if (
        !mode.startsWith("100") ||
        file.includes("\\") ||
        file.includes("/../")
      )
        throw Error("Invalid spec path " + file);
      const target = path.join(tmp, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, git("cat-file", "blob", sha));
    }
    const output = render(path.join(tmp, "specs"));
    const indexed = git("ls-files", "--stage", "--", master);
    if (indexed && !/^100\d+ \w+ 0\tHANDOFF.md\n$/.test(indexed))
      throw Error("Resolve HANDOFF.md index conflict.");
    const stagedText = indexed ? normalize(git("show", ":" + master)) : null;
    const disk = read(master);
    if (stagedText === output) return;
    let previous = null;
    try {
      previous = normalize(git("show", "HEAD:" + master));
    } catch {
      // The master may be new on this branch.
      if (
        git("rev-parse", "--revs-only", "HEAD").trim() &&
        git("ls-tree", "HEAD", "--", master)
      )
        throw Error("Unable to read prior HANDOFF.md");
    }
    if (stagedText !== previous || (disk !== stagedText && disk !== output))
      throw Error(
        "HANDOFF.md has conflicting edits. Preserve notes in spec records, then run npm run handoff:sync and stage HANDOFF.md.",
      );
    fs.writeFileSync(master, output);
    git("add", "--", master);
    console.log("Updated HANDOFF.md from staged specs.");
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
try {
  const cmd = process.argv[2];
  if (cmd === "install") install();
  else if (cmd === "impact" && process.argv[3]) impact(process.argv[3]);
  else if (cmd === "staged") staged();
  else if (cmd === "sync" || cmd === "check") {
    const expected = render("specs");
    if (read(master) !== expected) {
      if (cmd === "check")
        throw Error(
          "HANDOFF.md is stale. Run npm run handoff:sync and commit the result.",
        );
      fs.writeFileSync(master, expected);
      console.log("Updated HANDOFF.md");
    } else console.log("HANDOFF.md is current.");
  } else throw Error("Expected sync, check, install or staged.");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
