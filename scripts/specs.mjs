import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const files = ["spec.md", "tasks.md", "roadmap.md", "handoff.md"];
const valid = /^(?!0000-)\d{4}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const read = (root, dir, file) =>
  fs.readFileSync(path.join(root, dir, file), "utf8");
const headings = (s) => [...s.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
function requireThat(ok, msg) {
  if (!ok) throw new Error(msg);
}
function list(root) {
  const dirs = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((e) => !["_template", "README.md"].includes(e.name));
  const seen = new Set();
  for (const d of dirs) {
    requireThat(
      d.isDirectory() && valid.test(d.name),
      "Invalid spec folder " + d.name,
    );
    const id = d.name.slice(0, 4);
    requireThat(!seen.has(id), "Duplicate ID " + id);
    seen.add(id);
  }
  return dirs.map((d) => d.name);
}
export function create(root, name, title) {
  requireThat(
    valid.test(name || "") && title?.trim() && !/[\r\n]/.test(title),
    'Use NNNN-lowercase-slug "Title"',
  );
  const id = name.slice(0, 4);
  requireThat(!list(root).some((d) => d.startsWith(id)), "Duplicate ID " + id);
  const draft = files.map((f) =>
    read(root, "_template", f)
      .replaceAll("{{ID}}", id)
      .replaceAll("{{TITLE}}", () => title.trim()),
  );
  const dest = path.join(root, name);
  fs.mkdirSync(dest);
  try {
    files.forEach((f, i) =>
      fs.writeFileSync(path.join(dest, f), draft[i], { flag: "wx" }),
    );
  } catch (err) {
    fs.rmSync(dest, { recursive: true });
    throw err;
  }
}
const ids = (s, re) => [...s.matchAll(re)].map((m) => m[1]);
const section = (s, key) =>
  s.split("## " + key + "\n")[1]?.split("\n## ")[0] || "";
export function check(root) {
  const dirs = list(root);
  requireThat(dirs.includes("0001-initial-build"), "Missing initial build");
  for (const dir of dirs) {
    const docs = files.map((file) => {
      const prefix = dir + "/" + file + " ";
      const s = read(root, dir, file).replaceAll("\r", "");
      const template = read(root, "_template", file).replaceAll("\r", "");
      requireThat(
        s.startsWith("# " + dir.slice(0, 4) + " · "),
        prefix + "wrong ID",
      );
      requireThat(
        !/\{\{|\}\}|\b(?:TODO|TBD|FIXME)\b/.test(s),
        prefix + "unfinished prompt",
      );
      const keys = headings(template);
      requireThat(
        keys.length && JSON.stringify(headings(s)) === JSON.stringify(keys),
        prefix + "section titles or order differ from template",
      );
      for (const k of keys)
        requireThat(section(s, k).trim(), prefix + "empty section " + k);
      for (const other of files.filter((f) => f !== file))
        requireThat(
          s.includes("](" + other + ")"),
          prefix + "missing link to " + other,
        );
      return s;
    });
    const [spec, tasks, road, handoff] = docs;
    const groups = [
      ids(section(spec, "Requirements"), /^\|\s*(R\d{2,})\s*\|/gm),
      ids(section(spec, "Acceptance criteria"), /^\|\s*(AC\d{2,})\s*\|/gm),
      ids(section(tasks, "Work breakdown"), /^- \[[ xX]\] (T\d{2,})\b/gm),
      ids(section(road, "Milestones"), /^\|\s*(M\d+)\s*\|/gm),
    ];
    const trace = section(tasks, "Acceptance traceability");
    for (const [i, group] of groups.entries()) {
      requireThat(
        group.length && new Set(group).size === group.length,
        dir +
          " missing or duplicate " +
          ["requirement", "acceptance", "task", "milestone"][i] +
          " IDs",
      );
      for (const id of group) {
        const token = new RegExp("\\b" + id + "\\b");
        requireThat(
          token.test(i === 3 ? tasks : trace),
          dir + " unlinked " + id,
        );
        if (i === 0)
          requireThat(
            token.test(section(spec, "Acceptance criteria")),
            dir + " missing acceptance for " + id,
          );
        if (i === 1)
          requireThat(
            token.test(section(tasks, "Work breakdown")),
            dir + " missing task for " + id,
          );
        if (i === 2)
          requireThat(
            token.test(section(road, "Milestones")),
            dir + " missing milestone for " + id,
          );
      }
    }
    const known = new Set(groups.flat());
    for (const token of [
      ...(
        trace +
        "\n" +
        section(spec, "Acceptance criteria") +
        "\n" +
        section(road, "Milestones") +
        "\n" +
        section(tasks, "Work breakdown") +
        "\n" +
        section(handoff, "Current state and next action")
      ).matchAll(/\b(?:AC|T|R|M)\d+\b/g),
    ])
      requireThat(known.has(token[0]), dir + " unknown ID " + token[0]);
  }
  return dirs.length;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const [, , action, name, ...words] = process.argv;
    if (action === "new") {
      create("specs", name, words.join(" "));
      console.log(
        "Created specs/" +
          name +
          " • replace prompts before running spec:check",
      );
    } else if (action === "check")
      console.log("Validated spec packages:", check("specs"));
    else throw Error("Expected new or check");
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  }
}
