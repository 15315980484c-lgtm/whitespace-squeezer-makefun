// Whitespace squeezer: one pass over the input bytes, compacting in place.
// Only space (32) and tab (9) are blanks; only LF (10) ends a line.
// Every other byte (BOM, VT, FF, NBSP, unicode spaces, ...) is content
// and is preserved exactly. Output is never longer than input, so the
// write cursor never passes the read cursor and no second buffer is needed.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const name = readdirSync(inDir)[0];
const b = readFileSync(inDir + "/" + name);
const n = b.length;

let w = 0; // write cursor
let pending = false; // a blank run after content: owes one space if more content follows on this line
let lineStart = true; // no content yet on this line: blanks are dropped

// One tight byte loop. Benchmarked against stretch-copying variants
// (copyWithin word stretches, blank-run skipping, class tables): the plain
// loop won on aggregate across mixed/short-word/tab/table/blank-line inputs,
// losing only on clean and very-long-word text. Every UTF-8 lead and
// continuation byte is >= 128, and VT/FF/BOM bytes are ordinary content,
// so only 32, 9 and 10 need special handling.
for (let i = 0; i < n; i++) {
  const c = b[i];
  if (c === 32 || c === 9) {
    if (!lineStart) pending = true;
  } else if (c === 10) {
    pending = false;
    b[w++] = 10;
    lineStart = true;
  } else {
    if (pending) { b[w++] = 32; pending = false; }
    b[w++] = c;
    lineStart = false;
  }
}
// A pending run at EOF is trailing blanks: dropped. No LF is added.
writeFileSync(outDir + "/" + (name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out"), b.subarray(0, w));
