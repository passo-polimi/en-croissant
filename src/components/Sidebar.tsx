"use no memo";
import { ActionIcon, AppShellSection, Button, Divider, Drawer, Group, Stack, Text, Tooltip } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  type Icon,
  IconChess,
  IconCpu,
  IconDatabase,
  IconFiles,
  IconMenu2,
  IconPlus,
  IconSettings,
  IconUser,
  IconX,
} from "@tabler/icons-react";
import { Link, useMatchRoute, useNavigate } from "@tanstack/react-router";
import cx from "clsx";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { activeTabAtom, tabsAtom } from "@/state/atoms";
import { createTab } from "@/utils/tabs";
import classes from "./Sidebar.module.css";

interface NavbarLinkProps {
  icon: Icon;
  label: string;
  url: string;
  active?: boolean;
}

function NavbarLink({ url, icon: Icon, label }: NavbarLinkProps) {
  const match = useMatchRoute();
  return (
    <Tooltip label={label} position="right">
      <Link
        to={url}
        className={cx(classes.link, {
          [classes.active]: match({ to: url, fuzzy: true }) !== false,
        })}
      >
        <Icon size="1.5rem" stroke={1.5} />
      </Link>
    </Tooltip>
  );
}

const linksdata = [
  { icon: IconChess, label: "Board", url: "/" },
  { icon: IconUser, label: "User", url: "/accounts" },
  { icon: IconFiles, label: "Files", url: "/files" },
  {
    icon: IconDatabase,
    label: "Databases",
    url: "/databases",
  },
  { icon: IconCpu, label: "Engines", url: "/engines" },
];

export function SideBar() {
  const { t } = useTranslation();

  const links = linksdata.map((link) => (
    <NavbarLink {...link} label={t(`SideBar.${link.label}`)} key={link.label} />
  ));

  return (
    <>
      <AppShellSection grow>
        <Stack justify="center" gap={0}>
          {links}
        </Stack>
      </AppShellSection>
      <AppShellSection>
        <Stack justify="center" gap={0}>
          <NavbarLink icon={IconSettings} label={t("SideBar.Settings")} url="/settings" />
        </Stack>
      </AppShellSection>
    </>
  );
}

export function BottomBar() {
  const { t } = useTranslation();
  const match = useMatchRoute();
  const allLinks = [
    ...linksdata,
    { icon: IconSettings, label: "Settings", url: "/settings" },
  ];

  return (
    <div className={classes.bottomBar}>
      {allLinks.map((link) => {
        const Icon = link.icon;
        const isActive = match({ to: link.url, fuzzy: link.url !== "/" }) !== false;
        const label = t(`SideBar.${link.label}`);
        return (
          <Link
            key={link.label}
            to={link.url}
            className={cx(classes.bottomLink, {
              [classes.bottomActive]: isActive,
            })}
            aria-label={label}
          >
            <Icon size="1.3rem" stroke={1.6} />
            <span>{label}</span>
          </Link>
        );
      })}
    </div>
  );
}

export function LandscapeNavDrawer() {
  const [opened, { open, close }] = useDisclosure(false);
  const { t } = useTranslation();
  const match = useMatchRoute();
  const navigate = useNavigate();
  const [tabs, setTabs] = useAtom(tabsAtom);
  const [activeTab, setActiveTab] = useAtom(activeTabAtom);
  const allLinks = [
    ...linksdata,
    { icon: IconSettings, label: "Settings", url: "/settings" },
  ];

  return (
    <>
      <ActionIcon
        variant="filled"
        color="dark"
        size={44}
        radius="md"
        aria-label="Menu"
        onClick={open}
        style={{
          position: "fixed",
          top: "calc(env(safe-area-inset-top, 0px) + 6px)",
          right: "calc(env(safe-area-inset-right, 0px) + 6px)",
          zIndex: 200,
          opacity: 0.88,
        }}
      >
        <IconMenu2 size={20} />
      </ActionIcon>
      <Drawer
        opened={opened}
        onClose={close}
        position="right"
        size="xs"
        title="En Croissant"
        styles={{ body: { paddingTop: 4, paddingBottom: 12 } }}
      >
        <Stack gap={4}>
          {allLinks.map((link) => {
            const Icon = link.icon;
            const isActive = match({ to: link.url, fuzzy: link.url !== "/" }) !== false;
            return (
              <Button
                key={link.label}
                component={Link}
                to={link.url}
                onClick={close}
                variant={isActive ? "light" : "subtle"}
                leftSection={<Icon size={18} />}
                justify="flex-start"
                h={38}
                fullWidth
              >
                {t(`SideBar.${link.label}`)}
              </Button>
            );
          })}
          <Divider my="xs" label="Schede" labelPosition="left" />
          {tabs.map((tab) => (
            <Group key={tab.value} gap={4} wrap="nowrap">
              <Button
                variant={activeTab === tab.value ? "light" : "subtle"}
                size="sm"
                h={40}
                style={{ flex: 1, minWidth: 0 }}
                justify="flex-start"
                onClick={() => {
                  setActiveTab(tab.value);
                  navigate({ to: "/" });
                  close();
                }}
              >
                <Text size="sm" truncate>
                  {tab.name}
                </Text>
              </Button>
              {tabs.length > 1 && (
                <ActionIcon
                  variant="subtle"
                  color="gray"
                  size={40}
                  aria-label="Chiudi scheda"
                  onClick={() => {
                    const remaining = tabs.filter((x) => x.value !== tab.value);
                    setTabs(remaining);
                    if (activeTab === tab.value && remaining[0]) {
                      setActiveTab(remaining[0].value);
                    }
                  }}
                >
                  <IconX size={16} />
                </ActionIcon>
              )}
            </Group>
          ))}
          <Button
            variant="light"
            color="green"
            leftSection={<IconPlus size={18} />}
            h={44}
            onClick={() => {
              createTab({
                tab: { name: t("Tab.NewTab"), type: "new" },
                setTabs,
                setActiveTab,
              });
              navigate({ to: "/" });
              close();
            }}
          >
            {t("Tab.NewTab")}
          </Button>
        </Stack>
      </Drawer>
    </>
  );
}
