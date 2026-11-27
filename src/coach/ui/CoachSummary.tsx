import React from "react";
import { AreaChart } from "@mantine/charts";
import {
  Badge,
  Button,
  Card,
  Divider,
  Group,
  Modal,
  Paper,
  RingProgress,
  SimpleGrid,
  Stack,
  Text,
} from "@mantine/core";
import {
  IconAward,
  IconRotateClockwise,
  IconTargetArrow,
  IconZoomCheck,
} from "@tabler/icons-react";
import type { CoachPersona, Mood } from "../personas/types";
import type { MoveClassification } from "../analyst/classifyMove";
import type { ExplanationResult } from "../analyst/explain";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import { CoachAvatar } from "./CoachAvatar";

export interface KeyMoment {
  moveNumber: number;
  san: string;
  color: "white" | "black";
  classification: MoveClassification;
  explanation: ExplanationResult;
  /** Tree path to the position right BEFORE this move, for one-click retry */
  retryBeforePath?: number[];
}

export interface EvalChartPoint {
  move: string;
  eval: number;
  path: number[];
}

export interface CoachSummaryProps {
  opened: boolean;
  onClose: () => void;
  coach: CoachPersona;
  resultTitle: string;
  finalRemarks: string;
  mood?: Mood;
  userAccuracy: number;
  coachAccuracy: number;
  classificationsCount: Record<MoveClassification, number>;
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
  userAccuracy,
  coachAccuracy,
  classificationsCount,
  keyMoments = [],
  evalSeries = [],
  onRetryMoment,
  onAnalyzeGame,
  onNewGame,
}) => {
  const isMobile = useMobileLayout() !== "desktop";

  const getBadgeColor = (cls: MoveClassification) => {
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
        return "grape";
      case "blunder":
      case "miss":
        return "red";
      default:
        return "gray";
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      fullScreen={isMobile}
      title={
        <Group gap="xs">
          <IconAward size={20} color="var(--mantine-color-yellow-6)" />
          <Text fw={700} size="lg">
            Riepilogo Partita con {coach.displayName}
          </Text>
        </Group>
      }
      size="lg"
      radius={isMobile ? 0 : "md"}
    >
      <Stack gap="md">
        {/* Header: Coach Remarks & Result */}
        <Paper withBorder p="md" radius="md">
          <Group gap="md" align="flex-start" wrap="nowrap">
            <CoachAvatar
              coachId={coach.id}
              avatar={coach.avatar}
              displayName={coach.displayName}
              mood={mood}
              size={64}
              accentColor={coach.accent}
            />
            <Stack gap={4} style={{ minWidth: 0 }}>
              <Text fw={700} size="md">
                {resultTitle}
              </Text>
              <Text size="sm" c="dimmed">
                {coach.displayName} dice:
              </Text>
              <Text size="sm" style={{ fontStyle: "italic", lineHeight: 1.45 }}>
                "{finalRemarks}"
              </Text>
            </Stack>
          </Group>
        </Paper>

        {/* Accuracies comparison */}
        <SimpleGrid cols={2} spacing="md">
          <Card withBorder radius="md" p="sm" style={{ textAlign: "center" }}>
            <Text size="xs" c="dimmed" fw={600} mb="xs">
              PRECISIONE GIOCATORE
            </Text>
            <RingProgress
              size={86}
              roundCaps
              thickness={8}
              sections={[{ value: userAccuracy, color: "blue" }]}
              label={
                <Text fw={700} ta="center" size="sm">
                  {userAccuracy}%
                </Text>
              }
              style={{ margin: "0 auto" }}
            />
          </Card>

          <Card withBorder radius="md" p="sm" style={{ textAlign: "center" }}>
            <Text size="xs" c="dimmed" fw={600} mb="xs">
              PRECISIONE {coach.displayName.toUpperCase()}
            </Text>
            <RingProgress
              size={86}
              roundCaps
              thickness={8}
              sections={[{ value: coachAccuracy, color: "teal" }]}
              label={
                <Text fw={700} ta="center" size="sm">
                  {coachAccuracy}%
                </Text>
              }
              style={{ margin: "0 auto" }}
            />
          </Card>
        </SimpleGrid>

        {/* Evaluation Graph */}
        {evalSeries.length > 1 && (
          <Card withBorder radius="md" p="sm">
            <Text fw={600} size="xs" c="dimmed" mb="xs">
              ANDAMENTO VALUTAZIONE (Bianco + / Nero -)
            </Text>
            <AreaChart
              h={isMobile ? 200 : 110}
              data={evalSeries}
              dataKey="move"
              series={[{ name: "eval", label: "Valutazione", color: "teal.6" }]}
              curveType="monotone"
              withDots={false}
              withYAxis={false}
              withXAxis={false}
              referenceLines={[{ y: 0, color: "gray.5" }]}
            />
          </Card>
        )}

        {/* Move Breakdown */}
        <div>
          <Text fw={600} size="sm" mb="xs">
            Ripartizione delle Tue Mosse
          </Text>
          <Group gap="xs" wrap="wrap">
            {(
              [
                "brilliant",
                "great",
                "best",
                "excellent",
                "good",
                "book",
                "inaccuracy",
                "mistake",
                "miss",
                "blunder",
              ] as MoveClassification[]
            ).map((cls) => {
              const count = classificationsCount[cls] ?? 0;
              return (
                <Badge
                  key={cls}
                  size="sm"
                  color={getBadgeColor(cls)}
                  variant={count > 0 ? "light" : "outline"}
                >
                  {cls.toUpperCase()}: {count}
                </Badge>
              );
            })}
          </Group>
        </div>

        {/* Key Moments with optional direct Retry */}
        {keyMoments.length > 0 && (
          <div>
            <Text fw={600} size="sm" mb="xs">
              Momenti Chiave (Errori e Perle)
            </Text>
            <Stack gap="xs">
              {keyMoments.slice(0, 3).map((km, idx) => (
                <Paper key={idx} withBorder p="xs" radius="sm">
                  <Group justify="space-between" mb={4}>
                    <Group gap="xs">
                      <Badge size="xs" color={getBadgeColor(km.classification)}>
                        {km.classification.toUpperCase()}
                      </Badge>
                      <Text size="xs" fw={700}>
                        {km.moveNumber}. {km.san}
                      </Text>
                    </Group>
                    {onRetryMoment && (
                      <Button
                        size="compact-xs"
                        variant="light"
                        color="orange"
                        leftSection={<IconTargetArrow size={12} />}
                        onClick={() => {
                          onClose();
                          onRetryMoment(km);
                        }}
                      >
                        Riprova Mossa
                      </Button>
                    )}
                  </Group>
                  <Text size="xs" c="dimmed">
                    {km.explanation.message.it}
                  </Text>
                </Paper>
              ))}
            </Stack>
          </div>
        )}

        <Divider />

        {/* Action Buttons */}
        <Group justify="space-between">
          <Button
            variant="light"
            color="blue"
            leftSection={<IconZoomCheck size={18} />}
            onClick={() => {
              onClose();
              onAnalyzeGame();
            }}
          >
            Analizza Partita
          </Button>

          <Group gap="xs">
            <Button variant="default" onClick={onClose} style={isMobile ? { minHeight: 44 } : undefined}>
              Torna alla Scacchiera
            </Button>
            <Button
              color="green"
              leftSection={<IconRotateClockwise size={18} />}
              onClick={() => {
                onClose();
                onNewGame();
              }}
            >
              Nuova Partita
            </Button>
          </Group>
        </Group>
      </Stack>
    </Modal>
  );
};
