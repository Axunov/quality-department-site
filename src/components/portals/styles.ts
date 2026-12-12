const border = "border border-[var(--border)]";
const surface = "bg-[var(--surface)] text-[var(--foreground)]";
const soft = "bg-[var(--surface-soft)]";
const heading = "text-2xl font-extrabold leading-tight sm:text-3xl";
const muted = "text-sm leading-relaxed text-[var(--muted)]";
const row = "flex flex-wrap items-end gap-3";
const field = "grid min-w-0 gap-1.5 text-sm font-semibold [&_:is(input,select,textarea)]:min-h-10 [&_:is(input,select,textarea)]:min-w-0 [&_:is(input,select,textarea)]:w-full [&_:is(input,select,textarea)]:rounded-lg [&_:is(input,select,textarea)]:border [&_:is(input,select,textarea)]:border-[var(--border)] [&_:is(input,select,textarea)]:bg-[var(--surface)] [&_:is(input,select,textarea)]:px-3 [&_:is(input,select,textarea)]:py-2 [&_:is(input,select,textarea)]:text-[var(--foreground)] [&_textarea]:min-h-20 [&_textarea]:resize-y";
const buttonBase = "inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-lg border px-3 py-2 text-center text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50";
const button = `${buttonBase} border-[var(--border)] ${surface} hover:border-[var(--primary-light)] aria-pressed:border-[var(--primary-light)] aria-pressed:bg-[var(--surface-soft)]`;
const primary = `${buttonBase} border-[var(--primary)] bg-[var(--primary)] !text-white hover:bg-[var(--primary-light)]`;
const card = `min-w-0 rounded-2xl ${border} ${surface}`;
const panel = `${card} p-4 sm:p-6 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_h3]:my-2 [&_h3]:font-bold [&_summary]:cursor-pointer [&_summary]:font-bold`;
const tag = "inline-block w-fit rounded-full border border-[var(--border)] bg-[var(--surface-soft)] px-2.5 py-1 text-sm font-bold";
const notice = `${soft} rounded-lg border-s-4 border-[var(--accent)] px-4 py-3 text-[var(--foreground)]`;
const error = "rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-red-950";
const accent = "text-[var(--primary)] [.dark_&]:text-blue-200";
const stack = "grid gap-3";
const grid = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] items-end gap-3";
const titlePanel = `${card} border-s-4 border-s-[var(--accent)] p-5 sm:p-8`;
const details = "cursor-pointer list-none [&::-webkit-details-marker]:hidden";
const table = "overflow-x-auto [&_table]:w-full [&_table]:border-collapse [&_thead]:bg-[var(--surface-soft)] [&_tbody_tr]:hover:bg-[var(--surface-soft)] [&_:is(th,td)]:border-b [&_:is(th,td)]:border-[var(--border)] [&_:is(th,td)]:p-2.5 [&_:is(th,td)]:text-start [&_:is(th,td)]:align-top [&_:is(th,td)]:text-sm [&_small]:block [&_small]:text-[var(--muted)]";

export const portalUi = { panel, primary, button, accent, titlePanel, heading, muted, field, row, card };

const supplementButtonBase = "inline-flex min-h-11 w-fit items-center justify-center gap-2 rounded-lg border px-3 py-2 text-center text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed";
const supplementButton = `${supplementButtonBase} border-blue-300 bg-blue-50 text-blue-950 enabled:hover:border-blue-500 enabled:hover:bg-blue-100 disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-600 [.dark_&]:border-blue-500/60 [.dark_&]:bg-[#1c3659] [.dark_&]:text-blue-100 [.dark_&]:enabled:hover:bg-[#284d79] [.dark_&]:disabled:border-slate-600 [.dark_&]:disabled:bg-slate-800 [.dark_&]:disabled:text-slate-300`;
const supplementPrimary = `${supplementButtonBase} border-[#174b9a] bg-[#174b9a] text-white shadow-sm enabled:hover:bg-[#123e80] aria-pressed:bg-[#123e80] aria-pressed:ring-2 aria-pressed:ring-blue-400 disabled:border-blue-300 disabled:bg-blue-100 disabled:text-blue-900 [.dark_&]:border-[#5281cd] [.dark_&]:bg-[#285cae] [.dark_&]:enabled:hover:bg-[#204b91] [.dark_&]:aria-pressed:bg-[#204b91] [.dark_&]:disabled:border-[#496a95] [.dark_&]:disabled:bg-[#263c59] [.dark_&]:disabled:text-blue-100`;

