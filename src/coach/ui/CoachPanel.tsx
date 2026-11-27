import React from "react";
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Group,
  Paper,
  Stack,
  Switch,
  Text,
  Tooltip,
} from "@mantine/core";
import {
  IconAlertTriangle,
  IconArrowBack,
  IconBulb,
  IconEye,
  IconFlag,
  IconRotateClockwise,
  IconShieldExclamation,
  IconVolume,
  IconVolumeOff,
} from "@tabler/icons-react";
import type { MoveClassification } from "../analyst/classifyMove";
import { getClassificationLabelIt } from "../analyst/badges";
import type { CoachPersona, Mood } from "../personas/types";
import { CoachAvatar } from "./CoachAvatar";

export interface CoachPanelProps {
  coach: CoachPersona;
  currentMessage: string;
  mood: Mood;
  isThinking?: boolean;
  openingName?: string;
  lastClassification?: MoveClassification | null;
  canShowWhy?: boolean;
  canShowThreat?: boolean;
  isViewingHistory?: boolean;
  viewedMoveNumber?: number;
  hintLevel: number;
  maxHintsAllowed?: number;
  ttsEnabled: boolean;
  showAllBadges: boolean;
  canTakeback: boolean;
  canHint: boolean;
  isGameOver: boolean;
  onTakeback: () => void;
  onRollbackToViewed?: () => void;
  onJumpToLatest?: () => void;
  onRequestHint: () => void;
  onShowWhy?: () => void;
  onShowThreat?: () => void;
  onResign: () => void;
  onToggleTts: () => void;
  onToggleShowAllBadges: () => void;
  engineWarningDismissed?: boolean;
  onReopenEngineWarning?: () => void;
}

function getClassificationBadgeColor(cls: MoveClassification): string {
  switch (cls) {
    case "brilliant":
      return "cyan";
    case "great":
      return "blue";
    case "best":
      return "green";
    case "excellent":
    case "good":
      return "lime";
    case "book":
      return "yellow";
    case "inaccuracy":
      return "orange";
    case "mistake":
      return "orange";
    case "blunder":
    case "miss":
      return "red";
    default:
      return "gray";
  }
}

