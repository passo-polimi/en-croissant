"use no memo";
import { ActionIcon, AppShellSection, Button, Drawer, Stack, Tooltip } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  type Icon,
  IconChess,
  IconCpu,
  IconDatabase,
  IconFiles,
  IconMenu2,
  IconSettings,
  IconUser,
} from "@tabler/icons-react";
import { Link, useMatchRoute } from "@tanstack/react-router";
import cx from "clsx";
import { useTranslation } from "react-i18next";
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
      >
        <Stack gap="xs">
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
                leftSection={<Icon size={20} />}
                justify="flex-start"
                h={44}
                fullWidth
              >
                {t(`SideBar.${link.label}`)}
              </Button>
            );
          })}
        </Stack>
      </Drawer>
    </>
  );
}
