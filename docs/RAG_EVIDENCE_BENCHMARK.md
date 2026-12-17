# BB-8 evidence and ranking benchmark

The expanded corpus is a local artifact under `private/rag`. Git ignores the directory and Next.js excludes it from server output traces. The indexer can consume an exact, reviewed local snapshot through `RAG_PRIVATE_CORPUS_PATH` and `RAG_PRIVATE_CORPUS_SHA256`. Production uses the SHA-256 value to load the same private snapshot from DynamoDB. The manifest hash is computed over the parsed JSON serialized with `JSON.stringify`.

The snapshot contains short, answer-safe summaries with source URLs, repository revisions, and supporting paths. The source inventory documents what was available and which code files were inspected. The raw source inventory and repository copies are for review only. The existing S3 Vectors indexer stores approved excerpts as metadata for private retrieval. The chat endpoint returns an answer and public portfolio links. Its model receives the selected excerpts for the current answer, so confidential facts must stay out of the approved snapshot.

The reviewed material covers the portfolio, 15 accessible public GitHub repositories, and partial public LinkedIn material. Full LinkedIn employment descriptions were unavailable. The license-plate and COVID safety repository links were unavailable through the GitHub connector, so their descriptions use the portfolio source. The snapshot excludes the old work authorization text. Its public research wording preserves the distinction between ongoing development, proposed experiments and completed results.

## Reproduce locally

1. Keep the reviewed project summaries, corpus and test cases in `private/rag`. Run `npm run rag:prepare-private` to rebuild the corpus from the approved portfolio records and `private/rag/reviewed-projects.json`. Recheck the question labels against the snapshot before benchmarking a changed corpus.
2. Run `npm run rag:benchmark -- --dry-run` to validate the dataset and inspect the experiment plan. Run the same command without `--dry-run` for lexical retrieval. Set `--split=heldout` for the frozen evaluation split. Use `--authored` to skip templated probes, repeated `--case=ID` options to select a smoke sample, or `--focused` to evaluate the optional follow-up query policy separately.
3. For local hybrid retrieval, run `npm run rag:benchmark -- --export-dense` and use `scripts/embed-rag-benchmark.py` with a local pinned all-MiniLM-L6-v2 snapshot. Pass the resulting `--dense-cache=private/rag/dense-scores.json` to the benchmark. Export again with `--focused` when testing that query policy.
4. For cross-encoder comparison, run with `--strategies=cross-encoder --export-rerank --name=development-hybrid` and the same dense cache. Score that exact shortlist using `scripts/rerank-cross-encoder.py --input=private/rag/development-hybrid-rerank-input.json --output=private/rag/development-hybrid-rerank-scores.json --revision=233902d25c440f23af6f7d6e94d2946bac0bee0a`. Pass `--model-dir` to use a previously downloaded snapshot. Then run the comparison with `--strategies=legacy,bm25,rrf,rrf-mmr,cross-encoder` and `--rerank-cache=private/rag/development-hybrid-rerank-scores.json`. Use the same procedure for the held-out split with separate artifact names. Model inference uses existing Torch and Transformers packages and can run on CPU or CUDA.

