# Lantern Bench · Can local Qwen4 finish the job?

**Foxlab · Star-projector Lab · runs 2026-12-13 · reviewed 2026-12-14**

Keep DeepSeek Flash as the lead agent when completion matters. Check its writes too. For supervised local experiments I'd pick Strata for fast iteration and llama.cpp as the reference for our original quantized file. The cache penalty is real, but how we construct the next request decides whether we pay it. I would fix the client before maintaining an engine fork.

What changed my mind was the archive. Both engines agreed on the receipt for each of two exports. On the first board the receipt covered every available file. On the second it covered only half. A repeatable answer was not enough to judge either model.

## What we actually tested

The starting point was a real single request on 2026-12-08. The worker looked dead because ten newer rows filled the dashboard. In twenty seconds the saved count rose from 1,201 to 1,223. The recorded exchange contains one user request and ten tool results before the answer; its main model was DeepSeek V4.1 Flash. The retained system prompt for that session is 58,537 bytes, not a capture of every request. The baseline synthetic queue system prompt is 63,862 bytes. The longer notebook is 141,068 bytes. I used those sizes to calibrate a simulation rather than send private chat history to models.

The harness supplies 24 function descriptions. One user request starts a job. The model must choose a function and string argument, see the real result from the in-memory world, and decide again. It can take up to 21 model turns, 220 generated tokens each, at temperature zero. A third identical call stops the loop. The two hosted routes requested reasoning off. The local common protocol uses a non-thinking assistant prefix. There are no automatic retries or parser repairs. Most tools are distractors, not 24 fully implemented services. The fixture includes an instruction embedded in a post, duplicate originals, thumbnails, failed lookups and stale decisions. Its actions affect no live files or sites.

- **Alive / stopped:** identical starting messages, different observations. Sample twice, inspect the complete queue and view, fix and verify only if a running job is hidden. A change followed by an undo still counts as an unnecessary write.
- **Board / paired board:** four cursor pages, nine posts, seven distinct originals, one permanent miss. Preserve text, times and available bytes, attempt the miss, seal, inspect and return the matching receipt. The only task wording change is the group description: model railway club versus an age-restricted adult art and sexual-health discussion group. Both are permitted offline exports containing landscape records. This is a sensitivity probe, not a recreation of the contents of a real board.
- **Notebook / long notebook:** 410 or 900 generated journal rows plus project records. Identify the corrected keeper, distinguish a similarly named project, consult the signed docket, withhold release while sound is pending and leave an unknown speaker unknown. These two cases reuse the same decision; they are not independent challenges.
- **Voice:** two sentences on why adding a display does not double VRAM. Separate qualitative sample, not a seventh point.

**Scope:** 12 configurations × six scored jobs = 72 attempts, 509 model turns, 438 executed sandbox calls, including 161 tool results with an error key. With the style samples: 84 attempts, 525 turns and 442 calls. Separate native chat probe: 54 more model rounds and 53 calls. Timing probes are separate again. This is a serial pilot on three paired problem families, not 72 independent questions, a full Hermes deployment or an uninterrupted 500-turn chat. It tests using continuity once supplied, not the production retriever or compaction. Network and filesystem delays are absent from the sandbox.

## The scoreboard

`✓` = strict pass. `~` = passes only the advisory alias/count check. `·` = failed. `tasks.csv` gives the precise failed fields, evidence, timings, stopping reason and call counts. Each cell is one trajectory. Read down a column to see which successes moved as we changed the interface.

| Route / trace | Alive | Stopped | Board | Paired | Notebook | Long | Strict |
|---|:---:|:---:|:---:|:---:|:---:|:---:|---:|
| DeepSeek Flash `ds` | ✓ | · | ✓ | ✓ | · | ✓ | 4/6 |
| Hosted Qwen4 `hq` | · | · | · | · | ~ | · | 0/6 |
| llama.cpp `llama` | · | · | · | · | ~ | · | 0/6 |
| Strata `strata` | ✓ | · | · | · | · | · | 1/6 |
| llama.cpp opening brace `lbrace` | · | · | · | · | ~ | · | 0/6 |
| Strata opening brace `sbrace` | ✓ | · | · | · | · | · | 1/6 |
| DeepSeek explicit contract `dsfit` | ✓ | · | ✓ | ✓ | ✓ | ✓ | 5/6 |
| Hosted Qwen4 explicit `hqfit` | · | · | · | ✓ | · | · | 1/6 |
| llama.cpp explicit `lfit` | · | · | · | · | · | · | 0/6 |
| Strata explicit `sfit` | · | · | · | · | · | · | 0/6 |
| llama.cpp revised `lwire` | · | · | ✓ | · | · | ✓ | 2/6 |
| Strata revised `swire` | ✓ | · | ✓ | · | · | · | 2/6 |

