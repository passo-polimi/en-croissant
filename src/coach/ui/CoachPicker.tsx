import React from "react";
import {
  Badge,
  Card,
  Group,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
} from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import type { CoachPersona } from "../personas/types";
import { CoachAvatar } from "./CoachAvatar";

export interface CoachPickerProps {
  coaches: CoachPersona[];
  selectedCoachId: string;
  onSelectCoach: (coach: CoachPersona) => void;
}

export const CoachPicker: React.FC<CoachPickerProps> = ({
  coaches,
  selectedCoachId,
  onSelectCoach,
}) => {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
      {coaches.map((coach) => {
        const isSelected = coach.id === selectedCoachId;

        return (
          <Card
            key={coach.id}
            withBorder
            radius="md"
            p="md"
            onClick={() => onSelectCoach(coach)}
            style={{
              cursor: "pointer",
              transition: "transform 0.15s ease, border-color 0.15s ease",
              borderColor: isSelected ? coach.accent : undefined,
              borderWidth: isSelected ? "2px" : "1px",
              boxShadow: isSelected
                ? `0 0 12px ${coach.accent}33`
                : undefined,
            }}
          >
            <Stack gap="xs">
              <Group justify="space-between" align="flex-start" wrap="nowrap">
                <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                  <CoachAvatar
                    coachId={coach.id}
                    avatar={coach.avatar}
                    displayName={coach.displayName}
                    size={58}
                    accentColor={coach.accent}
                  />
                  <Stack gap={2} style={{ minWidth: 0 }}>
                    <Group gap={6} wrap="nowrap">
                      {coach.badge && (
                        <Badge size="xs" color="red" variant="filled">
                          {coach.badge}
                        </Badge>
                      )}
                      <Text fw={700} size="md" truncate>
                        {coach.displayName}
                      </Text>
                      {coach.isCustom && (
                        <Badge size="xs" color="teal" variant="light">
                          Locale
                        </Badge>
                      )}
                    </Group>
                    {coach.subtitle && (
                      <Text size="xs" c="dimmed" truncate>
                        {coach.subtitle}
                      </Text>
                    )}
                    <Badge size="xs" variant="light" color="gray" w="fit-content">
                      Elo {coach.elo.min} – {coach.elo.max}
                    </Badge>
                  </Stack>
                </Group>

                {isSelected && (
                  <ThemeIcon
                    radius="xl"
                    size="sm"
                    color={coach.accent}
                    variant="filled"
                  >
                    <IconCheck size={14} />
                  </ThemeIcon>
                )}
              </Group>

              <Text size="xs" c="dimmed" lineClamp={2} style={{ minHeight: "32px" }}>
                {coach.tagline}
              </Text>

              <Group gap={4}>
                {coach.tags.slice(0, 4).map((tag) => (
                  <Badge key={tag} size="xs" variant="outline" radius="sm">
                    {tag}
                  </Badge>
                ))}
              </Group>

              <Stack gap={5} mt={4}>
                <div>
                  <Group justify="space-between" mb={2}>
                    <Text size="xs" c="dimmed">
                      Aggressività
                    </Text>
                    <Text size="xs" fw={500}>
                      {Math.round(coach.style.aggression * 100)}%
                    </Text>
                  </Group>
                  <Progress
                    value={coach.style.aggression * 100}
                    color="red"
                    size="xs"
                    radius="xl"
                  />
                </div>

                <div>
                  <Group justify="space-between" mb={2}>
                    <Text size="xs" c="dimmed">
                      Solidità
                    </Text>
                    <Text size="xs" fw={500}>
                      {Math.round(coach.style.solidity * 100)}%
                    </Text>
                  </Group>
                  <Progress
                    value={coach.style.solidity * 100}
                    color="blue"
                    size="xs"
                    radius="xl"
                  />
                </div>

                <div>
                  <Group justify="space-between" mb={2}>
                    <Text size="xs" c="dimmed">
                      Tattica
                    </Text>
                    <Text size="xs" fw={500}>
                      {Math.round(coach.style.trickiness * 100)}%
                    </Text>
                  </Group>
                  <Progress
                    value={coach.style.trickiness * 100}
                    color="green"
                    size="xs"
                    radius="xl"
                  />
                </div>
              </Stack>
            </Stack>
          </Card>
        );
      })}
    </SimpleGrid>
  );
};
