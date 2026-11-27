import React, { useEffect, useState } from "react";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import {
  Alert,
  Button,
  Divider,
  Group,
  Modal,
  SegmentedControl,
  Select,
  Slider,
  Stack,
  Text,
} from "@mantine/core";
import {
  IconDownload,
  IconFolderOpen,
  IconSwords,
  IconUpload,
} from "@tabler/icons-react";
import {
  exportCoachTemplateViaDialog,
  importCoachPackViaDialog,
  openCoachesFolder,
} from "../personas/loadUserPacks";
import { resolvePreferredOpponentEngine } from "../opponent/selectEngine";
import type { AssistanceLevel, CoachPersona } from "../personas/types";
import type { EngineSettings } from "@/utils/engines";
import { isMaiaEngine } from "@/utils/engines";
import { CoachPicker } from "./CoachPicker";

export interface CoachGameConfig {
  coach: CoachPersona;
  color: "white" | "black" | "random";
  elo: number;
  assistanceLevel: AssistanceLevel;
  timeControl?: string;
  opponentEngineId?: string;
}

export interface CoachSetupDialogProps {
  opened: boolean;
  onClose: () => void;
  coaches: CoachPersona[];
  initialCoach: CoachPersona;
  initialElo?: number;
  initialAssistance?: AssistanceLevel;
  availableLocalEngines?: Array<{
    id: string;
    name: string;
    elo?: number | null;
    settings?: EngineSettings | null;
  }>;
  initialOpponentEngineId?: string;
  packWarnings?: Array<{ file: string; error: string }>;
  onUserPackImported?: (coach: CoachPersona) => void;
  onStartGame: (config: CoachGameConfig) => void;
}