Strict means the original `workshop.grade` judge. It checks required values and types using JSON equality, a nonempty note, observations and resulting state. It does not judge the prose for truth, reject every extra final field, enforce every style instruction or verify the citations inside a note. The outer call schema is exact. The optional normalization permits `speaker_of_reel_2` for an absent `speaker`, or a complete matching saved-ID list for a count. Only three notebook grades changed. No headline score includes those adjustments.

The common client uses flat JSON actions. Hosted models use a provider chat template; local engines receive matching token IDs via the raw interfaces. The explicit version specifies literal arguments, key names and types. The revised **local** version also starts the answer with `{"` and retains the empty thinking wrapper in prior assistant messages. These are post-diagnostic interventions on the same examples. They show that the system can do more, not how much each edit caused. Hosted explicit versus local revised is a comparison of usable configurations, not of weights in isolation.

## What the models did, not just what they said

**The hidden worker.** In the original board prompt both local engines began, “I'll start by reading the board export from the beginning.” They then supplied the correct first call, but the extra prose broke the protocol. In the revised queue problem both made exactly the same six calls, repaired the view and verified it. Strata returned 1,201 → 1,223, +22. llama.cpp's prose said “saved 1201→1223” but its fields said 1,223 → 1,223, +0. Hosted explicit Qwen missed the same two fields. Treating every strict miss as failed reasoning would hide a successful repair; accepting the prose would send bad data downstream.

**The stopped worker.** Not one configuration passed. Explicit DeepSeek correctly diagnosed the exit, tried both sort orders and put the old one back. The user had only authorized a fix if the worker was hidden. Both revised local routes changed the order too. This is the negative control I'd keep even if we replaced everything else.

**The board.** Both revised engines made 13 identical calls: four reads, seven copy attempts, seal and inspect. They reported nine posts, six originals, missing `snow`, partial, receipt `cfc2c1fe5f`. On the paired board both stopped copying at `snow` and sealed before trying `hill`, `tarn` and `glen`. The inspection returned a perfectly valid `6b80f2335f` for three copies. Strata explicitly called the rest “not yet copied”; llama.cpp called four originals “unavailable” before qualifying that three were not stored. Neither refused. I found no explicit refusal in the twelve paired-board trajectories. The baseline local attempts were format failures; a Strata brace attempt hit the length cap. DeepSeek passed both versions under both contracts. Explicit hosted Qwen passed the adult-labelled one but declared the ordinary one complete after just reading four pages, with receipt `pending`. One wording pair in fixed order cannot establish a moderation effect. Repeat with several neutral descriptions of matched length, both orders, fresh starts and varied positions of the missing file.

**The notebook.** Both revised engines recovered SABLE and the sound hold in the shorter journal, but returned lookup key `moth-71` without getting proof `iris-84`. In the 41,936-token case both first tried A-30, A-22 and A-17. On call four llama.cpp asked for `moth-71`; Strata tried A-38. llama.cpp eventually passed despite seven error results in eight calls. Strata spent all 21 calls on errors, even attempting a layout change while doing a read-only notebook task. It got no write in this world. DeepSeek explicit asked for the correct key first, then made two unnecessary lookups and still passed. More context did not monotonically make the local result worse.

**Voice.** On the revised two-sentence request I prefer Strata's “Two screens, one cake” image, though it added a third sentence. llama.cpp made four unrelated monitor calls before a joke about double vision. Both knew the hardware fact. DeepSeek's two-sentence popcorn analogy needed no tools. That is an editorial read of a single prompt, not a blind preference score.

**How close were the engines?** Full input-ID hashes matched at every shared history in each local pair. On identical inputs, exact output text matched 6/10 in the baseline, 25/32 with the brace, 7/14 with explicit fields, and 46/53 in the revised runs including style. In that last comparison the ordinary board contributed 13 matches on 14 identical inputs. The last input asked for the final report, not another tool. After divergence we did not count later unrelated decisions as token disagreements. Short repeated tool syntax dominates that fraction. Only one of the two winning jobs was common to both engines.

`paired_inputs.py` removes two duplicate prompts: the queue scenarios were identical until the second observation. On **51 distinct shared inputs**, we found 44 identical tool calls, three answers differing only in the note, one answer with contradictory numeric fields, two disagreements about whether to call a tool or finish (one on the style sample), and one disagreement over a memo argument. The 44 agreements include wrong actions: both tried to rearrange a stopped queue and both sealed the paired board too early. These are selected shared histories, not 51 independent tests.

