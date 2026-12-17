import { redirect } from "next/navigation";
import { portalPath, supplementLocale } from "@/lib/supplements/portal";

export default async function RetiredPage({params}:{params:Promise<{locale:string}>}) {
  redirect(portalPath(supplementLocale((await params).locale), "documents"));
}
