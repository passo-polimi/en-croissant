import { ActionIcon, Box, Group, Stack, Tabs, Title } from "@mantine/core";
import { IconArrowBackUp, IconChess, IconTrophy, IconUser } from "@tabler/icons-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { MobilePageHeader } from "@/components/common/MobilePageHeader";
import GameTable from "@/components/databases/GameTable";
import PlayerTable from "@/components/databases/PlayerTable";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import {
  activeDatabaseViewStore,
  type DatabaseViewStore,
  useActiveDatabaseViewStore,
} from "@/state/store/database";
import { DatabaseViewStateContext } from "./DatabaseViewStateContext";
import TournamentTable from "./TournamentTable";

function DatabaseView() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isMobile = useMobileLayout() !== "desktop";
  const database = useActiveDatabaseViewStore((s) => s.database);
  const databaseTitle = useActiveDatabaseViewStore((s) => s.database?.title)!;
  const mode = useActiveDatabaseViewStore((s) => s.activeTab);
  const clearDatabase = useActiveDatabaseViewStore((s) => s.clearDatabase);
  const setActiveTab = useActiveDatabaseViewStore((s) => s.setActiveTab);

  return (
    <Box p={isMobile ? 0 : "sm"} h="100%">
      {database && (
        <DatabaseViewStateContext.Provider value={activeDatabaseViewStore}>
          <Stack h="100%" gap={isMobile ? 0 : "sm"} style={{ overflow: "hidden" }}>
            {isMobile ? (
              <MobilePageHeader
                title={databaseTitle}
                onBack={() => {
                  clearDatabase();
                  navigate({ to: "/databases" });
                }}
              />
            ) : (
              <Group align="center">
                <Link onClick={() => clearDatabase()} to={"/databases"}>
                  <ActionIcon variant="default">
                    <IconArrowBackUp size="1rem" />
                  </ActionIcon>
                </Link>
                <Title>{databaseTitle}</Title>
              </Group>
            )}
            <Tabs
              value={mode}
              onChange={(value) =>
                setActiveTab((value ?? "games") as DatabaseViewStore["activeTab"])
              }
              flex={1}
              style={{
                display: "flex",
                overflow: "hidden",
                flexDirection: "column",
                minHeight: 0,
              }}
            >
              <Tabs.List grow={isMobile}>
                <Tabs.Tab
                  leftSection={isMobile ? undefined : <IconChess size="1rem" />}
                  value="games"
                  aria-label={t("Common.Games")}
                >
                  {isMobile ? <IconChess size="1.2rem" /> : t("Common.Games")}
                </Tabs.Tab>
                <Tabs.Tab
                  leftSection={isMobile ? undefined : <IconUser size="1rem" />}
                  value="players"
                  aria-label={t("Databases.Card.Players")}
                >
                  {isMobile ? <IconUser size="1.2rem" /> : t("Databases.Card.Players")}
                </Tabs.Tab>
                <Tabs.Tab
                  leftSection={isMobile ? undefined : <IconTrophy size="1rem" />}
                  value="tournaments"
                  aria-label={t("Databases.Settings.Events")}
                >
                  {isMobile ? <IconTrophy size="1.2rem" /> : t("Databases.Settings.Events")}
                </Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel
                value="games"
                flex={1}
                style={{ overflow: "hidden", minHeight: 0 }}
                p={isMobile ? "xs" : undefined}
                pt={isMobile ? "xs" : "md"}
              >
                <GameTable />
              </Tabs.Panel>
              <Tabs.Panel
                value="players"
                flex={1}
                style={{ overflow: "hidden", minHeight: 0 }}
                p={isMobile ? "xs" : undefined}
                pt={isMobile ? "xs" : "md"}
              >
                <PlayerTable />
              </Tabs.Panel>
              <Tabs.Panel
                value="tournaments"
                flex={1}
                style={{ overflow: "hidden", minHeight: 0 }}
                p={isMobile ? "xs" : undefined}
                pt={isMobile ? "xs" : "md"}
              >
                <TournamentTable />
              </Tabs.Panel>
            </Tabs>
          </Stack>
        </DatabaseViewStateContext.Provider>
      )}
    </Box>
  );
}

export default DatabaseView;
