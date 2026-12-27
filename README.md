# NanoBench & ComputePilot Studio

Reproducible local LLM inference microbenchmarking harness and offline cost/latency analysis cockpit for [`llama.cpp`](https://github.com/ggml-org/llama.cpp) (`llama-server`), designed for evaluating open-weights Mixture-of-Experts (MoE) models under GPU VRAM and budget constraints.

## Overview

Running large open-weights MoE models (such as [`mistralai/NemoChonk-Nano-95B-A7B-Preview`](https://huggingface.co/mistralai/NemoChonk-Nano-95B-A7B-Preview) in GGUF format) across different GPU tiers involves non-obvious trade-offs between **VRAM capacity**, **hybrid CPU/GPU expert offloading**, **reasoning-token latency**, **decode throughput**, and **hourly compute cost**.

This repository brings together two synchronized, dependency-free tools:

1. **`NanoBench/`** — A controlled benchmarking harness (`nano_bench.py`) and offline HTML report generator (`build_report.py`) for `llama-server`:
   - Deterministic prompt sweeps (`64`, `512`, `1536` input tokens; `128` generated tokens; fixed seed; `cache_prompt=False`; SHA-256 input fingerprinting; warmup exclusion; strict truncation/cache-reuse guards).
   - Structured comparison of **TTFT**, **time-to-first-visible token**, **total elapsed time**, **decode throughput (`tokens/s`)**, **peak VRAM**, and **credits per million decoded tokens** across GPU configurations.
   - Reference dataset included for **NVIDIA A100 80 GiB (full GPU)** vs. **NVIDIA L4 24 GiB (hybrid CPU/GPU MoE placement)**.

2. **`Studio-1.7.2/`** — **ComputePilot Studio**, a self-contained offline web cockpit (HTML/CSS/JS + vendored KaTeX) for exploring GPU inference campaigns, reasoning-token budgets (`0`–`256`), cost/idle-time trade-offs, and telemetry simulations.

3. **`sync_project.py` & `test_sync.py`** — Cross-project consistency verification and deterministic packaging ensuring all benchmark constants in `Studio-1.7.2` remain strictly aligned with `NanoBench/mesures.json`.

## Reference Measurements (A100 vs. L4, 32-token reasoning budget)

| Metric | NVIDIA A100 (80 GiB · Full GPU) | NVIDIA L4 (24 GiB · Hybrid) |
| --- | ---: | ---: |
| Peak VRAM | `53.18 GiB` | `18.72 GiB` |
| Median decode throughput | `71.28 tok/s` | `13.14 tok/s` |
| Median TTFT | `0.111 s` | `1.144 s` |
| Median time to first visible text | `0.593 s` | `3.713 s` |
| Median full response duration | `1.120 s` | `6.982 s` |
| Continuous decode cost / 1M tokens | `51.05 cr` | `57.72 cr` |

*See [NanoBench/README.md](NanoBench/README.md) for methodology, caveats, and controlled re-run instructions.*

## Quick Start

### Run the `llama-server` microbenchmark

Preview the benchmark plan without sending requests:
```bash
python NanoBench/nano_bench.py --profil L4-hybride-6t --port 18763
```

Run against an already-loaded local `llama-server` instance:
```bash
python NanoBench/nano_bench.py --profil L4-hybride-6t --port 18763 --run
```

### Run offline tests & synchronization checks

```bash
python -m unittest discover -s NanoBench -p "test_*.py"
python -m unittest test_sync.py
node --test Studio-1.7.2/tests/*.test.cjs
```

### Rebuild reports and offline bundles

```bash
python sync_project.py --build --pack
```

## License

MIT License — see [LICENSE](LICENSE). Bundled KaTeX assets in `Studio-1.7.2/vendor/` retain their own MIT license ([Studio-1.7.2/vendor/LICENSE](Studio-1.7.2/vendor/LICENSE)).
