"use client";

import { complexIndicators } from "@/lib/accreditation/complexData";
import { complexIndicatorsEn } from "@/lib/accreditation/complexDataEn";
import { complexIndicatorsUz } from "@/lib/accreditation/complexDataUz";
import { IndicatorRegistry, type RegistryProps } from "./IndicatorRegistry";

const indicators = {ru:complexIndicators,uz:complexIndicatorsUz,en:complexIndicatorsEn};

export default function ComplexIndicatorMonitor(props: RegistryProps) {
  return <IndicatorRegistry key={JSON.stringify(props)} {...props} projectCode="complex" indicators={indicators[props.locale]} />;
}
