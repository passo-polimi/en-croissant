import { gothamchessPersona } from "./packs/gothamchess";
import { validatePersonaPack } from "./registry";
import { coachPersonaSchema, type CoachPersona } from "./types";

export interface UserPackLoadResult {
  packs: CoachPersona[];
  warnings: Array<{ file: string; error: string }>;
}

/**
 * Resolves a local asset relative path (inside `appDataDir/coaches/`) into a Tauri asset URL.
 */
async function resolveCoachAssetUrls(
  persona: CoachPersona,
  coachesDir: string
): Promise<CoachPersona> {
  try {
    const { resolve } = await import("@tauri-apps/api/path");
    const { convertFileSrc } = await import("@tauri-apps/api/core");

    const updated = { ...persona };

    if (
      updated.avatar.kind === "image" &&
      !updated.avatar.src.startsWith("http") &&
      !updated.avatar.src.startsWith("data:") &&
      !updated.avatar.src.startsWith("asset:")
    ) {
      const absAvatarPath = await resolve(coachesDir, updated.avatar.src);
      updated.avatar = {
        ...updated.avatar,
        src: convertFileSrc(absAvatarPath),
      };
    }

    if (updated.customAudio) {
      const resolvedAudio: typeof updated.customAudio = {};
      for (const [eventKey, paths] of Object.entries(updated.customAudio)) {
        if (!paths) continue;
        resolvedAudio[eventKey as keyof typeof resolvedAudio] = await Promise.all(
          paths.map(async (p) => {
            if (p.startsWith("http") || p.startsWith("asset:") || p.startsWith("data:")) {
              return p;
            }
            const absAudioPath = await resolve(coachesDir, p);
            return convertFileSrc(absAudioPath);
          })
        );
      }
      updated.customAudio = resolvedAudio;
    }

    return updated;
  } catch {
    return persona;
  }
}

/**
 * Loads and validates custom coach persona packs from `appDataDir/coaches/*.json`.
 * If running in a non-Tauri environment (unit tests / web), returns an empty list.
 */
export async function loadUserCoachPacks(): Promise<UserPackLoadResult> {
  const result: UserPackLoadResult = {
    packs: [],
    warnings: [],
  };

  try {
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
            const resolved = await resolveCoachAssetUrls(parseResult.data, coachesDir);
            result.packs.push({
              ...resolved,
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

/**
 * Opens a Tauri file picker to import a `.json` coach pack into `appDataDir/coaches/`.
 */
export async function importCoachPackViaDialog(): Promise<{
  imported?: CoachPersona;
  error?: string;
  cancelled?: boolean;
}> {
  try {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const { appDataDir, resolve } = await import("@tauri-apps/api/path");
    const { exists, mkdir, readTextFile, writeTextFile } = await import(
      "@tauri-apps/plugin-fs"
    );

    const selected = await open({
      multiple: false,
      filters: [{ name: "Coach Persona JSON", extensions: ["json"] }],
    });

    if (!selected || typeof selected !== "string") {
      return { cancelled: true };
    }

    const raw = await readTextFile(selected);
    const parsed = JSON.parse(raw);
    const validation = validatePersonaPack(parsed);

    if (!validation.success || !validation.data) {
      return { error: validation.error ?? "Schema JSON non valido" };
    }

    const baseDir = await appDataDir();
    const coachesDir = await resolve(baseDir, "coaches");
    if (!(await exists(coachesDir))) {
      await mkdir(coachesDir, { recursive: true });
    }

    const targetPath = await resolve(coachesDir, `${validation.data.id}.json`);
    await writeTextFile(targetPath, JSON.stringify(validation.data, null, 2));

    const resolved = await resolveCoachAssetUrls(validation.data, coachesDir);
    return {
      imported: {
        ...resolved,
        isCustom: true,
      },
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Exports a starter Coach JSON template based on GothamChess so users can easily
 * add other coaches (e.g., Danny, Hikaru, Magnus, Anna) using the exact same schema.
 */
export async function exportCoachTemplateViaDialog(): Promise<boolean> {
  try {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeTextFile } = await import("@tauri-apps/plugin-fs");

    const filePath = await save({
      defaultPath: "custom-coach-template.json",
      filters: [{ name: "Coach Persona JSON", extensions: ["json"] }],
    });
    if (!filePath) return false;

    const template: CoachPersona = {
      ...gothamchessPersona,
      id: "my_custom_coach",
      displayName: "Nuovo Coach",
      subtitle: "Coach Personalizzato",
      badge: "GM",
      tagline: "Descrivi qui lo stile e la personalità del coach.",
      isCustom: true,
    };

    if (filePath.startsWith("content://")) {
      const { commands } = await import("@/bindings");
      const { unwrap } = await import("@/utils/unwrap");
      unwrap(await commands.writeTextToPath(filePath, JSON.stringify(template, null, 2), false));
    } else {
      await writeTextFile(filePath, JSON.stringify(template, null, 2));
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens the local `appDataDir/coaches` directory in the OS file explorer.
 */
export async function openCoachesFolder(): Promise<void> {
  try {
    const { appDataDir, resolve } = await import("@tauri-apps/api/path");
    const { exists, mkdir } = await import("@tauri-apps/plugin-fs");
    const { openPath } = await import("@tauri-apps/plugin-opener");

    const baseDir = await appDataDir();
    const coachesDir = await resolve(baseDir, "coaches");
    if (!(await exists(coachesDir))) {
      await mkdir(coachesDir, { recursive: true });
    }
    await openPath(coachesDir);
  } catch (err) {
    console.error("Failed to open coaches folder:", err);
  }
}
