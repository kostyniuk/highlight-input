import { describe, expect, it } from "vitest"
import { findCompanies } from "./companies"
import { savedCompany } from "./saved-companies"

describe("savedCompany", () => {
  it("finds names and aliases in any case", () => {
    expect(savedCompany("Rivian")?.ticker).toBe("RIVN")
    expect(savedCompany("rolls-royce")?.ticker).toBe("RR")
    expect(savedCompany("Hermes")?.name).toBe("Hermès")
  })

  it("finds tickers as cashtags or in capitals only", () => {
    expect(savedCompany("$rivn")?.name).toBe("Rivian")
    expect(savedCompany("RIVN")?.name).toBe("Rivian")
    expect(savedCompany("net")).toBeNull()
  })

  it("leaves out unknown names", () => {
    expect(savedCompany("Studios")).toBeNull()
  })

  it("doesn't repeat built-in companies", () => {
    for (const name of ["Rivian", "Ferrari", "Walmart", "Oracle", "Klarna", "TSMC"]) expect(findCompanies(name)).toHaveLength(0)
  })
})
