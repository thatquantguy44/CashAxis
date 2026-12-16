import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { create, check } from "./specs.mjs";
function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "cashaxis-spec-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const name of ["_template", "0001-initial-build"])
    fs.cpSync(path.join("specs", name), path.join(root, name), {
      recursive: true,
    });
  return root;
}
test("generator produces a linked package and incomplete prompts fail", (t) => {
  const root = fixture(t),
    name = "0002-test-change";
  create(root, name, "Test change");
  const dir = path.join(root, name);
  assert.deepEqual(fs.readdirSync(dir).sort(), [
    "handoff.md",
    "roadmap.md",
    "spec.md",
    "tasks.md",
  ]);
  assert.throws(() => check(root), /unfinished prompt/);
  for (const f of fs.readdirSync(dir)) {
    const file = path.join(dir, f);
    const text = fs.readFileSync(file, "utf8");
    assert.ok(text.startsWith("# 0002 · Test change"));
    fs.writeFileSync(file, text.replaceAll(/\{\{.*?\}\}/g, "Example content"));
  }
  assert.equal(check(root), 2);
});
test("duplicate numbers and path traversal are rejected", (t) => {
  const root = fixture(t);
  for (const bad of [
    "0001-another",
    "0000-zero",
    "../outside",
    "0003-../outside",
  ])
    assert.throws(() => create(root, bad, "Change"));
});
test("a missing handoff fails validation", (t) => {
  const root = fixture(t);
  fs.unlinkSync(path.join(root, "0001-initial-build", "handoff.md"));
  assert.throws(() => check(root), /handoff.md/);
});
test("section drift, broken links and unknown references fail validation", (t) => {
  const root = fixture(t),
    file = path.join(root, "0001-initial-build", "tasks.md");
  const original = fs.readFileSync(file, "utf8");
  for (const [from, to] of [
    ["## Delivery state", "## Wrong"],
    ["(spec.md)", "(missing.md)"],
    ["T01 ·", "T99999 ·"],
  ]) {
    assert.ok(original.includes(from));
    fs.writeFileSync(file, original.replace(from, to));
    assert.throws(() => check(root));
  }
});