export const supplementStyles = {
  button:supplementButton, primary:supplementPrimary, row, field, grid, notice, error, panel, help:muted, stack:`mt-3 ${stack}`, status:tag,
  page:"grid gap-5 text-[var(--foreground)]",
  portalMain:"container-main py-5 sm:py-8",
  cabinetHero:`${titlePanel} grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] [&_h1]:text-2xl [&_h1]:font-extrabold sm:[&_h1]:text-3xl [&_p]:mt-1 [&_p]:text-[var(--muted)]`,
  readingHero:"!grid-cols-1 justify-items-start [&_p]:max-w-[66ch]",
  readingSource:"mt-1",
  textLink:`${accent} font-bold underline underline-offset-4`,
  tools:"flex flex-wrap items-center justify-between gap-2 has-[>:only-child]:justify-end",
  publicHero:`${card} grid overflow-hidden lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&_h1]:my-3 [&_h1]:text-3xl [&_h1]:font-extrabold sm:[&_h1]:text-4xl lg:[&_h1]:text-5xl`,
  publicHeroIntro:"grid content-center px-5 py-9 sm:p-10 [&_p]:max-w-[56ch] [&_p]:text-[var(--muted)]",
  heroLinks:"mt-5 flex flex-wrap gap-2 [&_a]:inline-flex [&_a]:items-center [&_a]:gap-2 [&_a]:rounded-lg [&_a]:border [&_a]:border-[var(--border)] [&_a]:px-3 [&_a]:py-2 [&_a]:text-sm [&_a]:font-bold [&_a]:hover:underline [&_a:first-child]:bg-[var(--primary)] [&_a:first-child]:!text-white",
  yearLabel:tag,
  rubricOverview:`${soft} p-5 sm:p-8 [&_li]:flex [&_li]:justify-between [&_li]:gap-2 [&_li]:border-t [&_li]:border-[var(--border)] [&_li]:py-2 [&_li]:text-sm`,
  overviewHeading:"flex items-center gap-2 font-bold",
  overviewScore:"my-4 flex items-end gap-3 [&_strong]:text-5xl [&_strong]:leading-none [&_strong]:tabular-nums",
  portalResources:"grid gap-3 sm:grid-cols-2 [&_a]:grid [&_a]:grid-cols-[auto_1fr_auto] [&_a]:items-center [&_a]:gap-3 [&_a]:rounded-xl [&_a]:border [&_a]:border-[var(--border)] [&_a]:bg-[var(--surface)] [&_a]:p-4 [&_a]:hover:border-[var(--primary-light)]",
  staffSection:"grid scroll-mt-28 gap-3 [&_h2]:flex [&_h2]:items-center [&_h2]:gap-2 [&_h2]:text-xl [&_h2]:font-bold",
  roleGrid:"grid gap-3 sm:grid-cols-2 lg:grid-cols-4",
  roleCard:`${card} grid gap-2 p-4 hover:border-[var(--primary-light)] [&_h3]:font-bold [&_p]:text-sm [&_p]:text-[var(--muted)]`,
  cardIcon:`grid size-10 shrink-0 place-items-center rounded-lg ${soft} ${accent}`,
  cardAction:accent,
  item:`${card} p-3 [overflow-wrap:anywhere] [&_p]:mt-1 [&_summary]:cursor-pointer [&_summary]:font-bold`,
  check:"flex items-start gap-2 text-sm [&_input]:mt-1 [&_input]:accent-[var(--primary)]",
  caseButton:"w-full justify-start text-start [overflow-wrap:anywhere]",
  metrics:"grid grid-cols-[repeat(auto-fit,minmax(min(100%,10rem),1fr))] gap-2",
  metric:`${soft} grid gap-1 rounded-xl p-3 text-sm [&_strong]:text-2xl [&_strong]:tabular-nums`,
  criterionList:"mt-3 grid list-none gap-2 p-0 [&_li]:grid [&_li]:gap-2 [&_li]:rounded-xl [&_li]:border [&_li]:border-[var(--border)] [&_li]:bg-[var(--surface-soft)] [&_li]:p-3",
  criterionHeading:"flex flex-wrap items-baseline gap-2",
  criterionDetail:"whitespace-pre-line leading-relaxed text-[var(--muted)]",
  criterionId:"text-sm font-bold tabular-nums text-[var(--muted)]",
  criterionPoints:`${accent} whitespace-nowrap text-sm font-bold tabular-nums`,
  reviewForm:"grid min-w-0 gap-4",
  reviewTotal:"sticky top-[var(--portal-sticky-offset)] z-10 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--primary)] px-4 py-2 font-bold text-white [&_strong]:text-2xl [&_strong]:tabular-nums",
  reviewSection:card,
  reviewSectionHeading:`${details} ${soft} grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-xl px-3 py-2.5 font-bold`,
  reviewList:"m-0 list-none p-0 [&>li+li]:border-t [&>li+li]:border-[var(--border)]",
  reviewCriterion:"min-w-0 scroll-mt-32 open:[&>summary]:bg-[var(--surface-soft)] open:[&>summary_svg]:rotate-180",
  reviewCriterionHeading:`${details} grid grid-cols-[1.6rem_minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-2.5 hover:bg-[var(--surface-soft)]`,
  reviewCriterionBody:"grid min-w-0 gap-3 p-3 md:grid-cols-[minmax(0,1fr)_minmax(9rem,31%)]",
  criterionMaterials:"grid min-w-0 content-start gap-2",
  criterionScoring:`${soft} grid min-w-0 content-start gap-2 rounded-lg p-3`,
  reviewBreakdown:"m-0 grid min-w-0 gap-2 border-0 p-0 [&_legend]:mb-2 [&_legend]:text-sm [&_legend]:font-bold",
  reviewActions:`${border} ${soft} grid gap-3 rounded-xl p-3`,
  evidenceNote:"border-s-2 border-[var(--accent)] ps-2 text-sm",
  evidenceIcon:"me-1 inline-block",
  workspaceIdentity:`my-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] py-2 [&_p]:text-sm [&_p]:text-[var(--muted)] [&>span]:text-sm [&>span]:font-bold`,
  workspaceSettings:`${border} mb-3 rounded-xl p-3 [&_summary]:cursor-pointer [&_summary]:font-bold [&_summary_svg]:me-2 [&_summary_svg]:inline-block open:[&>summary]:mb-2`,
  workspaceGrid:"grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(12rem,.55fr)_minmax(0,1.55fr)]",
  registry:`${border} ${soft} grid min-w-0 gap-2 rounded-xl p-3`,
  registryHeading:"flex items-center justify-between gap-2",
  iconButton:`${border} ${surface} ${accent} grid size-9 place-items-center rounded-lg`,
  registryCount:muted,
  registrySearch:`${border} ${surface} flex min-w-0 items-center gap-2 rounded-lg px-2 py-1.5 [&_svg]:shrink-0 [&_input]:min-w-0 [&_input]:w-full [&_input]:bg-transparent`,
  registryCase:`${border} ${surface} grid min-w-0 gap-1 rounded-lg p-2.5 text-start text-sm aria-pressed:border-[var(--primary-light)] aria-pressed:bg-[var(--surface-soft)] [&_span]:text-xs [&_span]:text-[var(--muted)]`,
  workspaceDetail:"min-w-0",
  workspaceEmpty:`${card} ${muted} grid min-h-32 content-center justify-items-start gap-2 p-5`,
};