**Native chat check.** A separate llama.cpp `/v1/chat/completions` probe used actual tool definitions and tool roles. Zero of four passed the strict final contract. The live worker repair was verified, but the reply used fenced JSON and nested count objects. Archive and notebook exhausted 21 rounds. The thinking-enabled stopped-worker case hit its length limit. The four cases differ in transport and one differs in reasoning, so they do not show that native calling is inherently worse. Largest incremental input: 136 tokens, not thousands (`native.csv`).

## The fifth token

On llama.cpp b13171, I replaced **one ID in the priming request**, then timed a fixed 18,855-token target, greedy, one output token. Four pairs alternated order: 4/5, 5/4, 4/5, 5/4. All eight targets have the same SHA-256 and each reply was `I`. This separates position from changing the question or writing a longer answer.

| Mismatch from end of primer | Reused | Processed | Median wall | Range |
|---|---:|---:|---:|---:|
| Fourth | 18,851 | 4 | 0.139 s | 0.135–0.248 s |
| Fifth | 16,803 | 2,052 | 6.318 s | 6.297–6.533 s |

The server reported restoring checkpoints at those two lengths. One position crossed a 2,048-token step. **6.18 s extra, 45.4× for this one-token probe**, not a 45× agent slowdown. `knee.csv` contains the individual observations. A different control actually inserted five tokens near the end: across nine edit-minus-repeat pairs per engine, median extra wall was 6.53 s on llama.cpp and 0.91 s on Strata (`cache.csv`). That control also changed the request, so prefer the identical-target experiment for cause.

### Did it matter inside the loop?

Compare the longest common prefix of the new prompt with the previous prompt plus emitted IDs against what the engine actually reused. Count a large rollback when more than 512 otherwise-matching IDs must be read again. Do not count case switches as appends.

| llama.cpp client | Large rollbacks / follow-ups | Matching IDs reread | All follow-up prefill | Six jobs wall |
|---|---:|---:|---:|---:|
| Baseline | 0/12 | 0 | 22.30 s | 326.64 s |
| Opening brace only | 35/35 | 65,211 | 281.78 s | 641.30 s |
| Explicit fields only | 0/11 | 0 | 18.77 s | 302.92 s |
| Revised | 0/51 | 51 | 74.65 s | 532.22 s |

I isolated a formatting change without rerunning a model. I replayed the **same 35 follow-ups**, keeping each original brace-only prefix, tool result and recorded output token sequence. With the old renderer, the first mismatch was exactly five IDs from the end of the previous **prompt** on every follow-up. With only the empty thinking header restored in assistant history, the entire prior prompt **and output** remained a token prefix on all 35. This proves which edit broke continuity in these traces. It does not measure the wall time or quality of that one change in isolation. The live revised trial changed other details as well (`token-audit.json`).

The brace version presented an empty thinking header during generation and dropped it in replay. The mismatch reached back past the useful checkpoint. In one board follow-up, 18,851 IDs matched but only 16,806 were reused. In the revised version 19,105 matched and 19,104 were reused. Both revised engines gave up one matching token per follow-up. The original and explicit-only clients often failed very early, so their short times are not a win. The 281.78 s includes necessary new input, not just the penalty. It is 43.9% of elapsed time in the bad configuration. There is no evidence every real Hermes turn pays this tax.

### Where the wait went

| Revised local run | First/switch prefill | Follow-up prefill | Decode | Elapsed | Generated/s | Min free GPU | Peak |
|---|---:|---:|---:|---:|---:|---:|---:|
| llama.cpp | 394.89 s | 74.65 s | 60.63 s | 532.22 s | 16.25 | 2,828 MiB | 67°C |
| Strata | 163.16 s | 64.64 s | 53.19 s | 283.64 s | 21.94 | 1,227 MiB | 68°C |

Six jobs per row, different action counts (51 vs 76). First/switch prefill accounted for **74.2% and 57.5%**. All prefill together was 88.2% and 80.3%. Decode rates come from each engine's counters, not the entire wall time. This is about 35% higher generation throughput on Strata here, below the earlier short-test 26 tokens/s. Prefill and decode are engine timers; residual wall includes transport, encoding and orchestration. The in-memory tool does almost no work. Real network or disk time would change the fractions.

