import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  IconBrain,
  IconCheck,
  IconDownload,
  IconExternalLink,
  IconFolder,
  IconRobot,
  IconSparkles,
} from "@tabler/icons-react";
import { join } from "@tauri-apps/api/path";
import { exists, mkdir } from "@tauri-apps/plugin-fs";
import { openPath, openUrl } from "@tauri-apps/plugin-opener";
import { platform } from "@tauri-apps/plugin-os";
import { useAtom, useAtomValue } from "jotai";
import React, { useMemo, useState } from "react";
import { commands } from "@/bindings";
import { BOT_PERSONAS } from "@/config/botPersonas";
import { enginesAtom, storedEnginesDirAtom } from "@/state/atoms";
import { getEnginesDir } from "@/utils/directories";
import { isMaiaEngine, type LocalEngine, MAIA_DEFAULT_GO_MODE } from "@/utils/engines";

const LC0_CPU_OPENBLAS_URL =
  "https://github.com/LeelaChessZero/lc0/releases/download/v0.32.1/lc0-v0.32.1-windows-cpu-openblas.zip";

const MAIA_PRESETS = [
  {
    elo: 1100,
    name: "Maia 1100",
    file: "maia-1100.pb.gz",
    url: "https://raw.githubusercontent.com/CSSLab/maia-chess/master/maia_weights/maia-1100.pb.gz",
  },
  {
    elo: 1500,
    name: "Maia 1500",
    file: "maia-1500.pb.gz",
    url: "https://raw.githubusercontent.com/CSSLab/maia-chess/master/maia_weights/maia-1500.pb.gz",
  },
  {
    elo: 1900,
    name: "Maia 1900",
    file: "maia-1900.pb.gz",
    url: "https://raw.githubusercontent.com/CSSLab/maia-chess/master/maia_weights/maia-1900.pb.gz",
  },
] as const;

