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
import React, { useMemo, useState } from "react";
import { useMobileLayout } from "@/hooks/useMobileLayout";
import {
  defaultCommentaryEngine,
} from "@/coach/commentary/engine";
import { mergeCoachPersonas } from "@/coach/personas/registry";
import type { CoachPersona } from "@/coach/personas/types";
import { coachUserPacksAtom } from "@/coach/state/coach";
import { CoachAvatar } from "@/coach/ui/CoachAvatar";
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
  isPlayerTurn,
  gameStatus = "playing",
  winner,
}: CoachBubbleProps) {
  const isMobile = useMobileLayout() !== "desktop";
  const uiThemeMode = useAtomValue(uiThemeModeAtom);
  const [selectedPersonaId, setSelectedPersonaId] = useAtom(selectedBotPersonaAtom);
  const userPacks = useAtomValue(coachUserPacksAtom);
  const [minimized, setMinimized] = useState(isMobile);

  const coachPacks = useMemo(() => mergeCoachPersonas(userPacks), [userPacks]);

  const activeCoachPack: CoachPersona | undefined = useMemo(
    () => coachPacks.find((c) => c.id === selectedPersonaId),
    [coachPacks, selectedPersonaId]
  );

  const persona: BotPersona = useMemo(() => {
    return getBotPersona(selectedPersonaId);
  }, [selectedPersonaId]);

  const combobox = useCombobox({
    onDropdownClose: () => combobox.resetSelectedOption(),
  });

  // Calculate dynamic quote based on game events & evaluations
  const currentDialogue = useMemo(() => {
    if (activeCoachPack) {
      if (gameStatus === "gameOver") {
        const ev =
          winner === "player"
            ? "game_win"
            : winner === "bot"
              ? "game_loss"
              : "game_draw";
        return defaultCommentaryEngine.generate(activeCoachPack, {
          event: ev,
          lang: "it",
          placeholders: { coach: activeCoachPack.displayName },
        }).text;
      }

      if (annotation) {
        const eventMap: Partial<Record<Annotation, Parameters<typeof defaultCommentaryEngine.generate>[1]["event"]>> = {
          "!!": "move_brilliant",
          "!": "move_great",
          "★": "move_best",
          "✓": "move_good",
          "📖": "move_book",
          "!?": "move_good",
          "□": "move_best",
          "?!": "move_inaccuracy",
          "?": "move_mistake",
          "??": "move_blunder",
          "⊗": "move_miss",
        };
        const ev = eventMap[annotation];
        if (ev) {
          return defaultCommentaryEngine.generate(activeCoachPack, {
            event: ev,
            lang: "it",
          }).text;
        }
      }

      if (typeof evalCentipawns === "number") {
        if (evalCentipawns > 350) {
          return defaultCommentaryEngine.generate(activeCoachPack, {
            event: isPlayerTurn ? "eval_swing" : "bot_threat",
            lang: "it",
          }).text;
        }
        if (evalCentipawns < -350) {
          return defaultCommentaryEngine.generate(activeCoachPack, {
            event: isPlayerTurn ? "bot_threat" : "eval_swing",
            lang: "it",
          }).text;
        }
      }

      return defaultCommentaryEngine.generate(activeCoachPack, {
        event: "game_start",
        lang: "it",
        placeholders: { coach: activeCoachPack.displayName },
      }).text;
    }

    if (gameStatus === "gameOver") {
      if (winner === "player") return getRandomQuote(persona.quotes.loss);
      if (winner === "bot") return getRandomQuote(persona.quotes.win);
      return getRandomQuote(persona.quotes.draw);
    }

    if (annotation) {
      if (annotation === "!!") return getRandomQuote(persona.quotes.playerBrilliant);
      if (annotation === "!" || annotation === "!?" || annotation === "★" || annotation === "✓" || annotation === "📖" || annotation === "□") {
        return getRandomQuote(persona.quotes.playerGood);
      }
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
  }, [activeCoachPack, gameStatus, winner, annotation, evalCentipawns, isPlayerTurn, persona]);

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
      p={isMobile && minimized ? "xs" : "sm"}
      mb={isMobile ? 4 : "xs"}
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
              {activeCoachPack ? (
                <CoachAvatar
                  coachId={activeCoachPack.id}
                  avatar={activeCoachPack.avatar}
                  accentColor={activeCoachPack.accent}
                  displayName={activeCoachPack.displayName}
                  size={minimized ? 32 : 44}
                  mood="happy"
                />
              ) : (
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
              )}
              <div>
                <Group gap={6} align="center">
                  <Text fw={700} size="sm" c="#FFFFFF">
                    {activeCoachPack ? activeCoachPack.displayName : persona.name}
                  </Text>
                  <Badge size="xs" color="gray" variant="filled">
                    Elo {activeCoachPack ? activeCoachPack.elo.default : persona.elo}
                  </Badge>
                  <IconChevronDown size={14} color="#9E9C98" />
                </Group>
                {!minimized && (
                  <Text size="xs" c="#81B64C" fw={500}>
                    {activeCoachPack ? (activeCoachPack.subtitle ?? "Coach") : persona.style}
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
            <Combobox.Options mah={280} style={{ overflowY: "auto" }}>
              {coachPacks.map((c) => (
                <Combobox.Option value={c.id} key={c.id}>
                  <Group gap="xs">
                    <CoachAvatar
                      coachId={c.id}
                      avatar={c.avatar}
                      accentColor={c.accent}
                      displayName={c.displayName}
                      size={28}
                    />
                    <div>
                      <Text size="xs" fw={600} c="#FFFFFF">
                        {c.displayName} ({c.elo.default})
                      </Text>
                      <Text size="10px" c="#C3C2C0">
                        {c.subtitle ?? c.badge ?? "Coach Pack"}
                      </Text>
                    </div>
                  </Group>
                </Combobox.Option>
              ))}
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
                      ? "cyan"
                      : annotation === "!" || annotation === "★" || annotation === "✓"
                      ? "green"
                      : annotation === "📖"
                      ? "yellow"
                      : annotation === "□"
                      ? "blue"
                      : annotation === "??" || annotation === "⊗"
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
