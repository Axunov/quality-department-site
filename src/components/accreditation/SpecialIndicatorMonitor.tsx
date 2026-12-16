"use client";

import { specialIndicators } from "@/lib/accreditation/specialData";
import { IndicatorRegistry, type RegistryProps } from "./IndicatorRegistry";

export default function SpecialIndicatorMonitor(props: RegistryProps & { projectCode: string }) {
  const l = props.locale;
  return <IndicatorRegistry key={JSON.stringify(props)} {...props} indicators={specialIndicators.map(item=>({
    code:item.code, chapter:item.chapter[l], criterion:item.criterion[l], indicator:item.indicator[l],
    evidence:item.evidence[l], responsible:[item.main[l],item.co[l]].filter(Boolean).join(" · "),
  }))} />;
}
