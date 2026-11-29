import type { CSSProperties } from "react"
import type { Company } from "../lib/companies"

export const brandProps = (company: Company) => ({
  style: { "--brand": company.brand, "--brand-ink": company.ink } as CSSProperties,
  "data-neutral": company.neutral ? "" : undefined,
})

export function CompanyLogo({ company }: { company: Company }) {
  return (
    <span className="company-logo" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- a 16px inline icon inside the editor */}
      <img src={company.logo} alt="" draggable={false} />
    </span>
  )
}

export function CompanyPill({ company, label }: { company: Company; label: string }) {
  return (
    <span className="company-pill" data-ready="" {...brandProps(company)}>
      <CompanyLogo company={company} />
      <span className="company-pill-label">{label}</span>
    </span>
  )
}
