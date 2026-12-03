import { Group, Paper, Tabs } from "@mantine/core";
import type { ReactNode } from "react";
import { LandscapeNavDrawer } from "@/components/Sidebar";

export interface MobileBoardTabItem {
  value: string;
  label: string;
  icon: ReactNode;
}

interface MobileBoardTabsShellProps {
  value: string;
  onChange: (value: string) => void;
  tabs: MobileBoardTabItem[];
  children: ReactNode;
}

export function MobileBoardTabsShell({
  value,
  onChange,
  tabs,
  children,
}: MobileBoardTabsShellProps) {
  return (
    <Paper
      withBorder
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
      }}
      pos="relative"
    >
      <Tabs
        w="100%"
        h="100%"
        value={value}
        onChange={(v) => v && onChange(v)}
        keepMounted={false}
        activateTabWithKeyboard={false}
        style={{
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
          overflow: "hidden",
        }}
        styles={{
          tabLabel: {
            flex: 0,
          },
          tab: {
            display: "flex",
            justifyContent: "center",
            gap: "0.2rem",
            paddingInline: "8px",
            fontSize: "0.8rem",
            whiteSpace: "nowrap",
            flexShrink: 0,
          },
        }}
      >
        <Group
          wrap="nowrap"
          gap={4}
          pr={4}
          align="center"
          style={{
            flexShrink: 0,
            borderBottom: "1px solid var(--mantine-color-default-border)",
          }}
        >
          <Tabs.List
            grow
            style={{
              flex: 1,
              minWidth: 0,
              flexWrap: "nowrap",
              overflowX: "auto",
              scrollbarWidth: "none",
              borderBottom: "none",
            }}
          >
            {tabs.map((tab) => (
              <Tabs.Tab key={tab.value} value={tab.value} aria-label={tab.label}>
                {tab.icon}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          <LandscapeNavDrawer inline />
        </Group>
        {children}
      </Tabs>
    </Paper>
  );
}
