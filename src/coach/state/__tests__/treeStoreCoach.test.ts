import { describe, it, expect } from "vitest";
import { parseUci } from "chessops";
import { createTreeStore } from "@/state/store/tree";

describe("TreeStore coach extensions", () => {
  it("replaceShapes replaces all existing shapes cleanly instead of toggling", () => {
    const store = createTreeStore();
    store.getState().makeMove({ payload: parseUci("e2e4")! });

    store.getState().replaceShapes([
      { orig: "g1", brush: "paleBlue" },
    ]);
    expect(store.getState().currentNode().shapes).toHaveLength(1);

    // Calling replaceShapes again replaces rather than leaving both or toggling off
    store.getState().replaceShapes([
      { orig: "g1", dest: "f3", brush: "green" },
      { orig: "d8", dest: "h4", brush: "red" },
    ]);
    const shapes = store.getState().currentNode().shapes;
    expect(shapes).toHaveLength(2);
    expect(shapes[0].dest).toBe("f3");
    expect(shapes[1].dest).toBe("h4");
  });

  it("setScoreAtPath and setAnnotationAtPath update target nodes without requiring active cursor at path", () => {
    const store = createTreeStore();
    store.getState().makeMove({ payload: parseUci("e2e4")! }); // path [0]
    store.getState().makeMove({ payload: parseUci("e7e5")! }); // path [0, 0]

    // Navigate back to [0] while annotating [0, 0]
    store.getState().goToMove([0]);
    store.getState().setScoreAtPath([0, 0], {
      value: { type: "cp", value: 25 },
      wdl: null,
    });
    store.getState().setAnnotationAtPath([0, 0], "!");

    const node = store.getState().getNode([0, 0]);
    expect(node?.score?.value).toEqual({ type: "cp", value: 25 });
    expect(node?.annotations).toEqual(["!"]);

    // Replacing an annotation in the same group replaces it cleanly
    store.getState().setAnnotationAtPath([0, 0], "??");
    expect(store.getState().getNode([0, 0])?.annotations).toEqual(["??"]);

    // Idempotent calls must preserve root reference to avoid React/Zustand re-render loops
    const rootRefBefore = store.getState().root;
    store.getState().setAnnotationAtPath([0, 0], "??");
    store.getState().setScoreAtPath([0, 0], {
      value: { type: "cp", value: 25 },
      wdl: null,
    });
    expect(store.getState().root).toBe(rootRefBefore);
  });

  it("truncateAfterPath removes subsequent moves and sets active position to path", () => {
    const store = createTreeStore();
    store.getState().makeMove({ payload: parseUci("e2e4")! }); // [0]
    store.getState().makeMove({ payload: parseUci("e7e5")! }); // [0, 0]
    store.getState().makeMove({ payload: parseUci("g1f3")! }); // [0, 0, 0]

    store.getState().truncateAfterPath([0]);

    expect(store.getState().position).toEqual([0]);
    expect(store.getState().currentNode().san).toBe("e4");
    expect(store.getState().currentNode().children).toHaveLength(0);
  });
});
