import React from "react";
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Group,
  Paper,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconArrowBack,
  IconBulb,
  IconFlag,
  IconVolume,
  IconVolumeOff,
} from "@tabler/icons-react";
import type { CoachPersona, Mood } from "../personas/types";
import { CoachAvatar } from "./CoachAvatar";

export interface CoachPanelProps {
  coach: CoachPersona;
  currentMessage: string;
  mood: Mood;
  isThinking?: boolean;
  hintLevel: number;
  maxHintsAllowed?: number;
  ttsEnabled: boolean;
  canTakeback: boolean;
  canHint: boolean;
  isGameOver: boolean;
  onTakeback: () => void;
  onRequestHint: () => void;
  onResign: () => void;
  onToggleTts: () => void;
}

export const CoachPanel: React.FC<CoachPanelProps> = ({
  coach,
  currentMessage,
  mood,
  isThinking = false,
  hintLevel,
  maxHintsAllowed = 3,
  ttsEnabled,
  canTakeback,
  canHint,
  isGameOver,
  onTakeback,
  onRequestHint,
  onResign,
  onToggleTts,
}) => {
  return (
    <Card
      withBorder
      radius="md"
      p="md"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        background: "var(--mantine-color-default)",
      }}
    >
      {/* Header: Coach Avatar + Name & Tagline + TTS Toggle */}
      <Group justify="space-between" align="center" wrap="nowrap">
        <Group gap="sm" align="center" wrap="nowrap" style={{ minWidth: 0 }}>
          <CoachAvatar
            coachId={coach.id}
            mood={isThinking ? "thinking" : mood}
            size={56}
            accentColor={coach.accent}
          />
          <Stack gap={2} style={{ minWidth: 0 }}>
            <Group gap="xs" align="center">
              <Text fw={700} size="sm" truncate>
                {coach.displayName}
              </Text>
              {isThinking && (
                <Badge size="xs" color="blue" variant="light">
                  Sta pensando...
                </Badge>
              )}
            </Group>
            <Text size="xs" c="dimmed" truncate>
              {coach.tagline}
            </Text>
          </Stack>
        </Group>

        <Tooltip label={ttsEnabled ? "Disattiva voce" : "Attiva voce"}>
          <ActionIcon
            variant={ttsEnabled ? "filled" : "subtle"}
            color="blue"
            onClick={onToggleTts}
            size="md"
          >
            {ttsEnabled ? <IconVolume size={18} /> : <IconVolumeOff size={18} />}
          </ActionIcon>
        </Tooltip>
      </Group>

      {/* Speech bubble */}
      <Paper
        withBorder
        p="sm"
        radius="md"
        style={{
          background: "var(--mantine-color-body)",
          position: "relative",
          minHeight: "56px",
          display: "flex",
          alignItems: "center",
        }}
      >
        <Text size="sm" style={{ lineHeight: 1.45 }}>
          {currentMessage || "Pronto a iniziare! Fai la tua prima mossa."}
        </Text>
      </Paper>

      {/* Interactive Controls (Hint, Takeback, Resign) */}
      {!isGameOver && (
        <Group justify="space-between" align="center" grow>
          <Button
            variant="light"
            color="yellow"
            size="xs"
            leftSection={<IconBulb size={16} />}
            disabled={!canHint || hintLevel >= maxHintsAllowed}
            onClick={onRequestHint}
          >
            {hintLevel === 0
              ? "Suggerimento"
              : `Indizio (${hintLevel}/${maxHintsAllowed})`}
          </Button>

          <Button
            variant="default"
            size="xs"
            leftSection={<IconArrowBack size={16} />}
            disabled={!canTakeback}
            onClick={onTakeback}
          >
            Ritira
          </Button>

          <Button
            variant="subtle"
            color="red"
            size="xs"
            leftSection={<IconFlag size={16} />}
            onClick={onResign}
          >
            Abbandona
          </Button>
        </Group>
      )}
    </Card>
  );
};
