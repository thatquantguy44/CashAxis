import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import Papa from "papaparse";
const dir = "docs/model/";
const read = (path) => fs.readFileSync(dir + path, "utf8");
const hash = (file) =>
  createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const instance = JSON.parse(
  fs.readFileSync("specs/0008-model-documentation/evidence/instance.json"),
);
const csv = (file) =>
  Papa.parse(read(file), { header: true, skipEmptyLines: true }).data;
test("edition files, claim references, model hash and screenshot provenance", () => {
  assert.equal(hash("dist/index.html"), instance.sha256);
  const ledger = csv("claims.csv");
  const ids = new Set();
  for (const file of fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md") && f !== "README.md")) {
    const body = read(file);
    assert.ok(
      body.includes(instance.revision) && body.includes(instance.sha256),
    );
    assert.equal(read(file.replace(".md", ".pdf")).slice(0, 5), "%PDF-");
    for (const part of body.split("\n## ").slice(1)) {
      const key = part.match(/\*\*([WBVU]\d+) ·/)[1];
      assert.ok(!ids.has(key));
      ids.add(key);
      const entry = ledger.find((x) => x.id === key);
      assert.equal(entry.document, file);
      assert.equal(entry.section, part.split("\n")[0]);
      assert.equal(entry.model_commit, instance.revision);
    }
  }
  assert.equal(ids.size, ledger.length);
  assert.equal(new Set(ledger.map((x) => x.document)).size, 4);
  for (const row of csv("captures.csv")) {
    assert.ok(ids.has(row.steps));
    assert.equal(row.commit, instance.revision);
    assert.equal(hash(dir + "assets/" + row.asset), row.sha256);
    assert.ok(read("How-To.md").includes("assets/" + row.asset));
  }
});
test("detect a stale control and an altered synthetic number in disposable copies", () => {
  const text = read("How-To.md");
  const controls = fs.readFileSync("Research.jsx", "utf8");
  const label = controls.match(
    /<button onClick=\{\(\) => go\("grid"\)\}>([^<]+)</,
  )[1];
  const yieldText = instance.metrics.yield.target.toFixed(4);
  function check(s) {
    assert.ok(s.includes("**" + label + "**"), "changed label");
    assert.ok(s.includes("JSON value is " + yieldText + "."), "changed value");
  }
  check(text);
  assert.throws(
    () => check(text.replaceAll(label, "Obsolete action")),
    /changed label/,
  );
  assert.throws(
    () => check(text.replaceAll(yieldText, "9.9999")),
    /changed value/,
  );
});
