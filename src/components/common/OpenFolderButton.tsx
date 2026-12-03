import { ActionIcon, Tooltip } from "@mantine/core";
import { IconFolder } from "@tabler/icons-react";
import { platform } from "@tauri-apps/plugin-os";
import { openPath } from "@tauri-apps/plugin-opener";
import { useTranslation } from "react-i18next";
import { getDatabasesDir, getEnginesDir, getPuzzlesDir } from "@/utils/directories";

function isMobileOs(): boolean {
  try {
    const p = platform();
    return p === "android" || p === "ios";
  } catch {
    return false;
  }
}

function OpenFolderButton({
  base,
  folder,
}: {
  base?: "Database" | "Document" | "Engines" | "Puzzles";
  folder: string;
}) {
  const { t } = useTranslation();

  if (isMobileOs()) {
    return null;
  }

  async function openAppDirData() {
    let dir = folder;
    if (base === "Database") {
      dir = await getDatabasesDir();
    }
    if (base === "Engines") {
      dir = await getEnginesDir();
    }
    if (base === "Puzzles") {
      dir = await getPuzzlesDir();
    }
    await openPath(dir);
  }
  return (
    <Tooltip label={t("Common.OpenFolder")}>
      <ActionIcon onClick={() => openAppDirData()}>
        <IconFolder size="1.5rem" />
      </ActionIcon>
    </Tooltip>
  );
}

export default OpenFolderButton;
