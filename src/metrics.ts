import { inspect } from "util"
import { Probes } from "./probes"
import { metrics } from "./extension_wrapper"
import { Data } from "./internal/data"

const METRIC_NAME = /^[a-z][a-z0-9._]{0,239}$/
const METRIC_NAMING_DOCS =
  "https://docs.appsignal.com/metrics/custom.html#metric-naming"

const warnedMetricNames = new Set<string>()

function isSendableMetricName(name: unknown): name is string {
  if (typeof name !== "string") {
    const rendered = inspect(name, { customInspect: false })
    warnOnce(
      rendered,
      `The metric name ${rendered} is not a string, so AppSignal drops its values.`
    )

    return false
  }

  if (!METRIC_NAME.test(name)) {
    const rendered = JSON.stringify(name)
    warnOnce(
      rendered,
      `The metric name ${rendered} does not follow AppSignal's metric naming ` +
        "rules, and may not be stored. Metric names are up to 240 lowercase " +
        "letters, digits, dots and underscores, starting with a letter. " +
        `See ${METRIC_NAMING_DOCS}`
    )
  }

  return true
}

function warnOnce(rendered: string, message: string) {
  if (warnedMetricNames.has(rendered)) return

  warnedMetricNames.add(rendered)
  global.__APPSIGNAL__.internalLogger.warn(message)
}

/**
 * The metrics object.
 *
 * @class
 */
export class Metrics {
  #probes: Probes

  constructor() {
    const enableMinutelyProbes =
      global.__APPSIGNAL__.config.data.enableMinutelyProbes

    this.#probes = new Probes({ run: enableMinutelyProbes })
  }

  /**
   * A gauge is a metric value at a specific time. If you set more
   * than one gauge with the same key, the latest value for that
   * moment in time is persisted.
   *
   * Gauges are used for things like tracking sizes of databases, disks,
   * or other absolute values like CPU usage, a numbers of items (users,
   * accounts, etc.). Currently all AppSignal host metrics are stored
   * as gauges.
   */
  public setGauge(
    key: string,
    value: number,
    tags?: { [key: string]: string | number | boolean }
  ) {
    if (typeof value !== "number" || !isSendableMetricName(key)) return this

    metrics.setGauge(key, value, Data.generate(tags || {}))

    return this
  }

  /**
   * Measurements are used for things like response times. We allow you to
   * track a metric with wildly varying values over time and create graphs
   * based on their average value or call count during that time.
   *
   * By tracking a measurement, the average and count will be persisted for
   * the metric. A measurement metric creates several metric fields:
   *
   * - `COUNT`, which counts how many times the helper was called
   * - `MEAN`, the average metric value for the point in time.
   * - `P90`, the 90th percentile of the metric value for the point in time.
   * - `P95`, the 95th percentile of the metric value for the point in time.
   */
  public addDistributionValue(
    key: string,
    value: number,
    tags?: { [key: string]: string | number | boolean }
  ) {
    if (typeof value !== "number" || !isSendableMetricName(key)) return this

    metrics.addDistributionValue(key, value, Data.generate(tags || {}))

    return this
  }

  /**
   * The counter metric type stores a number value for a given time frame. These
   * counter values are combined into a total count value for the display time
   * frame resolution. This means that when viewing a graph with a minutely
   * resolution it will combine the values of the given minute, and for the
   * hourly resolution combines the values of per hour.
   *
   * Counters are good to use to track events. With a gauge you can track how
   * many of something (users, comments, etc.) there is at a certain time, but
   * with events you can track how many events occurred at a specific time
   * (users signing in, comments being made, etc.).
   *
   * When this method is called multiple times, the total/sum of all calls is persisted.
   */
  public incrementCounter(
    key: string,
    value: number,
    tags?: { [key: string]: string | number | boolean }
  ) {
    if (typeof value !== "number" || !isSendableMetricName(key)) return this

    metrics.incrementCounter(key, value, Data.generate(tags || {}))

    return this
  }

  /**
   * Minutely probes allow the AppSignal module to collect custom metrics
   * for integrations and app-specific metrics by calling a user-defined function
   * every minute.
   */
  public probes(): Probes {
    return this.#probes
  }
}
