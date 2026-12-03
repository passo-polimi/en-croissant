import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, Group, Stack, Text } from "@mantine/core";
import { IconDownload, IconFolderOpen, IconUpload } from "@tabler/icons-react";
import { platform } from "@tauri-apps/plugin-os";
import { useAtom } from "jotai";
import { mergeCoachPersonas } from "../personas/registry";
import {
  exportCoachTemplateViaDialog,
  importCoachPackViaDialog,
  loadUserCoachPacks,
  openCoachesFolder,
} from "../personas/loadUserPacks";
import {
  coachUserPackWarningsAtom,
  coachUserPacksAtom,
  selectedCoachIdAtom,
} from "../state/coach";
import { CoachPicker } from "./CoachPicker";

export const CoachSettingsSection: React.FC = () => {
  const [selectedCoachId, setSelectedCoachId] = useAtom(selectedCoachIdAtom);
  const [userPacks, setUserPacks] = useAtom(coachUserPacksAtom);
  const [packWarnings, setPackWarnings] = useAtom(coachUserPackWarningsAtom);
  const [importFeedback, setImportFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  useEffect(() => {
    void loadUserCoachPacks().then((res) => {
      setUserPacks(res.packs);
      setPackWarnings(res.warnings);
    });
  }, [setUserPacks, setPackWarnings]);

  const allCoaches = useMemo(() => mergeCoachPersonas(userPacks), [userPacks]);
  const activeCoach = useMemo(
    () => allCoaches.find((c) => c.id === selectedCoachId) ?? allCoaches[0],
    [allCoaches, selectedCoachId],
  );

  let isMobileOs = false;
  try {
    const p = platform();
    isMobileOs = p === "android" || p === "ios";
  } catch {
    isMobileOs = false;
  }

  const handleImportPack = async () => {
    setImportFeedback(null);
    const res = await importCoachPackViaDialog();
    if (res.cancelled) return;
    if (res.error) {
      setImportFeedback({ type: "error", text: `Errore import: ${res.error}` });
      return;
    }
    if (res.imported) {
      const imported = res.imported;
      setUserPacks((prev) => [...prev.filter((p) => p.id !== imported.id), imported]);
      setSelectedCoachId(imported.id);
      setImportFeedback({
        type: "success",
        text: `Coach "${imported.displayName}" importato e selezionato!`,
      });
    }
  };

  const handleExportTemplate = async () => {
    const ok = await exportCoachTemplateViaDialog();
    if (ok) {
      setImportFeedback({
        type: "success",
        text: "Template JSON esportato! Modificalo e re-importalo per aggiungere nuovi coach.",
      });
    }
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center" wrap="wrap">
        <Text fw={600} size="sm">
          Coach attivo e pacchetti personalizzati
        </Text>
        <Group gap="xs" wrap="wrap">
          <Button
            variant="light"
            size="xs"
            leftSection={<IconUpload size={14} />}
            onClick={handleImportPack}
          >
            Importa Coach (.json)
          </Button>
          <Button
            variant="subtle"
            size="xs"
            leftSection={<IconDownload size={14} />}
            onClick={handleExportTemplate}
          >
            Template JSON
          </Button>
          {!isMobileOs && (
            <Button
              variant="subtle"
              size="xs"
              color="gray"
              leftSection={<IconFolderOpen size={14} />}
              onClick={() => openCoachesFolder()}
            >
              Cartella Pack
            </Button>
          )}
        </Group>
      </Group>

      {importFeedback && (
        <Alert
          color={importFeedback.type === "error" ? "red" : "green"}
          withCloseButton
          onClose={() => setImportFeedback(null)}
        >
          {importFeedback.text}
        </Alert>
      )}

      {packWarnings.length > 0 && (
        <Alert color="yellow" title="Avvisi su alcuni Pack locali">
          {packWarnings.map((w) => `${w.file}: ${w.error}`).join(" | ")}
        </Alert>
      )}

      <CoachPicker
        coaches={allCoaches}
        selectedCoachId={activeCoach.id}
        onSelectCoach={(coach) => setSelectedCoachId(coach.id)}
      />
    </Stack>
  );
};
