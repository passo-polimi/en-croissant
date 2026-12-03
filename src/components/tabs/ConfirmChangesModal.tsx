import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useLoaderData } from "@tanstack/react-router";
import { useSetAtom } from "jotai";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import { tabsAtom } from "@/state/atoms";
import type { TreeStore } from "@/state/store/tree";
import { saveToFile, type Tab } from "@/utils/tabs";

function ConfirmChangesModal({
  opened,
  onClose,
  onConfirm,
  tab,
  getStore,
}: {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  tab: Tab;
  getStore: () => TreeStore | undefined;
}) {
  const { t } = useTranslation();
  const isMobile = useMobileLayout() !== "desktop";
  const setTabs = useSetAtom(tabsAtom);
  const { documentDir } = useLoaderData({ from: "/" });
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  function dismiss() {
    setSaveFailed(false);
    onClose();
  }

  function confirm() {
    onConfirm();
    dismiss();
  }

  async function saveAndConfirm() {
    setSaving(true);
    setSaveFailed(false);
    let saved: boolean;
    try {
      const store = getStore();
      if (!store) {
        setSaveFailed(true);
        return;
      }
      saved = await saveToFile({
        dir: documentDir,
        setTabs,
        tab,
        store,
        isUserSave: true,
      });
    } catch {
      setSaveFailed(true);
      return;
    } finally {
      setSaving(false);
    }
    if (saved) confirm();
  }

  return (
    <Modal
      withCloseButton={false}
      opened={opened}
      onClose={dismiss}
      closeOnEscape={!saving}
      closeOnClickOutside={!saving}
      centered
    >
      <Stack>
        <div>
          <Text fz="lg" fw="bold" mb={10}>
            {t("Tab.UnsavedChanges.Title", { defaultValue: "Unsaved Changes" })}
          </Text>
          <Text>
            {t("Tab.UnsavedChanges.Desc", {
              defaultValue: "You have unsaved changes. Do you want to save them before closing?",
            })}
          </Text>
        </div>

        {saveFailed && (
          <Text role="alert" c="red">
            {t("Tab.UnsavedChanges.SaveFailed", {
              defaultValue: "Could not save changes. Please try again.",
            })}
          </Text>
        )}
        <Group justify="flex-end" grow={isMobile}>
          <Button variant="default" disabled={saving} onClick={confirm}>
            {t("Tab.UnsavedChanges.Discard", { defaultValue: "Close Without Saving" })}
          </Button>
          <Button loading={saving} onClick={saveAndConfirm}>
            {t("Tab.UnsavedChanges.SaveAndClose", { defaultValue: "Save and Close" })}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export default ConfirmChangesModal;
