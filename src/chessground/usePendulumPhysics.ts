import { type RefObject, useEffect, useRef } from "react";

/**
 * Hook che implementa la fisica del pendolo e cardine per i pezzi degli scacchi
 * durante il trascinamento (drag) con il mouse/touch.
 *
 * Dinamica fisica del cardine (hinge) e selezione:
 * 1. Selezione pulita (click-to-move): se l'utente clicca semplicemente su un pezzo
 *    per selezionarlo senza superare la soglia di trascinamento (4px), il pezzo non
 *    subisce alcun sollevamento né micro-spostamento, rimanendo perfettamente piatto
 *    e centrato sulla casella di partenza.
 * 2. Trascinamento reale (drag): solo quando il puntatore supera i 4px con il tasto
 *    premuto, il pezzo si solleva con classe `.cg-drag-active` e scala 1.12.
 * 3. Inerzia specchiata corretta:
 *    - Movimento a destra (vx > 0) -> targetAngle > 0 -> rotazione oraria: la base del pezzo
 *      arretra verso SINISTRA per inerzia.
 *    - Movimento a sinistra (vx < 0) -> targetAngle < 0 -> rotazione antioraria: la base del pezzo
 *      arretra verso DESTRA per inerzia.
 * 4. Al rilascio (drop) o de-selezione: l'intercettore viene ripulito istantaneamente e il pezzo
 *    si riallinea dritto e stabile.
 */
export function usePendulumPhysics(
  boardRef: RefObject<HTMLDivElement | null>,
  enabled: boolean
) {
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
    if (!enabled || !board) return;

    // Parametri dell'oscillatore armonico smorzato
    const MAX_TILT = 22; // Inclinazione massima in gradi
    const TILT_SENSITIVITY = 0.016; // Gradi per (px/sec) di velocità del puntatore
    const STIFFNESS = 185; // Costante elastica di richiamo
    const DAMPING = 12; // Smorzamento dell'inerzia

    const applyPieceTransform = (
      el: HTMLElement,
      translateStr: string,
      angle: number
    ) => {
      if (!translateStr) return;
      // Valutazione da sinistra a destra: translate posiziona in coordinate assolute;
      // rotate e scale operano attorno al cardine (50% 15%)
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

      // Se il pezzo ha perso la classe dragging o il drag è terminato, ripulisci
      if (!isDraggingRef.current || !activeEl || !activeEl.classList.contains("dragging")) {
        cleanupActivePiece();
        angleRef.current = 0;
        angularVelocityRef.current = 0;
        rafIdRef.current = null;
        return;
      }

      // Se il puntatore è fermo da più di 35ms, la velocità decade dolcemente
      if (now - lastMoveTimeRef.current > 35) {
        mouseVxRef.current *= Math.pow(0.05, dt * 15);
      }

      // Inerzia fisica del pendolo:
      // vx > 0 (verso destra) -> targetAngle > 0 (orario): la base arretra verso sinistra
      // vx < 0 (verso sinistra) -> targetAngle < 0 (antiorario): la base arretra verso destra
      const targetAngle = isDraggingRef.current
        ? Math.max(
            -MAX_TILT,
            Math.min(MAX_TILT, mouseVxRef.current * TILT_SENSITIVITY)
          )
        : 0;

      // Leggera modulazione della rigidità con la velocità verticale
      const currentStiffness =
        STIFFNESS * Math.max(0.75, Math.min(1.4, 1 - mouseVyRef.current * 0.0004));

      const springForce = currentStiffness * (targetAngle - angleRef.current);
      const dampingForce = -DAMPING * angularVelocityRef.current;
      const accel = springForce + dampingForce;

      angularVelocityRef.current += accel * dt;
      angleRef.current += angularVelocityRef.current * dt;
      angleRef.current = Math.max(-28, Math.min(28, angleRef.current));

      // Applica la rotazione aggiornata insieme alla traslazione corrente di Chessground
      if (activeEl && rawTranslateRef.current) {
        applyPieceTransform(activeEl, rawTranslateRef.current, angleRef.current);
      }

      // Se non si sta più trascinando e l'oscillazione si è estinta, pulisci e termina il loop
      if (
        !isDraggingRef.current &&
        Math.abs(angleRef.current) < 0.05 &&
        Math.abs(angularVelocityRef.current) < 0.05
      ) {
        cleanupActivePiece();
        angleRef.current = 0;
        angularVelocityRef.current = 0;
        rafIdRef.current = null;
        return;
      }

      rafIdRef.current = requestAnimationFrame(stepPhysics);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return; // solo click sinistro
      startXRef.current = e.clientX;
      startYRef.current = e.clientY;
      lastMouseXRef.current = e.clientX;
      lastMouseYRef.current = e.clientY;
      lastMoveTimeRef.current = performance.now();
      hasDragMovedRef.current = false;
      mouseVxRef.current = 0;
      mouseVyRef.current = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      // Se nessun pulsante del mouse è premuto, non è in corso alcun trascinamento
      if (e.buttons !== 1) {
        if (isDraggingRef.current) {
          isDraggingRef.current = false;
          cleanupActivePiece();
        }
        return;
      }

      // Se non ha ancora superato la soglia di drag (4px), non sollevare il pezzo
      if (!hasDragMovedRef.current) {
        const distSq =
          (e.clientX - startXRef.current) ** 2 +
          (e.clientY - startYRef.current) ** 2;
        if (distSq < 16) {
          // L'utente sta solo cliccando o selezionando: non attivare il sollevamento
          return;
        }
        hasDragMovedRef.current = true;
      }

      const now = performance.now();
      const dt = Math.max(
        0.001,
        Math.min((now - lastMoveTimeRef.current) / 1000, 0.05)
      );
      const dx = e.clientX - lastMouseXRef.current;
      const dy = e.clientY - lastMouseYRef.current;

      const instantVx = dx / dt;
      const instantVy = dy / dt;

      // Filtro passa-basso per smussare le letture del sensore
      mouseVxRef.current = mouseVxRef.current * 0.35 + instantVx * 0.65;
      mouseVyRef.current = mouseVyRef.current * 0.35 + instantVy * 0.65;

      lastMouseXRef.current = e.clientX;
      lastMouseYRef.current = e.clientY;
      lastMoveTimeRef.current = now;

      // Rileva il pezzo che Chessground ha impostato in modalità dragging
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

          // Intercetta l'assegnazione di Chessground a el.style.transform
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

    const onPointerUp = () => {
      hasDragMovedRef.current = false;
      isDraggingRef.current = false;
      mouseVxRef.current = 0;
      mouseVyRef.current = 0;

      // Ripulisci immediatamente lo stile del pezzo al rilascio
      cleanupActivePiece();
      angleRef.current = 0;
      angularVelocityRef.current = 0;
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    // Ascolto eventi Pointer unificati (mouse, touch, penna) in fase di cattura
    board.addEventListener("pointerdown", onPointerDown, {
      capture: true,
      passive: true,
    });

    window.addEventListener("pointermove", onPointerMove, {
      capture: true,
      passive: true,
    });

    window.addEventListener("pointerup", onPointerUp, {
      capture: true,
      passive: true,
    });
    window.addEventListener("pointercancel", onPointerUp, {
      capture: true,
      passive: true,
    });

    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      cleanupActivePiece();
      board.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerUp, true);
    };
  }, [boardRef, enabled]);
}
