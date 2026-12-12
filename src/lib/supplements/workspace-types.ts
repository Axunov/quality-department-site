import type { Scores } from "./faculty";

export type Role = "teacher" | "admin" | "expert" | "council" | "accountant";
export const staffRoles = ["expert", "council", "accountant"] as const;
export type StaffRole = typeof staffRoles[number];
export type StaffEnrollment = { email: string; role: StaffRole };
export type Status = "draft" | "submitted" | "revision" | "reviewed" | "approved" | "denied";
export type Profile = { id: string; name: string; department: string; role: Role; active: boolean; email?: string };
export type Evidence = { criterion: string; note: string; documents: string[] };
export type ReviewDraft = {
  scores: Scores; breakdown: Scores; survey: boolean; defense_bonus: number; award_bonus: number; note: string; ref: string;
  editor?: string; updated_at?: string;
};
export const emptyReview: ReviewDraft = {scores:{},breakdown:{},survey:true,defense_bonus:0,award_bonus:0,note:"",ref:""};
export type Application = {
  id: string; owner_id: string; name: string; department: string; faculty: string; position: string; academic_year: string;
  status: Status; evidence: Evidence[]; experts: string[]; history: { action: string; created_at: string; previous_decision_ref?: string | null }[];
  reviewer_name?: string | null; review_ref: string | null; review_note: string | null; scores: Scores | null; total: number | null;
  defense_bonus: number | null; award_bonus: number | null;
  can_claim?: boolean; approved_summary?: boolean; review_version?: number; review_draft?: ReviewDraft | null; can_finalize?: boolean; booked_at?: string | null; decision_by?: string | null; decision_ref: string | null; decision_note: string | null; booked_ref: string | null;
};
export type Payment = Pick<Application, "id" | "name" | "department" | "academic_year" | "total" | "decision_ref" | "booked_ref">;
export type State = { registration_role?: StaffRole | null; staff_enrollments?: StaffEnrollment[]; profile: Profile | null; staff_email_confirmation_required?: boolean; people: Profile[]; applications: Application[]; payments: Payment[] };
export type Run = <Action extends Mutation>(command: Action, data: Inputs[Action]) => Promise<void>;

export type CaseId = { id: string };
export type CaseDetails = { faculty: string; position: string };
export type ReviewDecision = CaseId & { ref: string; note: string };
export interface Inputs {
  state: { scope: Role };
  onboard: { name: string; department: string };
  create: CaseDetails;
  case_details: CaseId & CaseDetails;
  staff_enroll: { email: string; role: string };
  staff_cancel: { email: string };
  person: { person: string; role: string; active: boolean };
  claim: CaseId;
  assign: CaseId & { experts: string[] };
  release_review: CaseId;
  reopen_review: CaseId & { note: string };
  evidence: CaseId & { criterion: string; note: string; files: string[] };
  remove_file: CaseId & { criterion: string; file: string };
  submit: CaseId;
  approve: ReviewDecision;
  deny: ReviewDecision;
  revision: ReviewDecision & { version: number };
  save_review: ReviewDecision & { version: number; scores: Scores; breakdown: Scores; survey: boolean; defense_bonus: number; award_bonus: number };
  review: Inputs["save_review"];
  book: CaseId & { ref: string };
}
export type Mutation = Exclude<keyof Inputs, "state">;
