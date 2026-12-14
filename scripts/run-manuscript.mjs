#!/usr/bin/env node
// Thin wrapper that invokes the Python manuscript builder.
// If Python is not installed it prints a friendly warning and exits cleanly.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const script = join(__dirname, "build_manuscript.py");

function findPython() {
  for (const cmd of ["python3", "python"]) {
    try {
      execFileSync(cmd, ["--version"], { stdio: "pipe" });
      return cmd;
    } catch { /* not found, try next */ }
  }
  return null;
}

const py = findPython();
if (!py) {
  console.warn("");
  console.warn("[WARNING] Python is not installed or not in PATH.");
  console.warn("  Manuscript export requires Python 3 and the python-docx package.");
  console.warn("  Install Python from https://www.python.org/downloads/");
  console.warn("  Then run:  pip install -r scripts/requirements-manuscript.txt");
  console.warn("");
  process.exit(1);
}

// A project (layout 2): the book is the one chosen with --book <folder or uid>, or the only book listed in project.md.
let rest = process.argv.slice(2);
let wanted;
const flag = rest.indexOf("--book");
if (flag >= 0) {
  wanted = rest[flag + 1];
  rest = rest.filter((_, index) => index !== flag && index !== flag + 1);
}
const manifest = existsSync("project.md") ? readFileSync("project.md", "utf8") : "";
const books = [...manifest.matchAll(/uid:\s*(bk-[0-9a-z]+)\W+folder:\s*(book_\d+)/g)].map((match) => ({ uid: match[1], folder: match[2] }));
const book = wanted ? books.find((entry) => entry.uid === wanted || entry.folder === wanted.replace(/^books[\\/]/, '')) : books.length === 1 ? books[0] : undefined;
if (!book) {
  console.error(books.length === 0 ? "No book found in project.md." : `${wanted ? `No book ${wanted}.` : "The project has several books: choose one with --book <folder>."} Books: ${books.map((entry) => entry.folder).join(", ")}`);
  process.exit(1);
}

// Forward remaining CLI args to the Python script.
const args = [script, "--book-root", `books/${book.folder}`, "--config", `books/${book.folder}/manuscript.yaml`, ...rest];
try {
  execFileSync(py, args, { stdio: "inherit" });
} catch (err) {
  process.exit(err.status ?? 1);
}
