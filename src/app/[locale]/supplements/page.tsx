import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSupplementCopy } from "@/lib/supplements/copy";
import { supplementLocale } from "@/lib/supplements/portal";
import { supplementPortalTarget } from "@/lib/supplements/portal-config";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getSupplementCopy(supplementLocale((await params).locale))("nav") };
}

export default async function SupplementsPage({ params }: Props) {
  redirect(supplementPortalTarget(supplementLocale((await params).locale)));
}
