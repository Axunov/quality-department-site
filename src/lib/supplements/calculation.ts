import criteria from "./criteria.json";

export const supplementCriteria = criteria;
export const degreeCap = { phd: 30, dsc: 60 } as const;
export type Degree = keyof typeof degreeCap;
export type Kind = "monthly" | "one_time";
export type EvidenceInput = { criterion: string; authors: number };

export function criterionLimit(criterion: string, authors: number) {
  const rule = criteria.find(item => item.id === criterion);
  if (!rule || !Number.isInteger(authors) || authors < 1) return 0;
  return Math.floor(rule.limit * 100 / (rule.shared ? authors : 1)) / 100;
}

export function estimate(degree: Degree, entries: EvidenceInput[]) {
  const grouped = new Map<string, { kind: string; total: number; cap: number }>();
  for (const entry of entries) {
    const rule = criteria.find(item => item.id === entry.criterion);
    if (!rule) continue;
    const group = grouped.get(rule.group) ?? { kind: rule.kind, total: 0, cap: (rule.groupLimit ?? degreeCap[degree]) * 100 };
    group.total += Math.round(criterionLimit(entry.criterion, entry.authors) * 100);
    grouped.set(rule.group, group);
  }
  let monthly = 0;
  let oneTime = 0;
  for (const { kind, total, cap } of grouped.values()) {
    if (kind === "monthly") monthly += Math.min(total, cap);
    else oneTime += Math.min(total, cap);
  }
  const cap = degreeCap[degree] * 100;
  return { monthly: Math.min(monthly, cap) / 100, oneTime: Math.min(oneTime, cap) / 100, combined: Math.min(monthly + oneTime, cap) / 100 };
}
