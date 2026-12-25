// Edge-case tests: run main.ts against temp /input-style dirs, compare bytes.
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
let pass = 0, fail = 0;

function run(input) {
  const root = mkdtempSync(join(tmpdir(), "squeeze-"));
  const inDir = join(root, "in"), outDir = join(root, "out");
  mkdirSync(inDir); mkdirSync(outDir);
  writeFileSync(join(inDir, "case.in"), input);
  execFileSync(process.execPath, [join(here, "main.ts")], {
    env: { ...process.env, MAKEFUN_INPUT_DIR: inDir, MAKEFUN_OUTPUT_DIR: outDir },
  });
  return readFileSync(join(outDir, "case.out"));
}

function check(name, input, expected) {
  const got = run(Buffer.isBuffer(input) ? input : Buffer.from(input, "utf8"));
  const want = Buffer.isBuffer(expected) ? expected : Buffer.from(expected, "utf8");
  if (got.equals(want)) { pass++; console.log("ok  ", name); }
  else {
    fail++;
    console.log("FAIL", name, "\n  got ", JSON.stringify(got.toString("utf8")), got,
      "\n  want", JSON.stringify(want.toString("utf8")), want);
  }
}

check("empty file", "", "");
check("only blanks, no LF", "  \t \t", "");
check("only blank lines", " \t\n\n  \n", "\n\n\n");
check("basic squeeze+trim", "  hello \t  world  \n", "hello world\n");
check("single tab between words", "a\tb", "a b");
check("mixed run", "a \t \t b", "a b");
check("no trailing LF, trailing blanks", "abc   \t", "abc");
check("leading blanks first line", "\t  abc", "abc");
check("blank lines kept (both)", "a\n\n\nx", "a\n\n\nx");
check("blank-only line between", "a\n  \t \nb\n", "a\n\nb\n");
check("ends with several LF", "a\n\n\n", "a\n\n\n");
check("clean text unchanged", "one two three\nfour five\n", "one two three\nfour five\n");
check("quoted blanks squeezed", '"  a  "', '" a "');
check("written-out backslash-t untouched", "a\\tb  c", "a\\tb c");
check("long run", "a" + " ".repeat(200000) + "b", "a b");
check("long mixed run at line start", " \t".repeat(100000) + "b\n", "b\n");

// BOM is content: preserved, and a space after it is an interior run.
check("BOM preserved", "\uFEFF  hello \t world", "\uFEFF hello world");
check("BOM alone on line", "\uFEFF\n", "\uFEFF\n");
// VT / FF are content, not blanks.
check("VT/FF preserved", " \u000B \u000C ", "\u000B \u000C");
// NBSP and unicode spaces are content; blanks beside them squeeze, not trim.
check("NBSP preserved", " \u00A0  x \u00A0 ", "\u00A0 x \u00A0");
check("unicode spaces preserved", "a \u3000\u2003 b", "a \u3000\u2003 b");
// U+2028/U+2029/U+0085 are not line ends.
check("U+2028 not line end", "a  \u2028  b", "a \u2028 b");
check("U+0085 not line end", " \u0085 ", "\u0085");
// Accented / CJK / emoji bytes preserved (à contains byte 0xA0 in UTF-8).
check("unicode bytes preserved", "  café \t 北京 \t 😀  \n", "café 北京 😀\n");
// No CR is ever introduced.
const out = run(Buffer.from("a  b\nc\td\n"));
if (!out.includes(13)) { pass++; console.log("ok   no CR introduced"); }
else { fail++; console.log("FAIL CR introduced"); }

// Random fuzz vs a slow reference implementation.
function reference(buf) {
  return Buffer.from(buf.toString("utf8").split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").replace(/^ | $/g, "")).join("\n"), "utf8");
}
let seed = 123456789;
const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const alphabet = ["a", "bb", " ", "\t", "  ", "\n", "é", "\u00A0", "\uFEFF", "\u000B", "中", "😀", "\u2028"];
let fuzzOk = true;
for (let t = 0; t < 60; t++) {
  let s = "";
  const len = Math.floor(rnd() * 400);
  for (let k = 0; k < len; k++) s += alphabet[Math.floor(rnd() * alphabet.length)];
  const input = Buffer.from(s, "utf8");
  if (!run(input).equals(reference(input))) { fuzzOk = false; console.log("FAIL fuzz", JSON.stringify(s)); break; }
}
if (fuzzOk) { pass++; console.log("ok   fuzz vs reference (60 cases)"); } else fail++;

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