export const rankingStyles = {
  panel, button, primary, field, row, stack, muted, notice, error, tag,
  main:"container-main py-5 sm:py-8",
  session:"my-4 flex flex-wrap items-center justify-between gap-3",
  tableHeader:"flex flex-wrap items-center justify-between gap-3",
  tableScroll:table,
  stats:"my-4 grid grid-cols-2 gap-3 md:grid-cols-4 [&>div]:rounded-xl [&>div]:border [&>div]:border-[var(--border)] [&>div]:bg-[var(--surface)] [&>div]:p-3 [&_dt]:text-sm [&_dt]:text-[var(--muted)] [&_dd]:text-2xl [&_dd]:font-bold [&_dd]:tabular-nums",
  filters:`my-3 ${grid}`,
  criterionForm:"my-3 grid items-end gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(4rem,.75fr)_minmax(4rem,.75fr)_auto_auto]",
  search:"flex items-center gap-2 [&_svg]:shrink-0",
  score:tag,
  editor:`${card} ${soft} my-3 grid gap-3 p-4`,
  tabs:"my-3 flex flex-wrap gap-2 border-b border-[var(--border)] pb-3 [&_button]:rounded-lg [&_button]:border [&_button]:border-[var(--border)] [&_button]:px-3 [&_button]:py-2 [&_button[aria-pressed=true]]:border-[var(--primary-light)] [&_button[aria-pressed=true]]:bg-[var(--surface-soft)] [&_button[aria-pressed=true]]:font-bold",
  publicationBanner:`${notice} my-3 flex flex-wrap items-center gap-3`,
  blocks:"my-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3 [&>div]:rounded-lg [&>div]:bg-[var(--surface-soft)] [&>div]:p-3 [&_dt]:font-bold [&_dd]:text-sm [&_dd]:text-[var(--muted)]",
  rosterList:"my-3 grid list-none gap-1 [&_li]:flex [&_li]:flex-wrap [&_li]:items-center [&_li]:justify-between [&_li]:gap-2 [&_li]:border-b [&_li]:border-[var(--border)] [&_li]:py-2 [&_small]:block [&_small]:text-[var(--muted)]",
};
