---
name: benchmark-checklist
description: Audit benchmarks and validate speedups, regressions, model routing changes, or performance optimization claims before reporting or adopting them.
---

# Benchmark Checklist

Adapted from Poteto's PStack, Brendan Gregg's checklist, Hamel Husain's benchmark-audit principles, and Patrick Meenan's theoretical-max method. See [UPSTREAM.md](UPSTREAM.md).

## 1. Never trust public benchmarks alone (Hamel Husain)

Public AI leaderboards and vendor blog claims never justify changing a roster or architecture on their own. Before adopting a new model or tool, audit what the benchmark actually measured and run a **controlled comparison on real tasks from our own repositories** with frozen task, baseline, data, effort, and acceptance criteria evaluated blind before picking a winner.

## 2. Optimize from the theoretical max (Patrick Meenan)

When optimizing performance (latency, throughput, bandwidth, CPU, queries — especially with Neon), do **not** just nibble incrementally from the current baseline. First compute the **theoretical maximum** (hardware/network/query floor with zero avoidable work), then chase down the largest gaps between current behavior and that ceiling.

## 3. Freeze claim, environment & machine load

State exact scope before timing: operation, dataset, versions, completion condition, and total usable-result time (including retries/fixes, never just first-token or micro time). Record machine load (`uptime`, `sysctl -n hw.logicalcpu`), preserve unrelated processes, interleave options, and keep profiling out of timed runs.

## 4. Validate the evidence

1. **Limiter:** identify the real bottleneck (driver saturation, lock, network wait) before crediting a change.
2. **Configuration:** hold build, cache, data, and tuning equal; isolate model vs tool changes.
3. **Plausibility:** check gains against CPU/disk/network limits to catch cache hits or skipped work.
4. **Correctness:** fast wrong output is a failure; count omissions, retries, and false positives alongside speed.
5. **Repeatability:** aim for 5+ alternating runs (retaining failures) for durable adoption claims; label smaller runs *preliminary* and never pick a winner inside noise.
6. **Actual work:** verify persisted/visible effects occurred inside the timed interval.

Report verdict (`faster`, `slower`, `no measurable difference`, `inconclusive`) with units, run/failure counts, range, environment, limiter, and evidence links.
