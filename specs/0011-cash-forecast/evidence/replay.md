# Browser capture cross-check

Run from a checkout containing Spec 0011 with the model files at the reference revision and dependencies installed. Stop on any assertion failure. This checks the captured values using the Node model. The browser walkthrough separately verifies labels and exports.

```sh
node --input-type=module <<'NODE'
import fs from "node:fs"
import crypto from "node:crypto"
import assert from "node:assert/strict"
import highs from "highs"
import {forecast, demo, initial, prepare, solve} from "./engine.mjs"
import {frontier, sensitivity} from "./research.mjs"
const e = JSON.parse(fs.readFileSync("specs/0011-cash-forecast/evidence/instance.json"))
assert.equal(crypto.createHash("sha256").update(fs.readFileSync("dist/index.html")).digest("hex"),e.sha256)
const data = prepare(demo()), h = await highs()
const c = {...initial,date:data.dates.at(-1)}
assert.deepEqual(c,e.config)
const r = solve(h,data,c)
const near = (a,b) => assert.ok(Math.abs(a-b)<=1e-6, a+" differs from "+b)
near(r.objective,e.objective)
for (const [key,values] of Object.entries(e.metrics))
  for (const [field,n] of Object.entries(values)) near(r.metrics[key][field],n)
for (const row of r.rows)
  near(row.weight,e.positions.find(p=>p.fund===row.fund)?.weight??0)
const grid = frontier(h,data,c,e.grid)
assert.equal(grid.length,e.points.length)
function compare(actual,expected) {
  for (const [key,v] of Object.entries(expected))
    if (typeof v==="number") near(actual[key],v)
    else assert.equal(actual[key],v)
}
grid.forEach((point,i)=>compare(point,e.points[i]))
compare(sensitivity(h,data,r,e.check.id,e.check.bump),e.check)
assert.deepEqual(JSON.parse(JSON.stringify(forecast(h,r,e.forecast.inputs).days)),e.forecast.days)
console.log("Reference metrics, weights, grid and daily shock match")
NODE
```
