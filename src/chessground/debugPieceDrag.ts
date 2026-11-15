// Appendix A diagnostic instrumentation for piece drag debugging

export function initPieceDragDebugger() {
  if (typeof window === "undefined") return;

  const w = window as unknown as {
    __pieceDbg?: {
      log: unknown[];
      reset: () => void;
      dump: () => void;
      copy: () => void;
      disablePendulum?: () => void;
      enablePendulum?: () => void;
      stop: () => void;
    };
    copy?: (str: string) => void;
  };

  w.__pieceDbg?.stop?.();

  const log: Record<string, unknown>[] = [];
  const t0 = performance.now();
  const now = () => +(performance.now() - t0).toFixed(1);
  const push = (type: string, data: Record<string, unknown> = {}) =>
    log.push({ t: now(), type, ...data });

  const ids = new WeakMap<Element, number>();
  let seq = 0;
  const nodeId = (el: Element) => {
    if (!ids.has(el)) ids.set(el, ++seq);
    return ids.get(el);
  };

  const info = (el: HTMLElement) => ({
    node: nodeId(el),
    connected: el.isConnected,
    cls: el.className,
    inline: el.style.transform,
    computed: getComputedStyle(el).transform,
    anims: el
      .getAnimations()
      .map(
        (a: Animation) =>
          `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? a.id ?? "waapi"}:${a.playState}`
      ),
  });

  let pointer = { x: 0, y: 0 };
  let down = false,
    raf = 0,
    lastSig = "",
    lastSample = 0;

  const tick = () => {
    if (!down) return;
    const el = document.querySelector("piece.dragging") as HTMLElement | null;
    if (!el) {
      if (lastSig !== "none") {
        lastSig = "none";
        push("no piece.dragging");
      }
    } else {
      const r = el.getBoundingClientRect();
      const dist = Math.round(
        Math.hypot(
          r.left + r.width / 2 - pointer.x,
          r.top + r.height / 2 - pointer.y
        )
      );
      const stuck = dist > r.width; // piece is more than ~1 square away from cursor
      const i = info(el);
      const sig = [i.node, i.cls, i.anims.join(), stuck].join("|");
      if (sig !== lastSig || now() - lastSample > 150) {
        lastSig = sig;
        lastSample = now();
        push(stuck ? "DRAG-STUCK" : "drag-ok", { distFromCursor: dist, ...i });
      }
    }
    raf = requestAnimationFrame(tick);
  };

  const onDown = (e: PointerEvent) => {
    down = true;
    pointer = { x: e.clientX, y: e.clientY };
    const p = (e.target as Element | null)?.closest?.("piece") as HTMLElement | null;
    push("pointerdown:capture", { onPiece: !!p, ...(p ? info(p) : {}) });
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  };

  const onDownBubble = (e: PointerEvent) =>
    push("pointerdown:bubble", { defaultPrevented: e.defaultPrevented });

  const onMove = (e: PointerEvent) => {
    pointer = { x: e.clientX, y: e.clientY };
  };

  const onUp = () => {
    if (down) push("pointerup");
    down = false;
    cancelAnimationFrame(raf);
    lastSig = "";
  };

  document.addEventListener("pointerdown", onDown, true);
  window.addEventListener("pointerdown", onDownBubble, false);
  document.addEventListener("pointermove", onMove, true);
  document.addEventListener("pointerup", onUp, true);

  // Piece nodes added/removed and class changes
  const mo = new MutationObserver((recs) => {
    for (const r of recs) {
      if (r.type === "attributes" && (r.target as Element).localName === "piece") {
        push("class", {
          node: nodeId(r.target as Element),
          cls: (r.target as Element).className,
        });
      }
      if (r.type === "childList") {
        r.addedNodes.forEach(
          (n) =>
            (n as Element).localName === "piece" &&
            push("piece+", { node: nodeId(n as Element) })
        );
        r.removedNodes.forEach(
          (n) =>
            (n as Element).localName === "piece" &&
            push("piece-", { node: nodeId(n as Element) })
        );
      }
    }
  });

  mo.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class"],
  });

  let po: PerformanceObserver | undefined;
  try {
    po = new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => push("longtask", { ms: Math.round(e.duration) }))
    );
    po.observe({ entryTypes: ["longtask"] });
  } catch {
    // ignore
  }

  w.__pieceDbg = {
    log,
    reset() {
      log.length = 0;
    },
    dump() {
      console.table(log);
    },
    copy() {
      const str = JSON.stringify(log, null, 2);
      if (typeof w.copy === "function") {
        w.copy(str);
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(str);
      }
      console.log("copied", log.length, "entries");
    },
    disablePendulum() {
      localStorage.setItem("dbg_noPendulum", "1");
      console.log("[DEBUG_PIECE_DRAG] Pendulum disabled (dbg_noPendulum=1). Reload page to apply.");
    },
    enablePendulum() {
      localStorage.removeItem("dbg_noPendulum");
      console.log("[DEBUG_PIECE_DRAG] Pendulum enabled. Reload page to apply.");
    },
    stop() {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointerdown", onDownBubble, false);
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerup", onUp, true);
      mo.disconnect();
      po?.disconnect();
      cancelAnimationFrame(raf);
    },
  };

  console.log(
    "[DEBUG_PIECE_DRAG] __pieceDbg attivo: fai i 20 drag, poi __pieceDbg.dump() oppure __pieceDbg.copy()"
  );
}
