"""Offline pair scoring. Never inject gold positives; only rerank supplied candidates.

Uses an existing torch/transformers environment, no training or API billing.
Example: python scripts/rerank-cross-encoder.py --input private/rag/rerank-input.json
"""
import argparse
import json
import os
from pathlib import Path
import time


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="private/rag/rerank-input.json")
    parser.add_argument("--output", default="private/rag/rerank-scores.json")
    parser.add_argument("--model", default="cross-encoder/ms-marco-MiniLM-L6-v2")
    parser.add_argument("--model-dir", help="Local snapshot of the same pinned model")
    parser.add_argument("--revision", required=True, help="Pinned Hugging Face commit SHA")
    args = parser.parse_args()
    root = Path("private/rag").resolve()
    for value in (args.input, args.output):
        if not Path(value).resolve().is_relative_to(root):
            raise ValueError("Artifacts must stay under private/rag")
    os.environ.setdefault("HF_HOME", str(root / "model-cache"))
    os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cpu":
        torch.set_num_threads(min(4, os.cpu_count() or 1))
    location = args.model_dir or args.model
    tokenizer = AutoTokenizer.from_pretrained(location, revision=args.revision, trust_remote_code=False)
    model = AutoModelForSequenceClassification.from_pretrained(
        location, revision=args.revision, trust_remote_code=False, use_safetensors=True,
    ).to(device).eval()
    data = json.loads(Path(args.input).read_text(encoding="utf-8"))
    results = []
    for row in data["rows"]:
        started = time.perf_counter()
        scores = []
        for start in range(0, len(row["documents"]), 16):
            batch = row["documents"][start:start + 16]
            tokens = tokenizer([row["query"]] * len(batch), [d["text"] for d in batch], padding=True, truncation=True, max_length=512, return_tensors="pt").to(device)
            with torch.inference_mode():
                logits = model(**tokens).logits.reshape(-1).float().cpu().tolist()
            scores.extend({"id": d["id"], "score": score} for d, score in zip(batch, logits))
        results.append({"key": row["key"], "results": scores, "durationMs": (time.perf_counter()-started)*1000})
    report = {"corpusHash": data["corpusHash"], "model": args.model, "revision": args.revision,
              "device": device, "maxLength": 512, "truncation": True, "rows": results}
    Path(args.output).write_text(json.dumps(report, indent=2)+"\n", encoding="utf-8")
    print(json.dumps({"queries": len(results), "device": device, "revision": args.revision}))


if __name__ == "__main__":
    main()
