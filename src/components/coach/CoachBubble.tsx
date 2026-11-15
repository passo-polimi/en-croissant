import {
  ActionIcon,
  Avatar,
  Badge,
  Box,
  Collapse,
  Combobox,
  Flex,
  Group,
  Paper,
  Stack,
  Text,
  Tooltip,
  useCombobox,
} from "@mantine/core";
import {
  IconChevronDown,
  IconChevronUp,
  IconMessageCircle,
  IconSparkles,
  IconUserCheck,
} from "@tabler/icons-react";
import { useAtom, useAtomValue } from "jotai";
import React, { useEffect, useMemo, useState } from "react";
import {
  BOT_PERSONAS,
  type BotPersona,
  getBotPersona,
  getEvaluationExplanation,
  getRandomQuote,
  selectedBotPersonaAtom,
} from "@/config/botPersonas";
import { uiThemeModeAtom } from "@/config/uiMode";
import type { Annotation } from "@/utils/annotation";

interface CoachBubbleProps {
  annotation?: Annotation | null;
  evalCentipawns?: number | null;
  turn?: "white" | "black";
  isPlayerTurn?: boolean;
  gameStatus?: "playing" | "gameOver" | "settingUp";
  winner?: "player" | "bot" | "draw" | null;
}

export default function CoachBubble({
  annotation,
  evalCentipawns,
  turn,
  isPlayerTurn,
  gameStatus = "playing",
  winner,
}: CoachBubbleProps) {
  const uiThemeMode = useAtomValue(uiThemeModeAtom);
  const [selectedPersonaId, setSelectedPersonaId] = useAtom(selectedBotPersonaAtom);
  const [minimized, setMinimized] = useState(false);

  const persona: BotPersona = useMemo(() => {
    return getBotPersona(selectedPersonaId);
  }, [selectedPersonaId]);

  const combobox = useCombobox({
    onDropdownClose: () => combobox.resetSelectedOption(),
  });

  // Calculate dynamic quote based on game events & evaluations
  const currentDialogue = useMemo(() => {
    if (gameStatus === "gameOver") {
      if (winner === "player") return getRandomQuote(persona.quotes.loss);
      if (winner === "bot") return getRandomQuote(persona.quotes.win);
      return getRandomQuote(persona.quotes.draw);
    }

    if (annotation) {
      if (annotation === "!!") return getRandomQuote(persona.quotes.playerBrilliant);
      if (annotation === "!" || annotation === "!?") return getRandomQuote(persona.quotes.playerGood);
      if (annotation === "??" || annotation === "⊗") return getRandomQuote(persona.quotes.playerBlunder);
      if (annotation === "?" || annotation === "?!") return getRandomQuote(persona.quotes.playerMistake);
    }

    if (typeof evalCentipawns === "number") {
      if (evalCentipawns > 350) {
        return isPlayerTurn
          ? getRandomQuote(persona.quotes.botLosing)
          : getRandomQuote(persona.quotes.botWinning);
      }
      if (evalCentipawns < -350) {
        return isPlayerTurn
          ? getRandomQuote(persona.quotes.botWinning)
          : getRandomQuote(persona.quotes.botLosing);
      }
    }

    return getRandomQuote(persona.quotes.gameStart);
  }, [gameStatus, winner, annotation, evalCentipawns, isPlayerTurn, persona]);

  const explanation = useMemo(() => {
    if (!annotation) return null;
    return getEvaluationExplanation(annotation);
  }, [annotation]);

  // Se non in modalità enhanced, non renderizza nulla (Reversibilità Totale)
  if (uiThemeMode !== "enhanced") {
    return null;
  }

  return (
    <Paper
      p="sm"
      mb="xs"
      style={{
        backgroundColor: "var(--chess-bg-surface, #302E2B)",
        border: "1px solid var(--chess-border, #403D37)",
        borderRadius: "12px",
        boxShadow: "0 4px 16px rgba(0, 0, 0, 0.28)",
        position: "relative",
        transition: "all 0.2s ease",
      }}
    >
      <Group justify="space-between" align="center" wrap="nowrap" mb={minimized ? 0 : "xs"}>
        <Combobox
          store={combobox}
          onOptionSubmit={(val) => {
            setSelectedPersonaId(val);
            combobox.closeDropdown();
          }}
        >
          <Combobox.Target>
            <Group
              gap="xs"
              style={{ cursor: "pointer", userSelect: "none" }}
              onClick={() => combobox.toggleDropdown()}
            >
              <Avatar
                src={persona.avatarUrl}
                alt={persona.name}
                radius="xl"
                size={minimized ? 32 : 44}
                style={{
                  border: "2px solid #81B64C",
                  boxShadow: "0 2px 8px rgba(129, 182, 76, 0.3)",
                }}
              />
              <div>
                <Group gap={6} align="center">
                  <Text fw={700} size="sm" c="#FFFFFF">
                    {persona.name}
                  </Text>
                  <Badge size="xs" color="gray" variant="filled">
                    Elo {persona.elo}
                  </Badge>
                  <IconChevronDown size={14} color="#9E9C98" />
                </Group>
                {!minimized && (
                  <Text size="xs" c="#81B64C" fw={500}>
                    {persona.style}
                  </Text>
                )}
              </div>
            </Group>
          </Combobox.Target>

          <Combobox.Dropdown
            style={{
              backgroundColor: "var(--chess-bg-surface-elevated, #3B3834)",
              borderColor: "var(--chess-border, #48443E)",
              zIndex: 1000,
            }}
          >
            <Combobox.Options>
              {BOT_PERSONAS.map((b) => (
                <Combobox.Option value={b.id} key={b.id}>
                  <Group gap="xs">
                    <Avatar src={b.avatarUrl} size={28} radius="xl" />
                    <div>
                      <Text size="xs" fw={600} c="#FFFFFF">
                        {b.name} ({b.elo})
                      </Text>
                      <Text size="10px" c="#C3C2C0">
                        {b.style}
                      </Text>
                    </div>
                  </Group>
                </Combobox.Option>
              ))}
            </Combobox.Options>
          </Combobox.Dropdown>
        </Combobox>

        <Group gap={4}>
          <Tooltip label={minimized ? "Espandi commento" : "Minimizza commento"}>
            <ActionIcon
              variant="subtle"
              color="gray"
              size="sm"
              onClick={() => setMinimized((prev) => !prev)}
            >
              {minimized ? <IconChevronDown size={16} /> : <IconChevronUp size={16} />}
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>

      <Collapse expanded={!minimized}>
        {/* Fumetto con indicatore a triangolo */}
        <Box
          p="xs"
          style={{
            backgroundColor: "var(--chess-bg-surface-elevated, #3B3834)",
            borderRadius: "10px",
            position: "relative",
            border: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          {/* Triangolino superiore del fumetto */}
          <Box
            style={{
              position: "absolute",
              top: "-6px",
              left: "24px",
              width: 0,
              height: 0,
              borderLeft: "6px solid transparent",
              borderRight: "6px solid transparent",
              borderBottom: "6px solid var(--chess-bg-surface-elevated, #3B3834)",
            }}
          />

          <Text size="xs" c="#E5E5E5" style={{ lineHeight: 1.45, fontStyle: "italic" }}>
            "{currentDialogue}"
          </Text>

          {explanation && (
            <Box
              mt={6}
              pt={6}
              style={{
                borderTop: "1px dashed rgba(255, 255, 255, 0.12)",
              }}
            >
              <Group gap={6} align="center">
                <Badge
                  size="xs"
                  variant="filled"
                  color={
                    annotation === "!!"
                      ? "teal"
                      : annotation === "!"
                      ? "lime"
                      : annotation === "??"
                      ? "red"
                      : "orange"
                  }
                >
                  {explanation.label}
                </Badge>
                <Text size="xs" c="#C3C2C0">
                  {explanation.explanation}
                </Text>
              </Group>
            </Box>
          )}
        </Box>
      </Collapse>
    </Paper>
  );
}