export const CoachPanel: React.FC<CoachPanelProps> = ({
  coach,
  currentMessage,
  mood,
  isThinking = false,
  openingName,
  lastClassification,
  canShowWhy = false,
  canShowThreat = false,
  isViewingHistory = false,
  viewedMoveNumber,
  hintLevel,
  maxHintsAllowed = 3,
  ttsEnabled,
  showAllBadges,
  canTakeback,
  canHint,
  isGameOver,
  onTakeback,
  onRollbackToViewed,
  onJumpToLatest,
  onRequestHint,
  onShowWhy,
  onShowThreat,
  onResign,
  onToggleTts,
  onToggleShowAllBadges,
  engineWarningDismissed = false,
  onReopenEngineWarning,
}) => {
  return (
    <Card
      withBorder
      radius="md"
      p="sm"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        height: "100%",
        background: "var(--mantine-color-default)",
      }}
    >
      {/* Header: Coach Avatar + Name + Opening + Controls */}
      <Group justify="space-between" align="center" wrap="nowrap">
        <Group gap="sm" align="center" wrap="nowrap" style={{ minWidth: 0 }}>
          <CoachAvatar
            coachId={coach.id}
            avatar={coach.avatar}
            displayName={coach.displayName}
            mood={isThinking ? "thinking" : mood}
            size={52}
            accentColor={coach.accent}
          />
          <Stack gap={2} style={{ minWidth: 0 }}>
            <Group gap={6} align="center" wrap="nowrap">
              {coach.badge && (
                <Badge size="xs" color="red" variant="filled">
                  {coach.badge}
                </Badge>
              )}
              <Text fw={700} size="sm" truncate>
                {coach.displayName}
              </Text>
              {isThinking && (
                <Badge size="xs" color="blue" variant="light">
                  Analisi...
                </Badge>
              )}
            </Group>
            <Text size="xs" c="dimmed" truncate>
              {openingName || coach.tagline}
            </Text>
          </Stack>
        </Group>

        <Group gap={6} wrap="nowrap">
          {engineWarningDismissed && onReopenEngineWarning && (
            <Tooltip label="Avviso motore">
              <ActionIcon
                variant="light"
                color="yellow"
                onClick={onReopenEngineWarning}
                size="md"
                aria-label="Mostra avviso motore"
              >
                <IconAlertTriangle size={18} />
              </ActionIcon>
            </Tooltip>
          )}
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
      </Group>

      {/* Classification pill + toggle for showing all move badges */}
      <Group justify="space-between" align="center" wrap="nowrap">
        {lastClassification ? (
          <Badge
            size="sm"
            variant="light"
            color={getClassificationBadgeColor(lastClassification)}
          >
            {getClassificationLabelIt(lastClassification)}
          </Badge>
        ) : (
          <Text size="xs" c="dimmed">
            In attesa della tua mossa
          </Text>
        )}

        <Switch
          size="xs"
          checked={showAllBadges}
          onChange={onToggleShowAllBadges}
          label="Tutti i simboli"
        />
      </Group>

      {/* Speech bubble */}
      <Paper
        withBorder
        p="sm"
        radius="md"
        style={{
          background: "var(--mantine-color-body)",
          minHeight: "58px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          gap: "8px",
          flex: 1,
          overflowY: "auto",
        }}
      >
        <Text size="sm" style={{ lineHeight: 1.45 }}>
          {currentMessage || "Pronto a iniziare! Fai la tua prima mossa."}
        </Text>

        {/* Contextual Coach Action Buttons */}
        {(canShowWhy || canShowThreat) && !isGameOver && (
          <Group gap="xs">
            {canShowWhy && onShowWhy && (
              <Button
                size="compact-xs"
                variant="light"
                color="orange"
                leftSection={<IconEye size={13} />}
                onClick={onShowWhy}
              >
                Mostra perché
              </Button>
            )}
            {canShowThreat && onShowThreat && (
              <Button
                size="compact-xs"
                variant="light"
                color="red"
                leftSection={<IconShieldExclamation size={13} />}
                onClick={onShowThreat}
              >
                Cosa minaccia?
              </Button>
            )}
          </Group>
        )}
      </Paper>

      {/* History Browsing Banner -> Direct Rollback */}
      {isViewingHistory && !isGameOver && (
        <Paper withBorder p="xs" radius="sm" bg="rgba(59, 130, 246, 0.1)">
          <Group justify="space-between" align="center" wrap="nowrap" gap="xs">
            <Text size="xs" fw={600} truncate>
              Stai vedendo mossa {viewedMoveNumber ?? ""}
            </Text>
            <Group gap={6} wrap="nowrap">
              {onRollbackToViewed && (
                <Button
                  size="compact-xs"
                  color="green"
                  leftSection={<IconRotateClockwise size={13} />}
                  onClick={onRollbackToViewed}
                >
                  Riprova da qui
                </Button>
              )}
              {onJumpToLatest && (
                <Button size="compact-xs" variant="default" onClick={onJumpToLatest}>
                  Torna live
                </Button>
              )}
            </Group>
          </Group>
        </Paper>
      )}

      {/* Interactive Controls (Hint, Takeback, Resign) */}
      {!isGameOver && (
        <Group justify="space-between" align="center" gap="xs" wrap="nowrap">
          <Button
            variant="light"
            color="yellow"
            size="xs"
            px={8}
            style={{ flex: 1, minWidth: 0 }}
            leftSection={<IconBulb size={14} />}
            disabled={!canHint || hintLevel >= maxHintsAllowed || isViewingHistory}
            onClick={onRequestHint}
          >
            {hintLevel === 0
              ? "Indizio"
              : `Indizio (${hintLevel}/${maxHintsAllowed})`}
          </Button>

          <Button
            variant="default"
            size="xs"
            px={8}
            style={{ flex: 1, minWidth: 0 }}
            leftSection={<IconArrowBack size={14} />}
            disabled={!canTakeback}
            onClick={onTakeback}
          >
            Ritira
          </Button>

          <Button
            variant="subtle"
            color="red"
            size="xs"
            px={8}
            style={{ flex: 1, minWidth: 0 }}
            leftSection={<IconFlag size={14} />}
            onClick={onResign}
          >
            Abbandona
          </Button>
        </Group>
      )}
    </Card>
  );
};
