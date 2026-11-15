import {
  Alert,
  Badge,
  Button,
  Card,
  Divider,
  Group,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  IconBrain,
  IconCpu,
  IconDownload,
  IconExternalLink,
  IconFolder,
  IconInfoCircle,
  IconRobot,
  IconSparkles,
} from "@tabler/icons-react";
import { openPath, openUrl } from "@tauri-apps/plugin-opener";
import { useAtomValue } from "jotai";
import React from "react";
import { BOT_PERSONAS } from "@/config/botPersonas";
import { storedEnginesDirAtom } from "@/state/atoms";
import { getEnginesDir } from "@/utils/directories";

export default function HumanBotEnginesTab() {
  const storedEnginesDir = useAtomValue(storedEnginesDirAtom);

  const handleOpenFolder = async () => {
    try {
      const dir = storedEnginesDir || (await getEnginesDir());
      await openPath(dir);
    } catch (e) {
      console.error("Failed to open engines dir:", e);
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
              Modelli disponibili:
            </Text>
            <Group gap={6}>
              <Badge variant="outline" size="sm">Maia 1100 (Principianti)</Badge>
              <Badge variant="outline" size="sm">Maia 1500 (Intermedi)</Badge>
              <Badge variant="outline" size="sm">Maia 1900 (Avanzati)</Badge>
            </Group>
            <Text size="xs" c="dimmed">
              Configurazione: scarica il binario LCZero e i pesi <code>.pb.gz</code> di Maia, poi aggiungilo dalla scheda "Locale" puntando all'eseguibile.
            </Text>
          </Stack>

          <Button
            leftSection={<IconExternalLink size={16} />}
            variant="light"
            color="green"
            fullWidth
            onClick={() => openUrl("https://maiachess.com")}
          >
            Sito Ufficiale & Download Maia
          </Button>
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