The **legacy** strategy puts keyword matches first and then adds semantic results. **BM25** ranks passages by terms and length. **RRF** combines their rank positions with the dense list. **RRF + MMR** adds a redundancy penalty based on lexical overlap. **RRF + MiniLM** uses a cross-encoder to score each shortlisted query and passage pair. The candidate list contains only retrieved items. Gold passages are never injected into it. See the [Sentence Transformers retrieval and reranking documentation](https://www.sbert.net/examples/sentence_transformer/applications/retrieve_rerank/README.html).

The CLI reports precision, recall, reciprocal rank, average precision, nDCG, hit rate, the fraction of returned passages with judgments, and latency percentiles. Recall uses the supplied relevance judgments as its denominator. Graded nDCG weighs early relevant passages more heavily. The report uses 2,000 seeded bootstrap resamples by question family and pairs the same cases when estimating the nDCG change. Use the authored-question slice for a check against the influence of title-based coverage probes. Judge missing evidence explicitly before using these metrics as a release threshold.

## Local results

The benchmark has 236 cases across 163 development and 73 held-out questions. It includes technical details, comparisons, follow-ups, project status, ambiguity, missing evidence, and scope checks. The held-out retrieval metrics cover the 67 answerable questions in nine families. Six boundary cases require answer evaluation.

| Strategy | Development nDCG@4 | Held-out nDCG@4 | Held-out Recall@4 | Held-out MRR@4 |
|---|---:|---:|---:|---:|
| Legacy hybrid | 0.863 | 0.777 | 0.836 | 0.781 |
| BM25 | 0.859 | 0.795 | 0.836 | 0.806 |
| RRF | 0.849 | 0.756 | 0.851 | 0.754 |
| RRF + MMR | 0.847 | 0.738 | 0.813 | 0.731 |
| RRF + MiniLM cross-encoder | 0.904 | 0.879 | 0.896 | 0.903 |

Cross-encoder reranking gained 0.102 held-out nDCG points over legacy hybrid, with a paired bootstrap interval of +0.048 to +0.143. The authored-only held-out nDCG was 0.776 versus 0.541. The local GPU scorer took about 45 ms at p95 for held-out shortlists. This timing covers tokenization and model scoring and excludes network and cold-start costs. End-to-end production latency and generated-answer quality remain unmeasured.

These are initial, source-derived labels. About one quarter of the returned held-out passages have explicit relevance judgments. Related passages can be relevant even when absent from the labels. The results are portfolio-specific and use local all-MiniLM embeddings, while production uses the configured OpenAI embedder and S3 Vectors. Use the ranking improvement to prioritize a staging comparison. Keep the existing ranker until live and human answer review confirm the gain.

## Evaluate the configured stack

Use `npx tsx --env-file-if-exists=.env.local scripts/stage-rag-release.ts` to preview a versioned index and its corpus hash. The explicitly approved `--apply` run stages the exact corpus privately, creates a separate index, embeds its passages, and verifies every vector record. Scope the compute role's Amazon S3 Vectors actions to the old and new index ARNs. Deploy the new index and corpus hash together using `RAG_VECTOR_INDEX` and `RAG_PRIVATE_CORPUS_SHA256`. Keep the previous pair for rollback. Provision storage with encryption at rest and use authenticated HTTPS calls to AWS and the embedding provider.

Use RAG Control to tune retrieval, verify the active index, or republish the selected corpus. **Evaluate published index** checks every index record against the snapshot before and after a budgeted five-question retrieval test using the saved settings. It reports nDCG, recall and MRR for matching fixtures and identifies skipped cases. This smoke test covers evidence retrieval. Use the answer comparison to review generated responses.

Select cross-encoder ranking only when the authenticated server-side pair-scoring endpoint is available. It accepts `{query, documents: [{id, text}]}` and returns `{results: [{id, score}]}`. The service has a 2.5-second timeout. If it fails or returns invalid IDs, the app uses the fused ranking.

The CLI's `--live` mode reads S3 Vectors and verifies the full index against the corpus before and after the run. It requires `--approve-paid` and explicit call, token, and dollar budgets. `--answers` generates answers with production-style instructions. `--judge` adds claim-level support, required-fact completeness, relevance, expected behavior and forbidden-claim annotations. Tool execution is outside this harness. Keep the generated-answer artifacts for review and compare both the answerable and refusal slices before rollout. For a reusable format, the private JSONL export includes the question, reference, response and retrieved contexts expected by Ragas-style evaluators. See [Ragas metric definitions](https://docs.ragas.io/en/latest/concepts/metrics/available_metrics/).

## Intent routing and catalog evaluation

Run `npm run rag:evaluate:intents` to compare the existing four-passage lexical baseline with intent routing using the same private corpus. This source-reviewed regression suite covers 56 questions, including whole-catalog enumeration, AI/ML and technology filters, work history, named-project questions, comparisons, and conversational follow-ups. It reports intent classification accuracy, macro entity precision, recall and F1, exact entity-set coverage, rendered-list correctness, p95 retrieval time, and the paired recall difference with a question-family bootstrap interval. The private report is saved to `private/rag/results/intent-comparison.json`. Baseline entity metrics refer to the evidence made available through retrieval. Catalog metrics additionally verify the rendered entries. The detailed-question metrics test evidence selection; generated-answer quality requires the answer assessment.

In RAG Control, select **Intent and catalog coverage** under **Evaluate published knowledge** for an eight-question smoke test using the saved runtime settings. The existing full-index verification and $0.05 reservation ceiling apply. Catalog cases can run without invoking the embedding or generation API. Scoped detail and comparison queries use the active retrieval settings. Review any failed or missing-label cases following a corpus update.

For the larger detailed-evidence benchmark, compare the following offline runs against the same held-out cases:

```powershell
npm run rag:benchmark -- --split=heldout --strategies=legacy --name=intent-baseline-detail-heldout
npm run rag:benchmark -- --split=heldout --strategies=legacy --intent-routing --name=routed-detail-heldout
```

Use `--intent-routing` together with the existing paid options for an approved live semantic and generated-answer comparison. Inventory responses are scored through the entity-coverage suite, while the passage-ranking aggregate excludes catalog responses. Cached dense and cross-encoder comparisons require separately exported scoped candidates and are currently limited to the standard retrieval benchmark. Independently authored and judged intent questions plus human review of generated answers are needed to estimate generalization beyond the regression suite.

Start with a budgeted smoke sample, and double-check factual claims and refusals by hand. Track answer quality, p95 response time, token use, and retrieval fallback alongside the ranking metrics. The existing public CI suite covers the bundled regression questions and synthetic ranking and privacy checks. Keep private case and evidence artifacts on the private evaluation machine or its private artifact store.