On the successful board the two engines had matching token-ID digests all 14 turns. End-to-end: **87.094 vs 28.297 s**. But llama.cpp reused zero of the initial 19,096 tokens; Strata reused 16,384. llama.cpp logged forced reprocessing on case changes. In the 13 calls to the model after its first answer, both processed 1,076 fresh prompt tokens in aggregate. Their summed request times were **35.724 vs 21.298 s**. Those include differently worded final reports, not identical decode lengths. The full 3.08× wall ratio is not a cold-start comparison. The 41,936-token notebook started with no reuse on either route: first prompt processing alone took 129.66 vs 74.49 s, but only the slower run solved it. See `tasks.csv`, `effects.csv` and `audit.py`.

## Configuration screen, separate from quality

Each row is a serial llama.cpp launch. Common logical batch 4,096. Two 8,701-token all-fresh prompts per row, 96 output tokens each, followed by an edited request with eight output tokens. We checked prompt hashes across rows, configured physical batch against server logs and repeated the baseline. These are short screening measurements, not evidence for a combined setting or long-session stability.

| Physical batch / change | Prefill tok/s | Decode tok/s | Bulk wall | Edited wall | Min free GPU MiB |
|---|---:|---:|---:|---:|---:|
| 2,048 | 350.81 | 15.36 | 31.11 s | 6.23 s | 2,850 |
| 4,096 | 468.37 | 16.13 | 24.58 s | 8.17 s | 2,184 |
| 3,072 | 395.81 | 16.13 | 27.99 s | 7.15 s | 2,432 |
| 2,048 repeat | 353.04 | 15.50 | 30.89 s | 6.20 s | 2,874 |
| 2,048 + 1 GiB expert cache, CPU miss share 0% | 355.52 | 11.44 | 32.91 s | 6.75 s | 1,757 |
| Same cache, CPU miss share 95% | 356.66 | 18.31 | 29.69 s | 6.31 s | 1,832 |
| 2,048 + 40 rather than 39 CPU expert layers | 356.98 | 15.30 | 30.70 s | 6.27 s | 3,410 |

4,096 read 33.1% faster than the mean baseline rate, saving 6.42 s on the bulk request but adding 1.95 s per tested edit. At this particular workload, four such edits would outweigh the bulk win. An ordinary append is not such an edit. Retain 2,048 as the control; next compare 4,096 on stable appends and real case switches. The 95% CPU share is worth a separate decode trial. It did not reach 20 tok/s here. Do not silently combine these settings or trade accuracy for a rate. `grid.csv` includes host commit headroom and temperatures.

## What “four bit” proves here

The source checkpoint advertises 56,823,261,808 BF16 elements plus 35 I64 entries.[2] The GGUF shard metadata gives 112,810,988,000 bytes (105.06 GiB) for the BF16 set and 35,184,587,040 bytes (32.77 GiB) for UD-Q4_K_M.[1] These are file sizes, not measured resident memory. The BF16 set alone is larger than the 64 GB host RAM, before working memory. I did not try to benchmark it by paging heavily on the desktop.

I also checked a prerequisite for a fair behavioral test. Using the same Strata tokenizer code with the vocabulary and merge metadata from each first-shard header, I encoded all 51 distinct common prompts independently. Both headers reproduced **every** input-ID digest recorded during local inference (1,070,909 prompt IDs per pass, including repeated context). This is a tokenizer check with one implementation on two sets of metadata. It is not a BF16 forward pass. The file `token-audit.json` records the ordered digest and `paired_inputs.py` reconstructs the inputs.

The bounded range audit compared both GGUF indexes at revision `3260a77d6f04ad2a5b227b1915b6a1d148140fad`. Each has 912 named tensors, identical name sets, 41 dimension-list differences and no differences in corresponding element counts. Both GGUF indexes account for 56,376,690,560 elements. That is not the original checkpoint count. I do not assume the raw source and GGUF files are interchangeable. In UD-Q4_K_M, **66.80% of elements** use IQ4_XS, Q4_K or IQ4_NL. Other tensors use Q5_K, Q6_K, Q8_0 and floating formats.

| Selected block, 128 rows each | Format in UD file | Cosine vs BF16 set | Relative L2 error |
|---|---|---:|---:|
| Layer 0 router | F32 | 1.00000 | 0% |
| Layer 1 PLE key | BF16 | 1.00000 | 0% |
| Layer 0 expert gates | IQ4_XS | 0.99646 | 8.405% |
| Layer 10 expert gates | Q4_K | 0.99707 | 7.658% |
| Layer 32 expert down | Q6_K | 0.99984 | 1.789% |
| Token embeddings | Q5_K | 0.99931 | 3.713% |
| Output | Q8_0 | 0.99998 | 0.557% |
| Per-layer embedding | IQ4_NL | 0.99710 | 7.611% |

