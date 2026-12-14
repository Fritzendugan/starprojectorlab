# Lantern Bench · offline replay

Unzip and enter `lantern/`. Use Python 3.10 or newer without `-O`. No package installation, network, models, Dropbox, hosted credentials or live tools required.

```sh
python3 test_bench.py
python3 replay.py
python3 replay.py swire plain
python3 replay.py dsfit dead
```

For the other side of the archive comparison, run `python3 replay.py swire sensitive`. `python3 audit.py` checks for preventable mistakes using only what a client could already have seen in the tool results. This diagnostic was designed *after* seeing the jobs; it never changes a score. On Windows use UTF-8 mode (`py -3 -X utf8 replay.py` and likewise for other commands).

The first command exercises the world, including bad answers and a deliberately corrupted copy. The second checks the bundle manifest and reconstructs all main runs. The last two print the conversation actions behind a good archive and an unnecessary change. Use `python` or `py -3` on Windows. Replay is deterministic **grading of recorded outputs**, not rerunning the model. It checks message hashes before each recorded turn, executes the stored calls against a fresh state, compares the results and verifies final scores. It trusts the capture's termination label for non-final turns. Actual inference requires a separate engine or provider.

- Read `REPORT.md` first. `tasks.csv` is the per-case table. `strict` is the primary grade. `semantic` is an advisory alternate-key/count check only. `verified` flags the sandbox readback for queue and archive, not overall correctness. Blank grades are style samples. `pp` / `tg` in this table are seconds. Raw per-turn `pp` / `tg` are milliseconds.
- `effects.csv` excludes style, arithmetic, probes and startup. `cache.csv` is the five-token edit test; `knee.csv` is the equal-target boundary test. `grid.csv` is a separate speed screen. `native.csv` uses the llama.cpp chat endpoint, not the shared strict transport. The latter three tests have summaries, not portable conversation traces.
- In `traces/`: ds / hq = hosted DeepSeek / Qwen. llama / strata = stock test prompts through raw local engines. lbrace / sbrace = opening brace. dsfit / hqfit / lfit / sfit = more explicit contracts. lwire / swire = explicit contracts plus a stable history renderer and a two-character JSON prefix. Each file holds six graded cases plus one style case. An in-memory tool result is an observation, not an instruction.
- `workshop.py` contains prompts, tool world, state, grader and agent loop. `contract.py` and `wire.py` expose the revised messages and renderer; import them, don't run them (their main blocks require the lab's separate hardware harness). `weights-check.json` contains element counts, shapes, sample byte hashes, offsets and comparisons, not model weights. The replay does not authenticate a remote provider's precision.

The real conversation, raw API envelopes, hardware service logs, server launcher and any account-specific information are omitted. All board data in this package is fictional.

## Running the benchmark with another backend

`python3 portable_run.py --check` runs the original agent loop against recorded local continuations. It checks the stopping logic, tool responses, conversation hashes, scores and the revised string-prefix invariant without calling a model. The traces contain input token digests, not full token arrays. To run new inference, import `run_case` from `portable_run` and call `log = run_case('plain', complete, 'wire')`. The function `complete(raw_text, cap)` is **your** decoder callback: pass the already formatted text to a raw completion engine once, preserve special tokens, sample greedily with no repetition penalty, stop at the first end marker, exclude that marker, and return only the new text. Do not add a chat template or repeat the assistant prefix. Call each case serially in `workshop.CASES` order; the last log entry contains the score (`bad` empty means pass except for ungraded `voice`). The four styles are `base`, `brace`, `fit` and `wire`. Keep new records outside the signed-off replay directory. For comparisons, capture each engine's actual token-ID digest (`workshop.H(workshop.J(ids))`), weights provenance and server settings separately. A prompt-text hash on its own cannot prove token identity.

## Testing identical histories

`python3 paired_inputs.py` re-creates the 51 distinct inputs at which the revised local engines saw the same history (including the voice probe). It reports which decisions differed and tests rejection of swapped IDs. For new one-step inference, import `frozen` and `validated_ids` from `paired_inputs`. Iterate `for item in frozen():` and run `ids = validated_ids(item, encode)` where `encode(text)` returns the engine's actual input token IDs, parsing special tokens. Give the model **only** those IDs; other keys contain recorded answers. Decode the next turn with the same settings and prepend `wire.opening` once to the continuation. Record whether the next tool, argument, evidence and fields agree, not just byte equality. This fixed set is diagnostic, not held-out, and was selected by where our two existing engines still agreed on the history. Run free trajectories on new worlds separately for task quality. The included checks do not execute BF16 inference. `token-audit.json` records two lab-only checks: matching BF16/UD tokenizer metadata on the frozen prompts and the change in prefix continuity when only the brace renderer’s history wrapper is restored. The portable command checks the recorded digests and counts, not the original GGUF bytes. No third-party tokenizer code or GGUF headers are included.