export default function HumanBotEnginesTab() {
  const storedEnginesDir = useAtomValue(storedEnginesDirAtom);
  const [engines, setEngines] = useAtom(enginesAtom);
  const [installingMaia, setInstallingMaia] = useState(false);
  const [installFeedback, setInstallFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  let isMobileOs = false;
  try {
    const p = platform();
    isMobileOs = p === "android" || p === "ios";
  } catch {
    isMobileOs = false;
  }

  const installedMaiaNames = useMemo(
    () =>
      new Set(
        (engines ?? [])
          .filter((e) => e.type === "local" && isMaiaEngine(e))
          .map((e) => e.name)
      ),
    [engines]
  );

  const handleOpenFolder = async () => {
    try {
      const dir = storedEnginesDir || (await getEnginesDir());
      await openPath(dir);
    } catch (e) {
      console.error("Failed to open engines dir:", e);
    }
  };

  const handleInstallMaia = async () => {
    setInstallingMaia(true);
    setInstallFeedback(null);
    try {
      const baseEnginesDir = storedEnginesDir || (await getEnginesDir());
      const lc0Dir = await join(baseEnginesDir, "lc0-v0.32.1-windows-cpu-openblas");
      const weightsDir = await join(baseEnginesDir, "maia_weights");
      const lc0ExePath = await join(lc0Dir, "lc0.exe");

      if (!(await exists(lc0Dir))) {
        await mkdir(lc0Dir, { recursive: true });
      }
      if (!(await exists(weightsDir))) {
        await mkdir(weightsDir, { recursive: true });
      }

      if (!(await exists(lc0ExePath))) {
        await commands.downloadFile(
          "maia_lc0_cpu",
          LC0_CPU_OPENBLAS_URL,
          lc0Dir,
          null,
          null,
          null
        );
      }

      const newEngines: LocalEngine[] = [];
      for (const preset of MAIA_PRESETS) {
        const weightPath = await join(weightsDir, preset.file);
        if (!(await exists(weightPath))) {
          await commands.downloadFile(
            `maia_weight_${preset.elo}`,
            preset.url,
            weightPath,
            null,
            null,
            null
          );
        }
        newEngines.push({
          type: "local",
          id: crypto.randomUUID(),
          name: preset.name,
          version: "Lc0 v0.32.1 CPU",
          path: lc0ExePath,
          image: "https://lczero.org/images/logo.svg",
          elo: preset.elo,
          loaded: true,
          go: MAIA_DEFAULT_GO_MODE,
          settings: [
            { name: "WeightsFile", value: weightPath },
            { name: "Backend", value: "blas" },
            { name: "Threads", value: 1 },
            { name: "MultiPV", value: 1 },
          ],
        });
      }

      await setEngines(async (prev) => {
        const list = (await prev) ?? [];
        const existingNames = new Set(list.map((e) => e.name));
        const toAdd = newEngines.filter((ne) => !existingNames.has(ne.name));
        return [...list, ...toAdd];
      });

      setInstallFeedback({
        type: "success",
        text: "Maia 1100, 1500 e 1900 configurati con Lc0 CPU (WeightsFile + Nodes = 1).",
      });
    } catch (err) {
      setInstallFeedback({
        type: "error",
        text: `Errore installazione Maia: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setInstallingMaia(false);
    }
  };

  return (
    <Stack gap="md" p="xs">
      <Alert
        icon={<IconSparkles size="1.2rem" />}
        title="Motori a Gioco Umano & Bot con Personalità"
        color="lime"
        variant="light"
      >
        In questa sezione puoi integrare motori con stile di gioco umano (come <b>Maia Chess</b> e <b>Rodent IV</b>) e collegarli ai personaggi e al Coach virtuale per un'esperienza di allenamento offline realistica.
      </Alert>

      {!isMobileOs && (
        <Group justify="space-between">
          <Text size="sm" c="dimmed">
            I motori scaricati possono essere inseriti nella cartella locale dei motori di En Croissant:
          </Text>
          <Button
            leftSection={<IconFolder size={16} />}
            variant="default"
            size="xs"
            onClick={handleOpenFolder}
          >
            Apri Cartella Motori Locale
          </Button>
        </Group>
      )}

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        {/* Card Maia Chess */}
        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Group justify="space-between" mb="xs">
            <Group gap="xs">
              <IconBrain size={24} color="#81B64C" />
              <Title order={4}>Maia Chess</Title>
            </Group>
            <Badge color="green">Reti Neurali (1100–1900)</Badge>
          </Group>

          <Text size="sm" c="dimmed" mb="sm">
            Maia è una rete neurale basata su Leela Chess Zero (LCZero) addestrata per replicare le mosse e gli errori umani in base alla fascia Elo, anziché cercare la mossa perfetta del computer.
          </Text>

          <Stack gap="xs" mb="md">
            <Text size="xs" fw={600}>
              Modelli pronti (Lc0 CPU OpenBLAS + Nodes = 1):
            </Text>
            <Group gap={6}>
              <Badge
                variant={installedMaiaNames.has("Maia 1100") ? "filled" : "outline"}
                color="green"
                size="sm"
              >
                Maia 1100 {installedMaiaNames.has("Maia 1100") ? "✓" : "(Principianti)"}
              </Badge>
              <Badge
                variant={installedMaiaNames.has("Maia 1500") ? "filled" : "outline"}
                color="green"
                size="sm"
              >
                Maia 1500 {installedMaiaNames.has("Maia 1500") ? "✓" : "(Intermedi)"}
              </Badge>
              <Badge
                variant={installedMaiaNames.has("Maia 1900") ? "filled" : "outline"}
                color="green"
                size="sm"
              >
                Maia 1900 {installedMaiaNames.has("Maia 1900") ? "✓" : "(Avanzati)"}
              </Badge>
            </Group>
            <Text size="xs" c="dimmed">
              Usa Lc0 CPU (OpenBLAS), imposta automaticamente <code>WeightsFile</code> per ogni livello e forza il limite <code>Nodes = 1</code> sia in Partita che in Allenamento con Coach.
            </Text>
            {installFeedback && (
              <Alert
                color={installFeedback.type === "success" ? "green" : "red"}
                p="xs"
                radius="sm"
              >
                <Text size="xs">{installFeedback.text}</Text>
              </Alert>
            )}
          </Stack>

          <Stack gap="xs">
            <Button
              leftSection={
                installingMaia ? (
                  <Loader size={14} />
                ) : installedMaiaNames.size >= 3 ? (
                  <IconCheck size={16} />
                ) : (
                  <IconDownload size={16} />
                )
              }
              color="green"
              fullWidth
              loading={installingMaia}
              onClick={handleInstallMaia}
            >
              {installedMaiaNames.size >= 3
                ? "Maia 1100 / 1500 / 1900 Già Configurati (Ripara)"
                : "Installa & Configura Maia Automaticamente"}
            </Button>
            <Group grow gap="xs">
              <Button
                leftSection={<IconExternalLink size={14} />}
                variant="light"
                color="green"
                size="xs"
                onClick={() => openUrl("https://github.com/CSSLab/maia-chess/tree/master/maia_weights")}
              >
                Pesi Maia (.pb.gz)
              </Button>
              <Button
                leftSection={<IconExternalLink size={14} />}
                variant="light"
                color="gray"
                size="xs"
                onClick={() => openUrl("https://lczero.org/")}
              >
                Sito Lc0
              </Button>
            </Group>
          </Stack>
        </Card>

        {/* Card Rodent IV */}
        <Card shadow="sm" padding="lg" radius="md" withBorder>
          <Group justify="space-between" mb="xs">
            <Group gap="xs">
              <IconRobot size={24} color="#3498DB" />
              <Title order={4}>Rodent IV</Title>
            </Group>
            <Badge color="blue">File Personalità (.txt)</Badge>
          </Group>

          <Text size="sm" c="dimmed" mb="sm">
            Rodent IV è il motore scacchistico open-source più celebre per le personalità regolabili tramite semplici file di testo. Include stili come Aggressivo (Mikhail Tal), Solido (Petrosian), Cauto o Difensivo.
          </Text>

          <Stack gap="xs" mb="md">
            <Text size="xs" fw={600}>
              Personalità integrate:
            </Text>
            <Group gap={6}>
              <Badge variant="outline" size="sm">Defender</Badge>
              <Badge variant="outline" size="sm">Attacker</Badge>
              <Badge variant="outline" size="sm">Positional</Badge>
              <Badge variant="outline" size="sm">Wild</Badge>
            </Group>
            <Text size="xs" c="dimmed">
              Configurazione: aggiungi l'eseguibile Rodent IV e specifica il parametro UCI <code>PersonalityFile</code> nelle impostazioni motore.
            </Text>
          </Stack>

          <Button
            leftSection={<IconExternalLink size={16} />}
            variant="light"
            color="blue"
            fullWidth
            onClick={() => openUrl("https://github.com/nescitus/rodent-iv")}
          >
            Repository & Personalità Rodent IV
          </Button>
        </Card>
      </SimpleGrid>

      <Divider my="xs" />

      {/* Sezione Personaggi Virtuali */}
      <Title order={4}>Personaggi e Coach Associabili</Title>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="sm">
        {BOT_PERSONAS.map((bot) => (
          <Card key={bot.id} shadow="xs" padding="sm" radius="md" withBorder>
            <Group gap="xs" mb={6}>
              <img src={bot.avatarUrl} alt={bot.name} width={36} height={36} style={{ borderRadius: "50%" }} />
              <div>
                <Text size="sm" fw={700}>{bot.name}</Text>
                <Badge size="xs" color="gray">Elo {bot.elo}</Badge>
              </div>
            </Group>
            <Text size="xs" c="dimmed" lineClamp={2}>
              {bot.description}
            </Text>
          </Card>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
