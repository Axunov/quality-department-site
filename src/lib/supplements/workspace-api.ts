import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { detectEvidenceFile } from "./documents";
import { evidenceUploads } from "./faculty";
import type { Application, Inputs, State } from "./workspace-types";

export type Upload = (app: Application, files: File[]) => Promise<string[]>;

export function createWorkspaceClient(url: string, publishableKey: string) {
  return createClient(url, publishableKey, {
    auth: { storageKey: "okko-faculty-evaluation-auth", flowType: "implicit" },
  });
}

export function workspaceRpc(client: SupabaseClient) {
  return async function execute<Action extends keyof Inputs>(op: Action, p: Inputs[Action]) {
    const { data, error } = await client.rpc("faculty_evaluation", { op, p });
    if (error) throw new Error(error.message);
    return data as Action extends "state" ? State : { id?: string } | null;
  };
}

export const uploadEvidence = async (client: SupabaseClient, app: Application, files: File[]) => {
  if (!files.length || files.length > 5) throw new Error("fileError");
  const validated = await Promise.all(files.map(async file => {
    const format = await detectEvidenceFile(file);
    if (!format) throw new Error("fileError");
    return { file, format };
  }));
  const paths: string[] = [];
  for (const { file, format } of validated) {
    const path = `${app.owner_id}/${app.id}/${crypto.randomUUID()}.${format.extension}`;
    const { error } = await client.storage.from(evidenceUploads).upload(path, file, {
      contentType: format.mime, upsert: false, cacheControl: "0",
    });
    if (error) throw new Error("invalid_file");
    paths.push(path);
  }
  return paths;
};

export async function evidenceUrl(client: SupabaseClient, file: string, download: boolean) {
  const { data, error } = await client.storage.from(evidenceUploads).createSignedUrl(file, 30,
    download ? { download: "evidence." + (file.split(".").at(-1) ?? "pdf") } : undefined);
  if (error) throw new Error("invalid_file");
  return data.signedUrl;
}
