import { type RefObject, useEffect, useRef } from "react";

/**
 * Hook implementing pendulum and hinge physics for chess pieces during mouse or touch dragging.
 *
 * Physics and interaction principles:
 * 1. Clean click-to-move selection: If the user simply clicks a piece without exceeding
 *    the drag threshold (4px), no animation or lift occurs.
 * 2. Drag & Drop with Single Writer principle:
 *    - Chessground exclusively controls `el.style.transform` (translation).
 *    - Tilt (rotation around hinge at 50% X, 15% Y) and scale 1.12 are applied via
 *      additive Web Animations API (`composite: 'add'`).
 *    - This completely eliminates transform write conflicts and avoids stale pickup translations.
 * 3. Inverted pendulum inertia:
 *    - Move right (vx > 0) -> clockwise tilt (base lags left).
 *    - Move left (vx < 0) -> counter-clockwise tilt (base lags right).
 * 4. Teardown: Immediate cleanup on drop, mouseup, blur, escape, or drag cancel.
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
  const activeAnimRef = useRef<Animation | null>(null);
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
    // Diagnostic kill-switch for A/B testing
    const isKillSwitched =
      typeof window !== "undefined" &&
      window.localStorage?.getItem("dbg_noPendulum") === "1";
    if (!enabled || !board || isKillSwitched) return;

    // Damped harmonic oscillator constants
    const MAX_TILT = 22; // Maximum tilt angle in degrees
    const TILT_SENSITIVITY = 0.016; // Degrees per (px/sec) of pointer speed
    const STIFFNESS = 185; // Spring return stiffness
    const DAMPING = 12; // Inertia damping

    const cleanupActivePiece = () => {
      if (activeAnimRef.current) {
        try {
          activeAnimRef.current.cancel();
        } catch {
          // ignore
        }
        activeAnimRef.current = null;
      }
      const activeEl = activePieceRef.current;
      if (activeEl) {
        activeEl.classList.remove("cg-drag-active");
        activePieceRef.current = null;
      }
      isDraggingRef.current = false;
    };

    const stepPhysics = () => {
      const now = performance.now();
      const dt = Math.max(
        0.001,
        Math.min((now - lastPhysicsTimeRef.current) / 1000, 0.033)
      );
      lastPhysicsTimeRef.current = now;

      const activeEl = activePieceRef.current;

      // Clean up if drag has ended or piece is no longer marked dragging by Chessground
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

      // Decay mouse velocity if pointer is stationary
      if (now - lastMoveTimeRef.current > 35) {
        mouseVxRef.current *= Math.pow(0.05, dt * 15);
      }

      // Inverted pendulum physics:
      // vx > 0 (right) -> targetAngle > 0 (clockwise): bottom lags to left
      // vx < 0 (left)  -> targetAngle < 0 (counter-clockwise): bottom lags to right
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

      // Update additive WAAPI animation keyframes
      if (activeAnimRef.current?.effect) {
        const effect = activeAnimRef.current.effect as KeyframeEffect;
        const transformStr = `rotate(${angleRef.current.toFixed(2)}deg) scale(1.12)`;
        effect.setKeyframes([
          { transform: transformStr },
          { transform: transformStr },
        ]);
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

      // Require exceeding 4px threshold to distinguish click from drag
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

      // Low-pass filter for smooth velocity readings
      mouseVxRef.current = mouseVxRef.current * 0.35 + instantVx * 0.65;
      mouseVyRef.current = mouseVyRef.current * 0.35 + instantVy * 0.65;

      lastMouseXRef.current = clientX;
      lastMouseYRef.current = clientY;
      lastMoveTimeRef.current = now;

      // Locate dragging piece managed by Chessground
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

          // Apply additive rotation & scale using Web Animations API
          if (typeof draggingPiece.animate === "function") {
            const initialTransform = `rotate(${angleRef.current.toFixed(2)}deg) scale(1.12)`;
            activeAnimRef.current = draggingPiece.animate(
              [
                { transform: initialTransform },
                { transform: initialTransform },
              ],
              {
                duration: 1000,
                iterations: Infinity,
                fill: "both",
                composite: "add",
              }
            );
          }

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

      cleanupActivePiece();
      angleRef.current = 0;
      angularVelocityRef.current = 0;
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };

    // Mouse event handlers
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

    // Touch event handlers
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

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handlePointerUp();
      }
    };

    // Register events synchronized with Chessground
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

    window.addEventListener("blur", onMouseUp, { passive: true });
    document.addEventListener("keydown", onKeyDown, { passive: true });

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

      window.removeEventListener("blur", onMouseUp);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [boardRef, enabled]);
}
