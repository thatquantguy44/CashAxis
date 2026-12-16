// Run independent browser checks and retain each failure in the log.
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const python =
  process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
const checks = ["qa_ui", "qa_exports", "qa_offline"];
if (process.argv.includes("--portfolio"))
  checks.push("qa_trading", "qa_research", "qa_workflows", "qa_forecast");
function run(name) {
  return new Promise((resolve) => {
    const proc = spawn(python, ["-B", "scripts/" + name + ".py"], {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let log = "";
    for (const stream of [proc.stdout, proc.stderr]) {
      stream.setEncoding("utf8");
      stream.on("data", (chunk) => (log += chunk));
    }
    proc.on("error", (error) => (log += error.message));
    proc.on("close", (code) => {
      console.log(`\n${name} — ${code === 0 ? "PASS" : "FAIL"}\n${log}`);
      resolve(code === 0);
    });
  });
}
const outcomes = await Promise.all(checks.map(run));
if (!outcomes.every(Boolean)) process.exitCode = 1;
