import { coachPersonaSchema, type CoachPersona } from "./types";

export interface UserPackLoadResult {
  packs: CoachPersona[];
  warnings: Array<{ file: string; error: string }>;
}

/**
 * Loads and validates custom coach persona packs from the user's local directory.
 * If running in a non-Tauri environment (e.g. unit tests or web preview), returns an empty list.
 */
export async function loadUserCoachPacks(): Promise<UserPackLoadResult> {
  const result: UserPackLoadResult = {
    packs: [],
    warnings: [],
  };

  try {
    // Dynamic import to avoid hard crashes in non-Tauri / test environments
    const { appDataDir, resolve } = await import("@tauri-apps/api/path");
    const { exists, mkdir, readDir, readTextFile } = await import(
      "@tauri-apps/plugin-fs"
    );

    const baseDir = await appDataDir();
    const coachesDir = await resolve(baseDir, "coaches");

    const dirExists = await exists(coachesDir);
    if (!dirExists) {
      await mkdir(coachesDir, { recursive: true });
      return result;
    }

    const entries = await readDir(coachesDir);

    for (const entry of entries) {
      if (entry.isFile && entry.name.endsWith(".json")) {
        const filePath = await resolve(coachesDir, entry.name);
        try {
          const rawText = await readTextFile(filePath);
          const parsed = JSON.parse(rawText);
          const parseResult = coachPersonaSchema.safeParse(parsed);

          if (parseResult.success) {
            result.packs.push({
              ...parseResult.data,
              isCustom: true,
            });
          } else {
            result.warnings.push({
              file: entry.name,
              error: parseResult.error.issues
                .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
                .join("; "),
            });
          }
        } catch (err) {
          result.warnings.push({
            file: entry.name,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    }
  } catch {
    // Non-Tauri environment or FS error; safely return empty packs
  }

  return result;
}
