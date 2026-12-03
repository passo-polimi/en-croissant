import { Box, Group, Stack } from "@mantine/core";
import type { ReactNode } from "react";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import classes from "./GridLayout.module.css";

function GridLayout({
  search,
  table,
  preview,
  compactSearch = false,
}: {
  search: ReactNode;
  table: ReactNode;
  preview: ReactNode;
  compactSearch?: boolean;
}) {
  const isPortrait = useMobileLayout() === "portrait";

  if (isPortrait) {
    return (
      <Stack h="100%" gap="xs" style={{ overflowY: "auto" }}>
        <Box className={compactSearch ? classes.compactSearch : classes.search}>{search}</Box>
        <Box style={{ minHeight: 240, flexShrink: 0 }}>{table}</Box>
        <Box style={{ minHeight: 280, flexShrink: 0 }}>{preview}</Box>
      </Stack>
    );
  }

  return (
    <Group grow h="100%">
      <Box
        style={{
          display: "flex",
          gap: compactSearch ? "0.5rem" : "1rem",
          flexDirection: "column",
          height: "100%",
        }}
      >
        <Box className={compactSearch ? classes.compactSearch : classes.search}>{search}</Box>
        {table}
      </Box>

      <Box
        style={{
          display: "flex",
          gap: "1rem",
          flexDirection: "column",
          height: "100%",
        }}
      >
        {preview}
      </Box>
    </Group>
  );
}

export default GridLayout;
