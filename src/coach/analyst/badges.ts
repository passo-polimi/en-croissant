import type { Annotation } from "@/utils/annotation";
import type { MoveClassification } from "./classifyMove";

/**
 * Maps a Coach Mode MoveClassification to En Croissant's native Annotation symbol
 * rendered on both `AnnotationHint` (board square badge) and `MoveCell` (notation).
 */
export function classificationToAnnotation(
  classification: MoveClassification,
  showAllBadges: boolean = true
): Annotation | null {
  switch (classification) {
    case "brilliant":
      return "!!";
    case "great":
      return "!";
    case "best":
      return showAllBadges ? "★" : null;
    case "excellent":
    case "good":
      return showAllBadges ? "✓" : null;
    case "book":
      return showAllBadges ? "📖" : null;
    case "inaccuracy":
      return "?!";
    case "mistake":
      return "?";
    case "blunder":
      return "??";
    case "miss":
      return "⊗";
    case "forced":
      return showAllBadges ? "□" : null;
    default:
      return null;
  }
}

export function getClassificationLabelIt(classification: MoveClassification): string {
  switch (classification) {
    case "brilliant":
      return "Mossa Brillante (!!)";
    case "great":
      return "Grande Mossa (!)";
    case "best":
      return "Mossa Migliore (★)";
    case "excellent":
      return "Eccellente (✓)";
    case "good":
      return "Buona (✓)";
    case "book":
      return "Da Libro (📖)";
    case "inaccuracy":
      return "Imprecisione (?!)";
    case "mistake":
      return "Errore (?)";
    case "blunder":
      return "Svista Grave (??)";
    case "miss":
      return "Occasione Mancata (⊗)";
    case "forced":
      return "Mossa Forzata (□)";
  }
}
