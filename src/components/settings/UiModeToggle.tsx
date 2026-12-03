import { Group, SegmentedControl, Text } from "@mantine/core";
import { IconLayoutDashboard, IconSparkles } from "@tabler/icons-react";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { uiThemeModeAtom, type UIThemeMode } from "@/config/uiMode";
import { useMobileLayout } from "@/hooks/useMobileLayout";

export default function UiModeToggle() {
  const [mode, setMode] = useAtom(uiThemeModeAtom);
  const { t } = useTranslation();
  const isMobile = useMobileLayout() !== "desktop";

  return (
    <SegmentedControl
      fullWidth={isMobile}
      value={mode}
      onChange={(value) => setMode(value as UIThemeMode)}
      data={[
        {
          value: "default",
          label: (
            <Group gap={6} wrap="nowrap" justify="center">
              <IconLayoutDashboard size={15} />
              <Text size="xs" fw={500}>
                {t("Settings.Appearance.UiMode.Base", { defaultValue: "Base" })}
              </Text>
            </Group>
          ),
        },
        {
          value: "enhanced",
          label: (
            <Group gap={6} wrap="nowrap" justify="center">
              <IconSparkles size={15} color="#81B64C" />
              <Text size="xs" fw={600}>
                {t("Settings.Appearance.UiMode.Enhanced", { defaultValue: "Enhanced" })}
              </Text>
            </Group>
          ),
        },
      ]}
      radius="md"
      size={isMobile ? "xs" : "sm"}
    />
  );
}