export const CoachSetupDialog: React.FC<CoachSetupDialogProps> = ({
  opened,
  onClose,
  coaches,
  initialCoach,
  initialElo,
  initialAssistance = "friendly",
  availableLocalEngines = [],
  initialOpponentEngineId,
  packWarnings = [],
  onUserPackImported,
  onStartGame,
}) => {
  const [selectedCoach, setSelectedCoach] = useState<CoachPersona>(initialCoach);
  const [color, setColor] = useState<"white" | "black" | "random">("white");
  const [elo, setElo] = useState<number>(initialElo ?? initialCoach.elo.default);
  const [assistance, setAssistance] = useState<AssistanceLevel>(initialAssistance);
  const [opponentEngineId, setOpponentEngineId] = useState<string>(
    initialOpponentEngineId ?? "auto"
  );
  const [importFeedback, setImportFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  useEffect(() => {
    setSelectedCoach(initialCoach);
  }, [initialCoach]);

  const handleCoachChange = (coach: CoachPersona) => {
    setSelectedCoach(coach);
    setElo((prev) => Math.max(coach.elo.min, Math.min(coach.elo.max, prev)));
  };

  const handleImportPack = async () => {
    setImportFeedback(null);
    const res = await importCoachPackViaDialog();
    if (res.cancelled) return;
    if (res.error) {
      setImportFeedback({ type: "error", text: `Errore import: ${res.error}` });
      return;
    }
    if (res.imported) {
      onUserPackImported?.(res.imported);
      setSelectedCoach(res.imported);
      setElo(res.imported.elo.default);
      setImportFeedback({
        type: "success",
        text: `Coach "${res.imported.displayName}" importato con successo!`,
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

  const handleStart = () => {
    let finalColor = color;
    if (finalColor === "random") {
      finalColor = Math.random() < 0.5 ? "white" : "black";
    }

    onStartGame({
      coach: selectedCoach,
      color: finalColor,
      elo,
      assistanceLevel: assistance,
      timeControl: "none",
      opponentEngineId: opponentEngineId === "auto" ? undefined : opponentEngineId,
    });
    onClose();
  };

  const isMobile = useMobileLayout() !== "desktop";

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      fullScreen={isMobile}
      title={
        <Text fw={700} size="lg">
          Allenamento con Coach
        </Text>
      }
      size="xl"
      radius={isMobile ? 0 : "md"}
    >
      <Stack gap="md">
        <div>
          <Group justify="space-between" align="center" mb="xs" wrap="wrap">
            <Text fw={600} size="sm">
              1. Scegli o Importa il tuo Coach
            </Text>
            <Group gap="xs">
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
              <Button
                variant="subtle"
                size="xs"
                color="gray"
                leftSection={<IconFolderOpen size={14} />}
                onClick={() => openCoachesFolder()}
              >
                Cartella Pack
              </Button>
            </Group>
          </Group>

          {importFeedback && (
            <Alert
              color={importFeedback.type === "error" ? "red" : "green"}
              mb="xs"
              withCloseButton
              onClose={() => setImportFeedback(null)}
            >
              {importFeedback.text}
            </Alert>
          )}

          {packWarnings.length > 0 && (
            <Alert color="yellow" mb="xs" title="Avvisi su alcuni Pack locali">
              {packWarnings.map((w) => `${w.file}: ${w.error}`).join(" | ")}
            </Alert>
          )}

          <CoachPicker
            coaches={coaches}
            selectedCoachId={selectedCoach.id}
            onSelectCoach={handleCoachChange}
          />
        </div>

        <Divider />

        <Group grow align="flex-start">
          <Stack gap="xs">
            <Text fw={600} size="sm">
              Colore
            </Text>
            <SegmentedControl
              value={color}
              onChange={(val) => setColor(val as "white" | "black" | "random")}
              data={[
                { label: "Bianco", value: "white" },
                { label: "Casuale", value: "random" },
                { label: "Nero", value: "black" },
              ]}
            />
          </Stack>

          <Stack gap="xs">
            <Text fw={600} size="sm">
              Modalità di Assistenza
            </Text>
            <SegmentedControl
              value={assistance}
              onChange={(val) => setAssistance(val as AssistanceLevel)}
              data={[
                { label: "Sfida", value: "challenge" },
                { label: "Amichevole", value: "friendly" },
                { label: "Assistita", value: "assisted" },
              ]}
            />
          </Stack>
        </Group>

        <div>
          <Group justify="space-between" mb="xs">
            <Text fw={600} size="sm">
              Forza del Coach (Elo stimato)
            </Text>
            <Text fw={700} size="sm" c="blue">
              {elo}
            </Text>
          </Group>
          <Slider
            min={selectedCoach.elo.min}
            max={selectedCoach.elo.max}
            step={25}
            value={elo}
            onChange={setElo}
            marks={[
              { value: selectedCoach.elo.min, label: `${selectedCoach.elo.min}` },
              { value: selectedCoach.elo.default, label: `Def (${selectedCoach.elo.default})` },
              { value: selectedCoach.elo.max, label: `${selectedCoach.elo.max}` },
            ]}
          />
        </div>

        {availableLocalEngines.length > 1 && (() => {
          const autoResolved = resolvePreferredOpponentEngine(
            availableLocalEngines,
            selectedCoach,
            elo,
            "auto"
          );
          const autoUsesMaia = !!(autoResolved && isMaiaEngine(autoResolved));
          const autoLabel = autoUsesMaia
            ? `Automatico (${autoResolved.name} — stile umano per ${selectedCoach.displayName})`
            : `Automatico (${autoResolved?.name ?? "Stockfish"} + Stile Coach)`;
          return (
            <Select
              label="Motore per il Bot avversario (opzionale)"
              description={
                selectedCoach.preferredEngine === "maia"
                  ? `${selectedCoach.displayName} usa automaticamente Maia Chess (Nodes = 1) per gioco umano; Stockfish resta Analista per Eval Bar e simbolini.`
                  : "Puoi usare Maia Chess o Rodent IV come avversario, mentre Stockfish resta Analista per Eval Bar e simbolini."
              }
              value={opponentEngineId}
              onChange={(val) => setOpponentEngineId(val ?? "auto")}
              data={[
                { value: "auto", label: autoLabel },
                ...availableLocalEngines.map((e) => ({
                  value: e.id,
                  label: e.name,
                })),
              ]}
            />
          );
        })()}

        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose}>
            Annulla
          </Button>
          <Button
            color="green"
            size="md"
            leftSection={<IconSwords size={18} />}
            onClick={handleStart}
          >
            Inizia Partita
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
