export type SlaTemplate = {
  id: string;
  label: string;
  route: string;
  defaultDays: number;
  source: string;
  sourceUrl?: string;
  basis: "official" | "operator_reminder";
};

export const slaTemplates: SlaTemplate[] = [
  { id: "bank_rbi", label: "Bank → RBI Integrated Ombudsman", route: "Bank / Principal Nodal Officer → RBI CMS", defaultDays: 30, basis: "official", source: "RBI: first approach the regulated entity; no or unsatisfactory reply after one month.", sourceUrl: "https://www.rbi.org.in/commonman/English/Scripts/FAQs.aspx?Id=3407" },
  { id: "cpgrams", label: "CPGRAMS Central Ministry", route: "Ministry grievance cell → review / appeal route", defaultDays: 21, basis: "official", source: "CPGRAMS prescribed Central Government resolution timeline: 21 days (PIB, February 2026).", sourceUrl: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2226247&reg=3&lang=1" },
  { id: "epfo", label: "EPFO / EPFiGMS", route: "EPFiGMS → RPFC → CPFC / CPGRAMS", defaultDays: 20, basis: "operator_reminder", source: "CaseOps follow-up reminder. Verify the current case-specific EPFO expectation before relying on it." },
  { id: "ncrp_i4c", label: "NCRP / I4C", route: "NCRP → State Cyber Cell / Nodal Officer", defaultDays: 7, basis: "operator_reminder", source: "CaseOps follow-up reminder; not represented as an NCRP adjudication deadline." },
  { id: "certin", label: "CERT-In technical report", route: "CERT-In report → retain reference with criminal lane", defaultDays: 7, basis: "operator_reminder", source: "CaseOps technical follow-up reminder; incident obligations vary by entity and incident type." },
  { id: "police_cyber", label: "Police / Cyber Cell", route: "Local Cyber Cell → supervisory route → BNSS remedy where appropriate", defaultDays: 14, basis: "operator_reminder", source: "CaseOps documentation follow-up reminder, not a statutory investigation deadline." },
  { id: "state_consumer", label: "State Consumer route", route: "Consumer filing / SCDRC process", defaultDays: 30, basis: "operator_reminder", source: "CaseOps reminder only. Court or commission procedure and dates are case-specific." },
];

export function calculateSlaState(dueAt: Date, now = new Date()) {
  const hoursRemaining = (dueAt.getTime() - now.getTime()) / 3_600_000;
  if (hoursRemaining < 0) return "escalation" as const;
  if (hoursRemaining <= 72) return "amber" as const;
  return "green" as const;
}
