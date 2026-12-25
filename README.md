# Whitespace Squeezer — fastest Node 22 normalizer

[![make.fun · u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/15315980484c-lgtm/whitespace-squeezer-makefun/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36/15315980484c-lgtm/whitespace-squeezer-makefun/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-whitespace-squeezer-fastest-3c064f36)

Squeezes every run of spaces/tabs inside a line to one space, trims blanks at
line starts and ends, and preserves everything else byte for byte: LF count
and empty lines, a missing final LF, BOM, VT/FF, NBSP and other Unicode
spaces, and all non-ASCII bytes. An empty input produces an empty output.

## How it works

`main.ts` (Node 22, standard library only) reads the single file in
`$MAKEFUN_INPUT_DIR` (default `/input`) and writes the same id with a `.out`
suffix to `$MAKEFUN_OUTPUT_DIR` (default `/output`).

The normalizer is a single pass over the raw bytes, compacting **in place**
in the input buffer — the output is never longer than the input, so no second
buffer is allocated and the write cursor never passes the read cursor:

- One tight loop over the bytes; only space (32), tab (9) and LF (10) are
  special. Every UTF-8 lead/continuation byte is ≥ 128 and VT/FF/BOM bytes
  are ordinary content, so nothing else needs decoding or classification.
  This plain loop was benchmarked against stretch-copying variants
  (`copyWithin` word stretches, blank-run skipping, byte-class tables) and
  won on aggregate across mixed, short-word, tab-separated, table,
  blank-line, code, clean and long-word inputs.
- A blank run (space/tab, any mixture, any length — linear, never quadratic)
  is remembered as one pending space, emitted only if more content follows
  on the same line. That single state bit handles interior squeezing,
  leading/trailing trim, blank-only lines, and EOF with no LF.
- LF is copied and resets the line state; other control bytes (VT, FF) are
  ordinary content and are never trimmed.

No decoding, no regex, no per-line or per-word allocation.

## Tests

```sh
node test.mjs
```

Covers empty input, BOM, blank lines, tabs and mixed runs, no trailing LF,
no CR introduction, Unicode byte preservation, 200,000-blank runs, and a
seeded fuzz comparison against a slow reference implementation.

## License

MIT — see [LICENSE](LICENSE).
