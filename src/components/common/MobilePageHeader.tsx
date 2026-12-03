import { ActionIcon, Group, Title } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LandscapeNavDrawer } from "@/components/Sidebar";

interface MobilePageHeaderProps {
  title?: string;
  onBack?: () => void;
  leftSection?: ReactNode;
  rightSection?: ReactNode;
}

export function MobilePageHeader({
  title,
  onBack,
  leftSection,
  rightSection,
}: MobilePageHeaderProps) {
  const { t } = useTranslation();

  return (
    <Group
      wrap="nowrap"
      justify="space-between"
      align="center"
      gap="xs"
      px="xs"
      h={46}
      style={{
        flexShrink: 0,
        borderBottom: "1px solid var(--mantine-color-default-border)",
      }}
    >
      <Group wrap="nowrap" gap="xs" style={{ flex: 1, minWidth: 0 }}>
        {onBack && (
          <ActionIcon
            variant="subtle"
            color="gray"
            size={36}
            radius="md"
            aria-label={t("Common.Back", { defaultValue: "Back" })}
            onClick={onBack}
            style={{ flexShrink: 0 }}
          >
            <IconArrowLeft size={20} />
          </ActionIcon>
        )}
        {leftSection ? (
          <div style={{ flex: 1, minWidth: 0 }}>{leftSection}</div>
        ) : (
          title && (
            <Title order={4} fw={600} lineClamp={1} style={{ minWidth: 0 }}>
              {title}
            </Title>
          )
        )}
      </Group>
      <Group wrap="nowrap" gap={4} style={{ flexShrink: 0 }}>
        {rightSection}
        <LandscapeNavDrawer inline />
      </Group>
    </Group>
  );
}
