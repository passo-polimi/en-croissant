import { Group, Text } from "@mantine/core";
import type { ReactNode } from "react";

interface BoardBarProps {
  name: string;
  rating?: string | number | null;
  onNameClick: () => void;
  height: string;
  children?: ReactNode;
}

export function BoardBar({ name, rating, onNameClick, height, children }: BoardBarProps) {
  return (
    <Group
      ml="2.5rem"
      mr="xs"
      h={height}
      gap="xs"
      justify="space-between"
      wrap="nowrap"
      align="center"
      style={{ flexShrink: 0, overflow: "hidden" }}
    >
      <Group
        gap={6}
        wrap="nowrap"
        align="baseline"
        style={{ minWidth: 0, flex: 1, overflow: "hidden" }}
      >
        <Text
          fw="bold"
          size="md"
          truncate="end"
          style={{ cursor: "pointer", minWidth: 0 }}
          onClick={onNameClick}
        >
          {name !== "?" && name}
        </Text>
        {rating && (
          <Text size="xs" c="dimmed" style={{ flexShrink: 0, whiteSpace: "nowrap" }}>
            ({rating})
          </Text>
        )}
      </Group>

      <Group align="center" wrap="nowrap" gap={6} style={{ flexShrink: 0 }}>
        {children}
      </Group>
    </Group>
  );
}