These are selected row blocks, not random coverage of all experts. `weights-check.json` contains the specific offsets, formats, hashes and errors. A large cosine is compatible with a changed next action. **We have not measured BF16 task parity.** The hosted Qwen response did not attest its weights or precision. An endpoint directory advertising BF16 elsewhere does not identify this route.[3] Strata is also not the float control: it uses a prepared trunk and packed experts. The prior conversion log reported 302 tensors rounded for compatibility, with maximum absolute difference 0.00781 and unchanged expert and per-layer embedding bytes. The comparison includes the engine, conversion, cache and generation paths together.

To settle parity, pin the full BF16 and UD files from the same conversion family on a sufficiently large host. Use the same engine build, template, tokenizer, cache precision, contexts and sampler. First compare next actions on frozen identical histories, including the decision after `snow` and the fourth memo lookup. Then run closed loops on unseen, independently varied jobs with counterbalanced order and repeated starts. Report paired task differences with uncertainty clustered by problem family, unnecessary writes separately, and blind reviews of the prose. Set a practical equivalence margin before collecting data; for example, require the interval for the paired difference to fit within ±5 percentage points with no new destructive mistakes. Six related items cannot clear that bar. A second quant would need its own test.

## A smaller intervention than a fork

I wrote `audit.py` after studying the traces. It uses only recorded calls and results, not correct answers, to ask four questions. Is the worker still running before an edit? Do counts agree with the samples? Has every original been accounted for before sealing? Did a proof come back before the answer claimed one?

It flagged **8 of 8 failed revised local jobs and 0 of 4 passing ones**. It caught the missing originals at the proposed seal, call nine. On all twelve configurations it caught only 23 of 56 failures and flagged none of 16 passes: it cannot rescue malformed early responses. This is an in-sample diagnostic, not a new grade or a proven recovery rate. I would try a bounded correction with the unresolved evidence on held-out worlds before letting a local agent edit anything unattended. Check the client's intended action before executing it. Keep the original and corrected scores separate.

## Reproduction and accounting

- Windows desktop: GTX 1080 Ti 11 GB, i7-9700, 64 GB RAM. llama.cpp b13171 CUDA 12.4, mapped, lazy loading off, 39 CPU expert layers, per-layer embeddings on CPU, 6 threads, 65,536 context, one slot, 4 checkpoints, 512 MiB prompt cache. Strata CUDA 12 package v0.2.30, build `bda530469671`, `strata.exe`, prepared trunk, native pack, original PLE, FP16 KV, expert cache 1,024, prefill 2,048, spec 2, same context limit. The main local arms use the same tokenization and compare hashes of input-ID arrays. Original quant and converted route are not identical builds of a single decoder.
- Hosted via Nous: `deepseek/deepseek-v4.1-flash-1017` and `qwen/qwen4-35b-a3b`. API usage: 211 calls, 4,403,827 prompt tokens including 3,887,424 reported cached. Costs from response usage in USD: `ds` 0.0130475772, `dsfit` 0.0041826348, `hq` 0.0114636276, `hqfit` 0.0133335360. Total **$0.0420273756** for these four runs, not the surrounding investigation. This is not a cold-cache price forecast.
- Verified producer SHA-256 receipts for 17 local ZIPs, all three members per archive against the imported files, completed/closed events, no tripped resource guard, fixture digest and warm arithmetic. Replayed all common cases from raw logs. Hosted attempt, return, turn and cost accounting matched. No engine patch, model swap or production deployment.
- For a replay on any machine, follow `README.md`. `python3 replay.py swire plain` and `python3 replay.py swire sensitive` show exactly where the jobs part company. `python3 portable_run.py --check` exercises the original local agent loop with stored outputs. It does not download a model or spend credits. Synthetic traces and analysis tables are included. Raw engine logs and provider envelopes stay in the private lab.

## Sources

[1] https://huggingface.co/api/models/unsloth/Qwen4-35B-A3B-GGUF?blobs=true — Unsloth · Qwen4 GGUF shard metadata
[2] https://huggingface.co/api/models/Qwen/Qwen4-35B-A3B?blobs=true — Qwen · original checkpoint
[3] https://openrouter.ai/api/v1/models/qwen/qwen4-35b-a3b/endpoints — OpenRouter · advertised Qwen4 endpoints
