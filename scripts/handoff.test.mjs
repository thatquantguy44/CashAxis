import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cashaxis-hook-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of [
    "scripts",
    ".githooks",
    "specs/_template",
    "specs/0001-initial-build",
  ])
    fs.cpSync(dir, path.join(root, dir), { recursive: true });
  const env = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: os.devNull,
  };
  for (const k of [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_PREFIX",
    "GIT_COMMON_DIR",
  ])
    delete env[k];
  const run = (cmd, ...args) =>
    execFileSync(cmd, args, {
      cwd: root,
      env,
      encoding: "utf8",
      stdio: "pipe",
    });
  const git = (...args) => run("git", ...args);
  const cli = (cmd) => run(process.execPath, "scripts/handoff.mjs", cmd);
  const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
  const write = (f, s) => fs.writeFileSync(path.join(root, f), s);
  git("init", "-b", "main");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  const tasks = "specs/0001-initial-build/tasks.md";
  // Keep the fixtures independent of the real acceptance status.
  write(
    tasks,
    read(tasks).replace(
      /^- \[[xX ]\] (T\d+)(?: \[P\d\])?(?: \[blocked\])? /gm,
      (_, id) =>
        "- [" +
        ({ T07: " ", T08: " ", T09: " ", T10: " " }[id] || "x") +
        "] " +
        id +
        ({ T07: " [P1]", T08: " [P0]", T09: "", T10: " [P0] [blocked]" }[id] ||
          "") +
        " ",
    ),
  );
  return { root, git, cli, read, write, tasks };
}
const master = "HANDOFF.md";
test("ranked queue, blocked work, default rank, multiple specs and closure", (t) => {
  const { root, read, write, cli, tasks } = fixture(t);
  fs.cpSync(
    path.join(root, "specs/0001-initial-build"),
    path.join(root, "specs/0002-copy"),
    { recursive: true },
  );
  for (const f of ["spec", "tasks", "handoff", "roadmap"]) {
    const p = "specs/0002-copy/" + f + ".md";
    write(p, read(p).replace(/^# 0001/, "# 0002"));
  }
  cli("sync");
  const s = read(master);
  const ranked = [
    "0001/T08",
    "0002/T08",
    "0001/T07",
    "0001/T09",
    "## Blocked",
    "0001/T10",
  ];
  for (let i = 0; i < ranked.length; i++) {
    assert.ok(s.includes(ranked[i]));
    if (i) assert.ok(s.indexOf(ranked[i]) > s.indexOf(ranked[i - 1]));
  }
  assert.ok(!s.includes("0001/T01"));
  assert.match(s, /specs\/0002-copy\/handoff.md/);
  for (const p of [tasks, "specs/0002-copy/tasks.md"])
    write(p, read(p).replaceAll("- [ ]", "- [x]"));
  cli("sync");
  assert.match(read(master), /No open tasks/);
  assert.doesNotMatch(read(master), /0001\/T08/);
});
test("drift, idempotence and invalid priority", (t) => {
  const { cli, read, write, tasks } = fixture(t);
  cli("sync");
  const before = read(master);
  cli("sync");
  assert.equal(read(master), before);
  cli("check");
  write(tasks, read(tasks).replace("[P0]", "[P3]"));
  assert.throws(() => cli("check"), /stale/);
  write(tasks, read(tasks).replace("[P3]", "[P9]"));
  assert.throws(() => cli("sync"), /priority/);
  assert.equal(read(master), before);
});
test("real commit uses only staged records and protects manual edits", (t) => {
  const { git, cli, read, write, tasks } = fixture(t);
  cli("install");
  cli("install");
  git("add", ".");
  git("commit", "-m", "Initial");
  write(tasks, read(tasks).replace("T07 [P1]", "T07 [P0] · Staged marker"));
  git("add", tasks);
  write(tasks, read(tasks).replace("Staged marker", "Unstaged marker"));
  git("commit", "-m", "Priority");
  const committed = git("show", "HEAD:HANDOFF.md");
  assert.match(committed, /Staged marker/);
  assert.doesNotMatch(committed, /Unstaged marker/);
  assert.match(read(tasks), /Unstaged marker/);
  write(master, committed + "Personal note\n");
  git("add", tasks);
  assert.throws(() => git("commit", "-m", "Conflict"), /HANDOFF.md/);
  assert.match(read(master), /Personal note/);
  git("add", master);
  assert.throws(() => git("commit", "-m", "Staged conflict"), /HANDOFF.md/);
});
test("custom hook paths are preserved", (t) => {
  const { cli, git } = fixture(t);
  git("config", "core.hooksPath", "custom");
  assert.throws(() => cli("install"), /custom/);
  assert.equal(git("config", "--get", "core.hooksPath").trim(), "custom");
});
test("evidence changes refresh the fingerprint and all-blocked queues have no next task", (t) => {
  const { read, write, cli, tasks } = fixture(t);
  write(
    tasks,
    read(tasks).replace(
      /^- \[ \] (T\d+) (?:\[P\d\] )?(?:\[blocked\] )?/gm,
      "- [ ] $1 [blocked] ",
    ),
  );
  cli("sync");
  const first = read(master);
  assert.match(first, /All open tasks are blocked/);
  const file = "specs/0001-initial-build/handoff.md";
  write(file, read(file) + "\nEvidence updated.\n");
  assert.throws(() => cli("check"), /stale/);
  cli("sync");
  assert.notEqual(first, read(master));
});

test("publication impact uses staged evidence and supports branch comparisons", (t) => {
  const { root, git, cli, write, read } = fixture(t);
  const path = "specs/0001-initial-build/handoff.md";
  cli("sync");
  git("add", ".");
  git("commit", "-m", "baseline");
  write("engine.mjs", "export const limit = 42;");
  git("add", "engine.mjs");
  const reason =
    "\nPublication impact — None — Internal refactor preserves all documented behavior.\n";
  write(path, read(path) + reason);
  assert.throws(() => cli("staged"), /Publication impact/);
  git("add", path);
  cli("staged");
  git("commit", "-m", "record review");
  git("rm", "engine.mjs");
  assert.throws(() => cli("staged"), /Publication impact/);
  git("commit", "-m", "simulate bypass");
  assert.throws(() => runImpact("HEAD~"), /Publication impact/);
  runImpact("HEAD~2");
  function runImpact(base) {
    execFileSync(process.execPath, ["scripts/handoff.mjs", "impact", base], {
      cwd: root,
      stdio: "pipe",
    });
  }
});

test("fixture changes require a decision in the correct handoff section", (t) => {
  const { root, git, cli, write, read } = fixture(t);
  cli("sync");
  git("add", ".");
  git("commit", "-m", "baseline");
  const file = "specs/0001-initial-build/handoff.md";
  const original = read(file);
  const review =
    "Publication impact — Validation Report — Replace synthetic capture and review tolerances.\n";
  for (const name of [
    "scripts/qa_fixture.py",
    "specs/0001-initial-build/instance.json",
  ]) {
    write(name, "{}\n");
    git("add", name);
    assert.throws(() => cli("staged"), /Publication impact/);
    git("reset", "--", name);
  }
  git("add", "scripts/qa_fixture.py");
  write(
    file,
    original.replace(
      "## Environment and ownership",
      review + "\n## Environment and ownership",
    ),
  );
  git("add", file);
  assert.throws(() => cli("staged"), /Publication impact/);
  write(file, original + "\n" + review);
  git("add", file);
  cli("staged");
});
