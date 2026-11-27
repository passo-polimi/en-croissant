import { ActionIcon, Alert, Button, Group, Stack, Text } from "@mantine/core";
import { IconAlertTriangle, IconCpu, IconX } from "@tabler/icons-react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { MobileLayoutMode } from "@/hooks/useMobileLayout";

export type EngineNoticeReason = "no-engine" | "engine-error";

export interface EngineNoticeOverlayProps {
  reason: EngineNoticeReason | null;
  errorDetail?: string;
  layoutMode: MobileLayoutMode;
  forceOpen?: boolean;
  onForceOpenConsumed?: () => void;
  onDismissedChange?: (dismissed: boolean) => void;
}

function getStorageKey(reason: EngineNoticeReason): string {
  return `engineNoticeDismissed:${reason}`;
}

export function EngineNoticeOverlay({
  reason,
  errorDetail,
  layoutMode,
  forceOpen = false,
  onForceOpenConsumed,
  onDismissedChange,
}: EngineNoticeOverlayProps) {
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!reason || typeof sessionStorage === "undefined") return false;
    return sessionStorage.getItem(getStorageKey(reason)) === "1";
  });

  useEffect(() => {
    if (!reason) {
      setDismissed(false);
      onDismissedChange?.(false);
      return;
    }
    const isDismissed =
      typeof sessionStorage !== "undefined" &&
      sessionStorage.getItem(getStorageKey(reason)) === "1";
    setDismissed(isDismissed);
    onDismissedChange?.(isDismissed);
  }, [reason, onDismissedChange]);

  useEffect(() => {
    if (forceOpen && reason) {
      if (typeof sessionStorage !== "undefined") {
        sessionStorage.removeItem(getStorageKey(reason));
      }
      setDismissed(false);
      onDismissedChange?.(false);
      onForceOpenConsumed?.();
    }
  }, [forceOpen, reason, onDismissedChange, onForceOpenConsumed]);

  if (!reason || dismissed) return null;

  const isLandscape = layoutMode === "landscape";
  const title =
    reason === "no-engine"
      ? "Nessun motore configurato"
      : "Motore non avviabile";
  const description =
    reason === "no-engine"
      ? 'Aggiungi Stockfish nelle impostazioni "Motori" per attivare Eval Bar live, simbolini e forza del coach.'
      : `Il motore configurato non ha risposto all'avvio${errorDetail ? `: ${errorDetail}` : "."}`;

  const handleDismiss = () => {
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem(getStorageKey(reason), "1");
    }
    setDismissed(true);
    onDismissedChange?.(true);
  };

  return (
    <div
      data-testid="engine-notice-overlay"
      style={{
        position: "fixed",
        top: isLandscape
          ? "calc(env(safe-area-inset-top, 0px) + 8px)"
          : "calc(env(safe-area-inset-top, 0px) + 46px)",
        right: isLandscape ? "calc(env(safe-area-inset-right, 0px) + 12px)" : "12px",
        left: isLandscape ? "auto" : "12px",
        maxWidth: 420,
        marginInline: isLandscape ? undefined : "auto",
        zIndex: 400,
        pointerEvents: "auto",
      }}
    >
      <Alert
        color="yellow"
        variant="filled"
        radius="md"
        icon={<IconAlertTriangle size={18} />}
        title={
          <Group justify="space-between" wrap="nowrap" gap="xs">
            <Text fw={700} size="sm">
              {title}
            </Text>
            <ActionIcon
              variant="subtle"
              color="dark"
              size={44}
              aria-label="Chiudi avviso motore"
              onClick={handleDismiss}
              style={{ marginTop: -8, marginRight: -8 }}
            >
              <IconX size={18} />
            </ActionIcon>
          </Group>
        }
        styles={{ body: { width: "100%" } }}
      >
        <Stack gap="xs">
          <Text size="xs">{description}</Text>
          <Group gap="xs">
            <Button
              size="xs"
              variant="white"
              color="dark"
              leftSection={<IconCpu size={14} />}
              onClick={() => navigate({ to: "/engines" })}
              style={{ minHeight: 36 }}
            >
              Apri Motori
            </Button>
          </Group>
        </Stack>
      </Alert>
    </div>
  );
}
