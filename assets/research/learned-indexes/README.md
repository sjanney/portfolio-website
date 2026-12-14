# Learned indexes page: data provenance

Author: Shane Janney. Benchmark study, July 2026.

These CSVs are transcriptions of the measurements already reported in the
original write-up of this project. They are not a re-run, and they are not
simulated. The page loads them to drive its figures; nothing on the page
executes the C implementation or measures anything in your browser.

The prediction demo in the "How a learned index works" section is a separate,
hand-written teaching illustration. It fits a real least-squares line over a
deterministic 256-key toy set in JavaScript. It is not a benchmark result and
its numbers should not be compared with the measured tables below.

## Files

- [Lookup latency](lookup_latency.csv): average nanoseconds per point lookup,
  200,000 random point queries per configuration, uniform key distribution.
  Sequential and lognormal distributions followed similar patterns and are not
  included here because only the uniform numbers were reported per size.
- [Index memory](index_memory.csv): bytes used by the index structure itself,
  uniform distribution. The sorted array is omitted because the array *is* the
  index and carries no separate structure. `memory_ratio` is the reported
  B+tree-to-learned ratio, rounded as originally published.
- [Insert costs](insert_costs.csv): mean microseconds per insert while streaming
  the held-out 20% of a 200,000-key dataset in randomized order, plus the lookup
  latency observed during that insert stream. The sorted array's during-insert
  lookup latency was not reported, so that cell is empty.

## Interpretation

The supported result is **faster lookups and a much smaller index footprint on
read-heavy workloads with structured keys**. Three limits carry over from the
original study and are repeated on the page:

- This is the index layer only. No disk I/O, no page cache, no crash recovery.
- The mean insert cost hides the retrain spike. Most inserts land in the delta
  buffer cheaply; the periodic full retrain is a real tail-latency event that a
  mean does not show.
- The B+tree baseline is a simplified two-level structure with a 128-key leaf
  size. In some configurations it measured slower than the plain sorted array,
  which is more likely an artifact of that leaf size than a property of B+trees.
  A tuned production implementation would likely close part of the gap.

Keys were synthetic. Everything ran single-threaded on a standard Linux
container, so treat the absolute numbers as a comparison between these three
structures on identical hardware rather than as a universal benchmark.
