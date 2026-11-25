import React from "react";
import type { CoachAvatar as CoachAvatarConfig, Mood } from "../personas/types";

export interface CoachAvatarProps {
  coachId: string;
  mood?: Mood;
  size?: number;
  accentColor?: string;
  avatar?: CoachAvatarConfig;
  displayName?: string;
}

export const CoachAvatar: React.FC<CoachAvatarProps> = ({
  coachId,
  mood = "neutral",
  size = 72,
  accentColor = "#3b82f6",
  avatar,
  displayName,
}) => {
  if (avatar && (avatar.kind === "image" || avatar.kind === "dataUrl")) {
    const moodSrc = avatar.moods?.[mood] ?? avatar.src;
    return (
      <div
        style={{
          width: size,
          height: size,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: "50%",
          boxShadow: `0 0 0 3px ${accentColor}55`,
          background: "var(--mantine-color-body, #1e1d1a)",
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        <img
          src={moodSrc}
          alt={displayName ?? coachId}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>
    );
  }

  const renderMouth = () => {
    switch (mood) {
      case "happy":
        return <path d="M 38 66 Q 50 78 62 66" fill="none" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />;
      case "proud":
        return <path d="M 40 68 Q 50 75 62 65" fill="none" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />;
      case "surprised":
        return <ellipse cx="50" cy="68" rx="6" ry="8" fill="#1f2937" />;
      case "worried":
        return <path d="M 40 72 Q 50 63 60 72" fill="none" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />;
      case "thinking":
        return <path d="M 42 68 Q 50 66 58 70" fill="none" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />;
      case "neutral":
      default:
        return <path d="M 42 68 L 58 68" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />;
    }
  };

  const renderEyes = () => {
    switch (mood) {
      case "happy":
      case "proud":
        return (
          <>
            <path d="M 35 48 Q 40 42 45 48" fill="none" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />
            <path d="M 55 48 Q 60 42 65 48" fill="none" stroke="#1f2937" strokeWidth="3" strokeLinecap="round" />
          </>
        );
      case "surprised":
        return (
          <>
            <circle cx="40" cy="48" r="5" fill="#1f2937" />
            <circle cx="60" cy="48" r="5" fill="#1f2937" />
          </>
        );
      case "worried":
        return (
          <>
            <circle cx="40" cy="50" r="3.5" fill="#1f2937" />
            <circle cx="60" cy="50" r="3.5" fill="#1f2937" />
            <path d="M 34 42 L 44 45" stroke="#1f2937" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 66 42 L 56 45" stroke="#1f2937" strokeWidth="2.5" strokeLinecap="round" />
          </>
        );
      case "thinking":
        return (
          <>
            <circle cx="40" cy="45" r="3.5" fill="#1f2937" />
            <circle cx="60" cy="45" r="3.5" fill="#1f2937" />
            <path d="M 34 42 L 44 40" stroke="#1f2937" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 56 44 L 66 42" stroke="#1f2937" strokeWidth="2.5" strokeLinecap="round" />
          </>
        );
      case "neutral":
      default:
        return (
          <>
            <circle cx="40" cy="48" r="4" fill="#1f2937" />
            <circle cx="60" cy="48" r="4" fill="#1f2937" />
          </>
        );
    }
  };

  const renderAccessories = () => {
    if (coachId === "gothamchess") {
      return (
        <>
          {/* Styled dark hair & hoodie collar + modern rectangular glasses + mini rook badge */}
          <path
            d="M 24 44 C 22 22, 78 20, 76 44 C 72 28, 56 26, 48 28 C 36 24, 26 32, 24 44 Z"
            fill="#1f2937"
          />
          <rect x="31" y="42" width="16" height="12" rx="3" fill="none" stroke="#111827" strokeWidth="2.6" />
          <rect x="53" y="42" width="16" height="12" rx="3" fill="none" stroke="#111827" strokeWidth="2.6" />
          <line x1="47" y1="47" x2="53" y2="47" stroke="#111827" strokeWidth="2.4" />
          <path d="M 28 84 Q 50 78 72 84 L 78 98 L 22 98 Z" fill="#111827" />
          {/* Subtle red accent tie/emblem */}
          <path d="M 46 84 L 54 84 L 53 91 L 47 91 Z" fill="#ef4444" />
        </>
      );
    }
    if (coachId === "aurelio") {
      return (
        <>
          <path d="M 28 42 C 24 24, 76 24, 72 42 C 78 32, 68 20, 50 20 C 32 20, 22 32, 28 42 Z" fill="#9ca3af" />
          <path d="M 34 68 Q 50 88 66 68 Q 50 80 34 68 Z" fill="#9ca3af" opacity="0.9" />
        </>
      );
    }
    if (coachId === "lampo") {
      return (
        <>
          <path d="M 26 40 L 32 22 L 42 30 L 50 16 L 58 30 L 68 22 L 74 40 Z" fill="#d97706" />
          <path d="M 48 24 L 52 24 L 49 29 L 53 29 L 47 36 L 49 31 L 46 31 Z" fill="#fbbf24" />
        </>
      );
    }
    if (coachId === "professore") {
      return (
        <>
          <path d="M 28 40 C 26 26, 74 26, 72 40 C 70 25, 30 25, 28 40 Z" fill="#4b5563" />
          <circle cx="40" cy="48" r="8" fill="none" stroke="#1f2937" strokeWidth="2.5" />
          <circle cx="60" cy="48" r="8" fill="none" stroke="#1f2937" strokeWidth="2.5" />
          <line x1="48" y1="48" x2="52" y2="48" stroke="#1f2937" strokeWidth="2.5" />
          <polygon points="45,86 55,86 50,83" fill="#10b981" />
          <polygon points="42,82 50,85 42,88" fill="#059669" />
          <polygon points="58,82 50,85 58,88" fill="#059669" />
        </>
      );
    }
    // Generic custom SVG coach fallback
    return (
      <path d="M 28 42 C 26 24, 74 24, 72 42 C 70 26, 30 26, 28 42 Z" fill={accentColor} opacity="0.85" />
    );
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "50%",
        boxShadow: `0 0 0 3px ${accentColor}40`,
        background: "var(--mantine-color-body, #ffffff)",
        overflow: "hidden",
        position: "relative",
        flexShrink: 0,
      }}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        style={{
          transition: "transform 0.2s ease-out",
        }}
      >
        <circle cx="50" cy="50" r="48" fill={`${accentColor}18`} />
        <rect x="44" y="70" width="12" height="15" fill="#fcd34d" rx="4" />
        <circle cx="50" cy="52" r="26" fill="#fde68a" />
        {renderAccessories()}
        {renderEyes()}
        <circle cx="50" cy="58" r="1.5" fill="#d97706" />
        {renderMouth()}
      </svg>
    </div>
  );
};
