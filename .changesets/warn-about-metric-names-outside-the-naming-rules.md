---
bump: patch
type: change
---

Log a warning when a metric name does not follow AppSignal's metric naming rules: up to 240 lowercase letters, digits, dots and underscores, starting with a letter. `setGauge`, `incrementCounter` and `addDistributionValue` log it once for each such name, and still send the metric. A metric name that is not a string, such as a number, is now logged and dropped, instead of throwing a `TypeError`.
