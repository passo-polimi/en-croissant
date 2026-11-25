import { describe, it, expect } from "vitest";
import { ANNOTATION_INFO, NAG_INFO, type Annotation } from "@/utils/annotation";
import {
  classificationToAnnotation,
  getClassificationLabelIt,
} from "../badges";
import type { MoveClassification } from "../classifyMove";

describe("Live move classification badges and NAG consistency", () => {
  const allClassifications: MoveClassification[] = [
    "brilliant",
    "great",
    "best",
    "excellent",
    "good",
    "book",
    "inaccuracy",
    "mistake",
    "blunder",
    "miss",
    "forced",
  ];

  it("maps every classification to a valid Annotation when showAllBadges is true", () => {
    const expected: Record<MoveClassification, Annotation> = {
      brilliant: "!!",
      great: "!",
      best: "★",
      excellent: "✓",
      good: "✓",
      book: "📖",
      inaccuracy: "?!",
      mistake: "?",
      blunder: "??",
      miss: "⊗",
      forced: "□",
    };

    for (const cls of allClassifications) {
      const symbol = classificationToAnnotation(cls, true);
      expect(symbol).toBe(expected[cls]);
      expect(ANNOTATION_INFO[symbol!]).toBeDefined();
      const nag = ANNOTATION_INFO[symbol!].nag;
      expect(NAG_INFO.get(`$${nag}`)).toBe(symbol);
    }
  });

  it("suppresses subtle positive badges (best, excellent, good, book, forced) when showAllBadges is false", () => {
    expect(classificationToAnnotation("best", false)).toBeNull();
    expect(classificationToAnnotation("excellent", false)).toBeNull();
    expect(classificationToAnnotation("good", false)).toBeNull();
    expect(classificationToAnnotation("book", false)).toBeNull();
    expect(classificationToAnnotation("forced", false)).toBeNull();

    // Critical classifications remain visible even when showAllBadges is false
    expect(classificationToAnnotation("brilliant", false)).toBe("!!");
    expect(classificationToAnnotation("great", false)).toBe("!");
    expect(classificationToAnnotation("inaccuracy", false)).toBe("?!");
    expect(classificationToAnnotation("mistake", false)).toBe("?");
    expect(classificationToAnnotation("blunder", false)).toBe("??");
    expect(classificationToAnnotation("miss", false)).toBe("⊗");
  });

  it("provides Italian classification labels with embedded symbols for UI badges", () => {
    for (const cls of allClassifications) {
      const label = getClassificationLabelIt(cls);
      expect(label.length).toBeGreaterThan(3);
    }
    expect(getClassificationLabelIt("miss")).toContain("⊗");
    expect(getClassificationLabelIt("best")).toContain("★");
    expect(getClassificationLabelIt("book")).toContain("📖");
  });
});
