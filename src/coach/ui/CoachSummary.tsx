import React from "react";
import { Button, Divider, Group, Modal, Paper, Stack, Text } from "@mantine/core";
import { IconAward, IconRotateClockwise, IconZoomCheck } from "@tabler/icons-react";
import type { MoveClassification } from "../analyst/classifyMove";
import type { CoachPersona, Mood } from "../personas/types";
import type { ExplanationResult } from "../analyst/explain";
import { CoachAvatar } from "./CoachAvatar";

export interface EvalChartPoint {
  move: string;
  eval: number;
  path?: number[];
}

export interface KeyMoment {
  moveNumber: number;
  san: string;
  color?: "white" | "black";
  classification: MoveClassification;
  explanation: ExplanationResult;
  fenBefore?: string;
  fenAfter?: string;
  bestMoveSan?: string;
  eval?: number;
  path?: number[];
  retryBeforePath?: number[];
}

export interface CoachSummaryProps {
  opened: boolean;
  onClose: () => void;
  coach: CoachPersona;
  resultTitle: string;
  finalRemarks: string;
  mood?: Mood;
  userAccuracy?: number;
  coachAccuracy?: number;
  classificationsCount?: Record<MoveClassification, number>;
  keyMoments?: KeyMoment[];
  evalSeries?: EvalChartPoint[];
  onRetryMoment?: (moment: KeyMoment) => void;
  onAnalyzeGame: () => void;
  onNewGame: () => void;
}

export const CoachSummary: React.FC<CoachSummaryProps> = ({
  opened,
  onClose,
  coach,
  resultTitle,
  finalRemarks,
  mood = "proud",
  onAnalyzeGame,
  onNewGame,
}) => {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      withCloseButton={false}
      closeOnClickOutside={false}
      size="md"
      radius="md"
      title={
        <Group gap="xs">
          <IconAward size={20} color="var(--mantine-color-yellow-6)" />
          <Text fw={700} size="lg">
            {resultTitle}
          </Text>
        </Group>
      }
    >
      <Stack gap="md">
        <Paper withBorder p="sm" radius="md">
          <Group gap="sm" align="flex-start" wrap="nowrap">
            <CoachAvatar
              coachId={coach.id}
              avatar={coach.avatar}
              displayName={coach.displayName}
              mood={mood}
              size={52}
              accentColor={coach.accent}
            />
            <Stack gap={4} style={{ minWidth: 0 }}>
              <Text size="xs" c="dimmed" fw={600}>
                {coach.displayName}
              </Text>
              <Text size="sm" style={{ fontStyle: "italic", lineHeight: 1.4 }}>
                "{finalRemarks}"
              </Text>
            </Stack>
          </Group>
        </Paper>

        <Divider />

        <Stack gap="xs">
          <Button
            variant="light"
            color="blue"
            size="md"
            fullWidth
            leftSection={<IconZoomCheck size={18} />}
            onClick={() => {
              onClose();
              onAnalyzeGame();
            }}
          >
            Analizza Partita
          </Button>
          <Button
            color="green"
            size="md"
            fullWidth
            leftSection={<IconRotateClockwise size={18} />}
            onClick={() => {
              onClose();
              onNewGame();
            }}
          >
            Nuova Partita
          </Button>
        </Stack>
      </Stack>
    </Modal>
  );
};
