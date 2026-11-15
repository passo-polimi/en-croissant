import { Group, SegmentedControl, Text } from "@mantine/core";
import { IconLayoutDashboard, IconSparkles } from "@tabler/icons-react";
import { useAtom } from "jotai";
import { uiThemeModeAtom, type UIThemeMode } from "@/config/uiMode";

export default function UiModeToggle() {
  const [mode, setMode] = useAtom(uiThemeModeAtom);

  return (
    <SegmentedControl
      value={mode}
      onChange={(value) => setMode(value as UIThemeMode)}
      data={[
        {
          value: "default",
          label: (
            <Group gap={6} wrap="nowrap">
              <IconLayoutDashboard size={16} />
              <Text size="sm">Base (Vanilla)</Text>
            </Group>
          ),
        },
        {
          value: "enhanced",
          label: (
            <Group gap={6} wrap="nowrap">
              <IconSparkles size={16} color="#81B64C" />
              <Text size="sm" fw={600}>
                Avanzata (Restyling)
              </Text>
            </Group>
          ),
        },
      ]}
      radius="md"
      size="sm"
    />
  );
}
