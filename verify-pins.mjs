import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const git = (...args) => execFileSync("git", args, {encoding:"utf8"}).trim();
const dependencies = {
  "agent-skills": ["test-driven-development", "code-review-and-quality"],
  "elephant-goldfish-model": ["egm-draft", "egm-review"],
};
for (const [name, skills] of Object.entries(dependencies)) {
  const dir = "vendor/" + name;
  const [mode, sha] = git("ls-files", "--stage", "--", dir).split(" ");
  if (mode !== "160000" || !existsSync(dir + "/.git"))
    throw Error("Initialize " + dir + " with git submodule update --init --recursive");
  if (git("-C", dir, "rev-parse", "HEAD") !== sha || git("-C", dir, "status", "--porcelain", "--untracked-files=no"))
    throw Error("Revision mismatch or modified tracked files in " + dir);
  for (const skill of skills) {
    const path = dir + "/skills/" + skill + "/SKILL.md";
    if (!existsSync(path)) throw Error("Missing " + path);
  }
  console.log(name, sha);
}
