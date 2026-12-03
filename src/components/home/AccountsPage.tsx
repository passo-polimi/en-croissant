import { Box, Group, ScrollArea, Stack } from "@mantine/core";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { MobilePageHeader } from "@/components/common/MobilePageHeader";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import { sessionsAtom } from "@/state/atoms";
import Accounts from "./Accounts";
import Databases from "./Databases";

function AccountsPage() {
  const { t } = useTranslation();
  const sessions = useAtomValue(sessionsAtom);
  const layoutMode = useMobileLayout();
  const isMobile = layoutMode !== "desktop";

  if (isMobile) {
    return (
      <Stack h="100%" gap={0} style={{ overflow: "hidden" }}>
        <MobilePageHeader title={t("SideBar.User")} />
        <ScrollArea style={{ flex: 1, minHeight: 0 }} px="sm" py="sm">
          <Stack gap="md" pb="md">
            <Accounts />
            {sessions.length > 0 && (
              <Box>
                <Databases />
              </Box>
            )}
          </Stack>
        </ScrollArea>
      </Stack>
    );
  }

  return (
    <Group grow px="lg" pb="lg" h="100%" style={{ overflow: "hidden" }}>
      <Stack h="100%">
        <Accounts />
      </Stack>

      {sessions.length > 0 && (
        <Box h="100%" pt="md" style={{ overflow: "hidden" }}>
          <Databases />
        </Box>
      )}
    </Group>
  );
}

export default AccountsPage;
