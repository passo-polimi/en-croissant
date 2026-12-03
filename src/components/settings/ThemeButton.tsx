import {
  Box,
  Center,
  Group,
  type MantineColorScheme,
  SegmentedControl,
  useMantineColorScheme,
} from "@mantine/core";
import { IconDeviceDesktop, IconMoon, IconSun } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useMobileLayout } from "@/hooks/useMobileLayout";

export default function ThemeButton() {
  const { t } = useTranslation();
  const isMobile = useMobileLayout() !== "desktop";
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  return (
    <Group justify="center" w={isMobile ? "100%" : undefined}>
      <SegmentedControl
        fullWidth={isMobile}
        value={colorScheme}
        onChange={(value) => setColorScheme(value as MantineColorScheme)}
        data={[
          {
            value: "auto",
            label: (
              <Center>
                <IconDeviceDesktop size="1rem" stroke={1.5} />
                <Box ml={isMobile ? 6 : 10}>{t("Settings.Appearance.Theme.Auto")}</Box>
              </Center>
            ),
          },
          {
            value: "light",
            label: (
              <Center>
                <IconSun size="1rem" stroke={1.5} />
                <Box ml={isMobile ? 6 : 10}>{t("Settings.Appearance.Theme.Light")}</Box>
              </Center>
            ),
          },
          {
            value: "dark",
            label: (
              <Center>
                <IconMoon size="1rem" stroke={1.5} />
                <Box ml={isMobile ? 6 : 10}>{t("Settings.Appearance.Theme.Dark")}</Box>
              </Center>
            ),
          },
        ]}
      />
    </Group>
  );
}
