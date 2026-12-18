import { Client } from "../client"
import { Metrics } from "../metrics"
import { metrics as extensionMetrics } from "../extension_wrapper"

type Helper = "setGauge" | "incrementCounter" | "addDistributionValue"
const helpers: Helper[] = [
  "setGauge",
  "incrementCounter",
  "addDistributionValue"
]

function spyOnWarn() {
  return jest.spyOn(Client.internalLogger, "warn").mockImplementation()
}

function namingRulesWarning(name: string) {
  return (
    `The metric name ${JSON.stringify(name)} does not follow AppSignal's ` +
    "metric naming rules, and may not be stored. Metric names are up to 240 " +
    "lowercase letters, digits, dots and underscores, starting with a " +
    "letter. See https://docs.appsignal.com/metrics/custom.html#metric-naming"
  )
}

describe("Metrics", () => {
  let metrics: Metrics

  beforeEach(() => {
    new Client()
    metrics = new Metrics()
  })

  it("runs the probes when minutely probes are on", () => {
    expect(metrics.probes().isRunning).toEqual(true)
  })

  it("does not run the probes when minutely probes are off", () => {
    new Client({ enableMinutelyProbes: false })
    metrics = new Metrics()
    expect(metrics.probes().isRunning).toEqual(false)
  })

  it("sets a gauge", () => {
    expect(() => {
      metrics.setGauge("database_size", 100)
    }).not.toThrow()
  })

  it("sets a distribution value", () => {
    expect(() => {
      metrics.addDistributionValue("memory_usage", 100)
    }).not.toThrow()
  })

  it("increments the counter", () => {
    expect(() => {
      metrics.incrementCounter("login_count", 1)
    }).not.toThrow()
  })

  describe("with a name outside AppSignal's naming rules", () => {
    it.each(helpers)("%s warns once for each name, and still sends", helper => {
      const warn = spyOnWarn()
      const send = jest.spyOn(extensionMetrics, helper)
      const name = `Checkout ${helper}`

      metrics[helper](name, 1)
      metrics[helper](name, 1)

      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(namingRulesWarning(name))
      expect(send).toHaveBeenCalledTimes(2)
      expect(send).toHaveBeenCalledWith(name, 1, expect.anything())
    })

    it("warns about a name that is longer than 240 characters", () => {
      const warn = spyOnWarn()
      const send = jest.spyOn(extensionMetrics, "incrementCounter")
      const name = "a".repeat(241)

      metrics.incrementCounter(name, 1)

      expect(warn).toHaveBeenCalledWith(namingRulesWarning(name))
      expect(send).toHaveBeenCalledWith(name, 1, expect.anything())
    })

    it("does not warn about a name that follows the rules", () => {
      const warn = spyOnWarn()
      const send = jest.spyOn(extensionMetrics, "incrementCounter")

      metrics.incrementCounter("checkout.count_2", 1)
      metrics.incrementCounter("a".repeat(240), 1)

      expect(warn).not.toHaveBeenCalled()
      expect(send).toHaveBeenCalledTimes(2)
    })
  })

  describe("with a name that is not a string", () => {
    it.each(helpers)("%s warns once for each name, and drops it", helper => {
      const warn = spyOnWarn()
      const send = jest.spyOn(extensionMetrics, helper)
      const name = { helper }

      expect(() => {
        metrics[helper](name as any, 1)
        metrics[helper](name as any, 1)
      }).not.toThrow()

      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn).toHaveBeenCalledWith(
        `The metric name { helper: '${helper}' } is not a string, so ` +
          "AppSignal drops its values."
      )
      expect(send).not.toHaveBeenCalled()
    })

    it("drops names of any other type", () => {
      const warn = spyOnWarn()
      const send = jest.spyOn(extensionMetrics, "incrementCounter")
      const names = [5, null, undefined, Symbol("counter"), new String("boxed")]

      expect(() => {
        names.forEach(name => metrics.incrementCounter(name as any, 1))
      }).not.toThrow()

      expect(warn.mock.calls.map(([message]) => message)).toEqual([
        "The metric name 5 is not a string, so AppSignal drops its values.",
        "The metric name null is not a string, so AppSignal drops its values.",
        "The metric name undefined is not a string, so AppSignal drops its values.",
        "The metric name Symbol(counter) is not a string, so AppSignal drops its values.",
        "The metric name [String: 'boxed'] is not a string, so AppSignal drops its values."
      ])
      expect(send).not.toHaveBeenCalled()
    })
  })
})
