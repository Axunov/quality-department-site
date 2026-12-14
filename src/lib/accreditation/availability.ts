// Set to "1" in the deployment environment to reopen accreditation.
export const accreditationEnabled = process.env.NEXT_PUBLIC_ACCREDITATION_ENABLED === "1";

export function isAccreditationApi(path: string) {
  return /^\/api\/(?:admin\/)?accreditation(?:\/|$)/.test(path);
}

export function isAccreditationPage(path: string) {
  return /^\/(?:ru\/|uz\/|en\/)?(?:admin\/)?accreditation(?:\/|$)/.test(path);
}
