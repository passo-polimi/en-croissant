import { type RefObject, useEffect, useRef } from "react";

/**
 * Hook che implementa la fisica del pendolo e cardine per i pezzi degli scacchi
 * durante il trascinamento (drag) con il mouse o touch.
 *
 * Dinamica fisica del cardine (hinge) e selezione:
 * 1. Selezione pulita (click-to-move): se l'utente clicca semplicemente su un pezzo
 *    per selezionarlo senza superare la soglia di trascinamento (4px), il pezzo non
 *    subisce alcun sollevamento né micro-spostamento, rimanendo perfettamente piatto
 *    e centrato sulla casella di partenza.
 * 2. Trascinamento reale (drag): non appena il puntatore supera i 4px con il tasto
 *    premuto, il pezzo si solleva con classe `.cg-drag-active` e scala 1.12.
 * 3. Movimento fedele e fulcro naturale:
 *    - Il pezzo segue fedelmente e istantaneamente la mano/mouse.
 *    - Fulcro cardine rigidamente posizionato a (50% X, 15% Y) vicino alla testa del pezzo.
 *    - Inerzia fisica del pendolo:
 *      * Movimento a destra (vx > 0) -> inclinazione oraria: la base arretra verso SINISTRA.
 *      * Movimento a sinistra (vx < 0) -> inclinazione antioraria: la base arretra verso DESTRA.
 * 4. Al rilascio (drop) o de-selezione: pulizia immediata e ripristino vanilla per Chessground.
 */
