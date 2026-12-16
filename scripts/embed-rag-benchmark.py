"""Build an offline cosine-search snapshot from a pinned local MiniLM model."""

import argparse
import json
import os
from pathlib import Path
import time

import torch
from transformers import AutoModel, AutoTokenizer


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", default="private/rag/dense-input.json")
    parser.add_argument("--output", default="private/rag/dense-scores.json")
    parser.add_argument("--model-dir", required=True)
    parser.add_argument("--revision", required=True)
    args = parser.parse_args()
    root = Path("private/rag").resolve()
    for value in (args.input, args.output, args.model_dir):
        if not Path(value).resolve().is_relative_to(root):
            raise ValueError("Use private/rag for inputs, scores, and model files")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    if device == "cpu":
        torch.set_num_threads(min(4, os.cpu_count() or 1))
    tokenizer = AutoTokenizer.from_pretrained(args.model_dir, local_files_only=True, trust_remote_code=False)
    model = AutoModel.from_pretrained(
        args.model_dir, local_files_only=True, use_safetensors=True, trust_remote_code=False,
    ).to(device).eval()
    data = json.loads(Path(args.input).read_text(encoding="utf-8"))

    def encode(texts):
        batches = []
        with torch.inference_mode():
            for start in range(0, len(texts), 24):
                inputs = tokenizer(
                    texts[start:start + 24], padding=True, truncation=True,
                    max_length=256, return_tensors="pt",
                ).to(device)
                hidden = model(**inputs).last_hidden_state
                mask = inputs["attention_mask"].unsqueeze(-1)
                pooled = (hidden * mask).sum(dim=1) / mask.sum(dim=1).clamp_min(1)
                batches.append(torch.nn.functional.normalize(pooled, dim=1))
        return torch.cat(batches)

    started = time.perf_counter()
    documents = data["documents"]
    queries = data["queries"]
    vectors = encode([row["text"] for row in documents])
    query_vectors = encode([row["query"] for row in queries])
    distances = (1 - query_vectors @ vectors.T).clamp(0, 2).cpu().tolist()
    rows = {
        query["key"]: [{"id": document["id"], "distance": distance}
                       for document, distance in zip(documents, scores)]
        for query, scores in zip(queries, distances)
    }
    report = {
        "corpusHash": data["corpusHash"], "model": "sentence-transformers/all-MiniLM-L6-v2",
        "revision": args.revision, "device": device, "maxLength": 256,
        "totalComputeMs": (time.perf_counter() - started) * 1000, "rows": rows,
    }
    Path(args.output).write_text(json.dumps(report) + "\n", encoding="utf-8")
    print(json.dumps({"queries": len(queries), "chunks": len(documents), "device": device}))


if __name__ == "__main__":
    main()
