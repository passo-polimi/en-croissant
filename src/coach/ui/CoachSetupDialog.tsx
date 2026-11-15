import React, { useState } from "react";
import {
  Button,
  Divider,
  Group,
  Modal,
  SegmentedControl,
  Slider,
  Stack,
  Switch,
  Text,
} from "@mantine/core";
import { IconDeviceGamepad2, IconPlayCard, IconSwords } from "@tabler/icons-react";
import type { AssistanceLevel, CoachPersona } from "../personas/types";
import { CoachPicker } from "./CoachPicker";

export interface CoachGameConfig {
  coach: CoachPersona;
  color: "white" | "black" | "random";
  elo: number;
  assistanceLevel: AssistanceLevel;
  timeControl?: string; // e.g. "none", "5+3", "10+0"
}

export interface CoachSetupDialogProps {
  opened: boolean;
  onClose: () => void;
  coaches: CoachPersona[];
  initialCoach: CoachPersona;
  initialElo?: number;
  initialAssistance?: AssistanceLevel;
  onStartGame: (config: CoachGameConfig) => void;
}

export const CoachSetupDialog: React.FC<CoachSetupDialogProps> = ({
  opened,
  onClose,
  coaches,
  initialCoach,
  initialElo,
  initialAssistance = "friendly",
  onStartGame,
}) => {
  const [selectedCoach, setSelectedCoach] = useState<CoachPersona>(initialCoach);
  const [color, setColor] = useState<"white" | "black" | "random">("white");
  const [elo, setElo] = useState<number>(initialElo ?? initialCoach.elo.default);
  const [assistance, setAssistance] = useState<AssistanceLevel>(initialAssistance);
  const [timeControl, setTimeControl] = useState<string>("none");

  const handleCoachChange = (coach: CoachPersona) => {
    setSelectedCoach(coach);
    // Keep Elo within the coach's allowed range
    setElo(Math.max(coach.elo.min, Math.min(coach.elo.max, elo)));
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
      timeControl,
    });
    onClose();
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        <Text fw={700} size="lg">
          Allenamento con Coach
        </Text>
      }
      size="xl"
      radius="md"
    >
      <Stack gap="md">
        {/* Step 1: Select Coach */}
        <div>
          <Text fw={600} size="sm" mb="xs">
            1. Scegli il tuo Coach
          </Text>
          <CoachPicker
            coaches={coaches}
            selectedCoachId={selectedCoach.id}
            onSelectCoach={handleCoachChange}
          />
        </div>

        <Divider />

        {/* Step 2: Settings (Color, Elo, Assistance) */}
        <Group grow align="flex-start">
          {/* Color selection */}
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

          {/* Assistance level */}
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

        {/* Elo Slider */}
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

        {/* Actions */}
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={onClose}>
            Annulla
          </Button>
          <Button
            color="blue"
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
