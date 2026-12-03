import React, { useEffect, useState } from "react";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import {
  Badge,
  Button,
  Divider,
  Group,
  Modal,
  Paper,
  SegmentedControl,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Text,
} from "@mantine/core";
import { IconSwords } from "@tabler/icons-react";
import { resolvePreferredOpponentEngine } from "../opponent/selectEngine";
import type { AssistanceLevel, CoachPersona } from "../personas/types";
import type { EngineSettings } from "@/utils/engines";
import { isMaiaEngine } from "@/utils/engines";
import { CoachAvatar } from "./CoachAvatar";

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
  coaches?: CoachPersona[];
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
  initialCoach,
  initialElo,
  initialAssistance = "friendly",
  availableLocalEngines = [],
  initialOpponentEngineId,
  onStartGame,
}) => {
  const [selectedCoach, setSelectedCoach] = useState<CoachPersona>(initialCoach);
  const [color, setColor] = useState<"white" | "black" | "random">("white");
  const [elo, setElo] = useState<number>(initialElo ?? initialCoach.elo.default);
  const [assistance, setAssistance] = useState<AssistanceLevel>(initialAssistance);
  const [opponentEngineId, setOpponentEngineId] = useState<string>(
    initialOpponentEngineId ?? "auto",
  );

  useEffect(() => {
    setSelectedCoach(initialCoach);
    setElo((prev) => Math.max(initialCoach.elo.min, Math.min(initialCoach.elo.max, prev)));
  }, [initialCoach]);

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
      size="lg"
      radius={isMobile ? 0 : "md"}
    >
      <Stack gap="md">
        <Paper withBorder p="sm" radius="md">
          <Group gap="sm" wrap="nowrap" align="center">
            <CoachAvatar
              coachId={selectedCoach.id}
              avatar={selectedCoach.avatar}
              displayName={selectedCoach.displayName}
              mood="neutral"
              size={44}
              accentColor={selectedCoach.accent}
            />
            <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
              <Group gap="xs" wrap="nowrap">
                <Text fw={700} size="sm" truncate>
                  {selectedCoach.displayName}
                </Text>
                <Badge size="xs" variant="light" color={selectedCoach.accent || "teal"}>
                  {selectedCoach.badge}
                </Badge>
              </Group>
              <Text size="xs" c="dimmed" truncate>
                {selectedCoach.subtitle}
              </Text>
            </Stack>
          </Group>
        </Paper>

        <Divider />

        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <Stack gap="xs">
            <Text fw={600} size="sm">
              Colore
            </Text>
            <SegmentedControl
              fullWidth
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
              fullWidth
              value={assistance}
              onChange={(val) => setAssistance(val as AssistanceLevel)}
              data={[
                { label: "Sfida", value: "challenge" },
                { label: "Amichevole", value: "friendly" },
                { label: "Assistita", value: "assisted" },
              ]}
            />
          </Stack>
        </SimpleGrid>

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
            mb="lg"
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

        {availableLocalEngines.length > 1 &&
          (() => {
            const autoResolved = resolvePreferredOpponentEngine(
              availableLocalEngines,
              selectedCoach,
              elo,
              "auto",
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

        <Group justify="flex-end" grow={isMobile} mt="md">
          <Button variant="default" size={isMobile ? "md" : "sm"} onClick={onClose}>
            Annulla
          </Button>
          <Button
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