export function usePendulumPhysics(
  boardRef: RefObject<HTMLDivElement | null>,
  enabled: boolean
) {
  const isMouseDownRef = useRef(false);
  const isDraggingRef = useRef(false);
  const hasDragMovedRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const activePieceRef = useRef<HTMLElement | null>(null);
  const rawTranslateRef = useRef("");
  const lastMouseXRef = useRef(0);
  const lastMouseYRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const mouseVxRef = useRef(0);
  const mouseVyRef = useRef(0);
  const angleRef = useRef(0);
  const angularVelocityRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const lastPhysicsTimeRef = useRef(0);

  useEffect(() => {
    const board = boardRef.current;
    // Diagnostic kill-switch for Fase 2 A/B testing
    const isKillSwitched =
      typeof window !== "undefined" &&
      window.localStorage?.getItem("dbg_noPendulum") === "1";
    if (!enabled || !board || isKillSwitched) return;

    // Parametri dell'oscillatore armonico smorzato (molla + attrito)
    const MAX_TILT = 22; // Inclinazione massima in gradi
    const TILT_SENSITIVITY = 0.016; // Gradi per (px/sec) di velocità puntatore
    const STIFFNESS = 185; // Costante elastica di richiamo
    const DAMPING = 12; // Smorzamento dell'inerzia

    const applyPieceTransform = (
      el: HTMLElement,
      translateStr: string,
      angle: number
    ) => {
      if (!translateStr) return;
      el.style.setProperty(
        "transform",
        `${translateStr} rotate(${angle.toFixed(2)}deg) scale(1.12)`
      );
    };

    const cleanupActivePiece = () => {
      const activeEl = activePieceRef.current;
      if (activeEl) {
        try {
          delete (activeEl.style as unknown as Record<string, unknown>).transform;
        } catch {
          // ignore
        }
        activeEl.classList.remove("cg-drag-active");
        if (rawTranslateRef.current) {
          activeEl.style.setProperty("transform", rawTranslateRef.current);
        }
        activePieceRef.current = null;
        rawTranslateRef.current = "";
      }
    };

    const stepPhysics = () => {
      const now = performance.now();
      const dt = Math.max(
        0.001,
        Math.min((now - lastPhysicsTimeRef.current) / 1000, 0.033)
      );
      lastPhysicsTimeRef.current = now;

      const activeEl = activePieceRef.current;

      // Se il drag è terminato o il pezzo non è più in modalità dragging, ripulisci
      if (
        !isMouseDownRef.current ||
        !isDraggingRef.current ||
        !activeEl ||
        !activeEl.classList.contains("dragging")
      ) {
        cleanupActivePiece();
        angleRef.current = 0;
        angularVelocityRef.current = 0;
        rafIdRef.current = null;
        return;
      }

      // Se il mouse è fermo da oltre 35ms, la velocità decade gradualmente
      if (now - lastMoveTimeRef.current > 35) {
        mouseVxRef.current *= Math.pow(0.05, dt * 15);
      }

      // Inerzia fisica del pendolo:
      // vx > 0 (destra) -> targetAngle > 0 (orario): la base arretra verso sinistra
      // vx < 0 (sinistra) -> targetAngle < 0 (antiorario): la base arretra verso destra
      const targetAngle = isMouseDownRef.current
        ? Math.max(
            -MAX_TILT,
            Math.min(MAX_TILT, mouseVxRef.current * TILT_SENSITIVITY)
          )
        : 0;

      const currentStiffness =
        STIFFNESS * Math.max(0.75, Math.min(1.4, 1 - mouseVyRef.current * 0.0004));

      const springForce = currentStiffness * (targetAngle - angleRef.current);
      const dampingForce = -DAMPING * angularVelocityRef.current;
      const accel = springForce + dampingForce;

      angularVelocityRef.current += accel * dt;
      angleRef.current += angularVelocityRef.current * dt;
      angleRef.current = Math.max(-28, Math.min(28, angleRef.current));

      // Applica la rotazione e scala composte con la traslazione corrente
      if (activeEl && rawTranslateRef.current) {
        applyPieceTransform(activeEl, rawTranslateRef.current, angleRef.current);
      }

      rafIdRef.current = requestAnimationFrame(stepPhysics);
    };

    const handlePointerDown = (clientX: number, clientY: number) => {
      isMouseDownRef.current = true;
      startXRef.current = clientX;
      startYRef.current = clientY;
      lastMouseXRef.current = clientX;
      lastMouseYRef.current = clientY;
      lastMoveTimeRef.current = performance.now();
      hasDragMovedRef.current = false;
      mouseVxRef.current = 0;
      mouseVyRef.current = 0;
    };

    const handlePointerMove = (clientX: number, clientY: number) => {
      if (!isMouseDownRef.current) return;

      // Se non ha ancora superato la soglia di drag (4px), l'utente sta solo cliccando
      if (!hasDragMovedRef.current) {
        const distSq =
          (clientX - startXRef.current) ** 2 +
          (clientY - startYRef.current) ** 2;
        if (distSq < 16) {
          return;
        }
        hasDragMovedRef.current = true;
      }

      const now = performance.now();
      const dt = Math.max(
        0.001,
        Math.min((now - lastMoveTimeRef.current) / 1000, 0.05)
      );
      const dx = clientX - lastMouseXRef.current;
      const dy = clientY - lastMouseYRef.current;

      const instantVx = dx / dt;
      const instantVy = dy / dt;

      // Filtro passa-basso per smussare le letture di velocità
      mouseVxRef.current = mouseVxRef.current * 0.35 + instantVx * 0.65;
      mouseVyRef.current = mouseVyRef.current * 0.35 + instantVy * 0.65;

      lastMouseXRef.current = clientX;
      lastMouseYRef.current = clientY;
      lastMoveTimeRef.current = now;

      // Individua il pezzo che Chessground sta trascinando
      const draggingPiece = board.querySelector(
        "piece.dragging"
      ) as HTMLElement | null;

      if (draggingPiece) {
        if (!isDraggingRef.current || activePieceRef.current !== draggingPiece) {
          if (activePieceRef.current && activePieceRef.current !== draggingPiece) {
            cleanupActivePiece();
          }

          isDraggingRef.current = true;
          activePieceRef.current = draggingPiece;
          draggingPiece.classList.add("cg-drag-active");
          rawTranslateRef.current = draggingPiece.style.transform || "";

          // Intercetta l'assegnazione di traslazione di Chessground
          Object.defineProperty(draggingPiece.style, "transform", {
            get() {
              return rawTranslateRef.current;
            },
            set(val: string) {
              rawTranslateRef.current = val;
              applyPieceTransform(draggingPiece, val, angleRef.current);
            },
            configurable: true,
          });

          applyPieceTransform(
            draggingPiece,
            rawTranslateRef.current,
            angleRef.current
          );

          if (!rafIdRef.current) {
            lastPhysicsTimeRef.current = performance.now();
            rafIdRef.current = requestAnimationFrame(stepPhysics);
          }
        }
      }
    };

    const handlePointerUp = () => {
      isMouseDownRef.current = false;
      hasDragMovedRef.current = false;
      isDraggingRef.current = false;
      mouseVxRef.current = 0;
      mouseVyRef.current = 0;

      // Ripulisci immediatamente lo stile del pezzo al rilascio/drop
      cleanupActivePiece();
      angleRef.current = 0;
      angularVelocityRef.current = 0;
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    // Gestori eventi Mouse
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      handlePointerDown(e.clientX, e.clientY);
    };

    const onMouseMove = (e: MouseEvent) => {
      handlePointerMove(e.clientX, e.clientY);
    };

    const onMouseUp = () => {
      handlePointerUp();
    };

    // Gestori eventi Touch
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        handlePointerDown(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    const onTouchEnd = () => {
      handlePointerUp();
    };

    // Ascolto eventi standard Mouse e Touch sincronizzati con Chessground
    board.addEventListener("mousedown", onMouseDown, {
      capture: true,
      passive: true,
    });
    document.addEventListener("mousemove", onMouseMove, {
      capture: true,
      passive: true,
    });
    document.addEventListener("mouseup", onMouseUp, {
      capture: true,
      passive: true,
    });

    board.addEventListener("touchstart", onTouchStart, {
      capture: true,
      passive: true,
    });
    document.addEventListener("touchmove", onTouchMove, {
      capture: true,
      passive: true,
    });
    document.addEventListener("touchend", onTouchEnd, {
      capture: true,
      passive: true,
    });
    document.addEventListener("touchcancel", onTouchEnd, {
      capture: true,
      passive: true,
    });

    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      cleanupActivePiece();
      board.removeEventListener("mousedown", onMouseDown, true);
      document.removeEventListener("mousemove", onMouseMove, true);
      document.removeEventListener("mouseup", onMouseUp, true);

      board.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      document.removeEventListener("touchend", onTouchEnd, true);
      document.removeEventListener("touchcancel", onTouchEnd, true);
    };
  }, [boardRef, enabled]);
}
