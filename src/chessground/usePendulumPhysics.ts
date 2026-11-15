import { type RefObject, useEffect, useRef } from "react";

/**
 * Hook che implementa la fisica del pendolo e cardine per i pezzi degli scacchi
 * durante il trascinamento con il mouse/touch.
 *
 * Dinamica fisica del cardine (hinge):
 * 1. Il pezzo viene afferrato rigidamente lungo l'asse centrale (X = 50%) e vicino
 *    alla sommità/testa (Y = 15%), che funge da fulcro fisico naturale di rotazione.
 * 2. Chessground imposta `el.style.transform = translate(Xpx, Ypx)`.
 *    Per evitare anomalie di composizione CSS in cui la proprietà `rotate` ruoterebbe
 *    il vettore di traslazione verso l'angolo in alto a sinistra della scacchiera,
 *    questo hook compone in un'unica matrice `transform: translate(...) rotate(...) scale(1.12)`
 *    con `transform-origin: 50% 15%`.
 * 3. Simula un oscillatore armonico smorzato (molla + attrito viscoso) guidato
 *    dalla velocità orizzontale e dall'accelerazione della mano.
 * 4. Al rilascio del pezzo, l'intercettore viene rimosso istantaneamente e il pezzo
 *    torna alla traslazione vanilla di Chessground.
 */
export function usePendulumPhysics(
  boardRef: RefObject<HTMLDivElement | null>,
  enabled: boolean
) {
  const isDraggingRef = useRef(false);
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
      // In CSS transforms, le funzioni vengono valutate da sinistra a destra:
      // 1. translate(x, y) posiziona l'elemento senza distorsioni vettoriali
      // 2. rotate(...) e scale(...) ruotano e scalano attorno al cardine (50% 15%)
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

      // Se il pezzo ha perso la classe dragging, la presa è terminata
      if (activeEl && !activeEl.classList.contains("dragging")) {
        isDraggingRef.current = false;
        cleanupActivePiece();
        angleRef.current = 0;
        angularVelocityRef.current = 0;
        rafIdRef.current = null;
        return;
      }

      // Se il mouse è fermo da più di 35ms, la velocità decade dolcemente
      if (now - lastMoveTimeRef.current > 35) {
        mouseVxRef.current *= Math.pow(0.05, dt * 15);
      }

      // Angolo target: quando trascinato a destra (vx > 0), il fondo arretra per inerzia (angolo negativo)
      const targetAngle = isDraggingRef.current
        ? -Math.max(
            -MAX_TILT,
            Math.min(MAX_TILT, mouseVxRef.current * TILT_SENSITIVITY)
          )
        : 0;

      // Leggera modulazione della risposta fisica con la velocità verticale
      const currentStiffness =
        STIFFNESS * Math.max(0.75, Math.min(1.4, 1 - mouseVyRef.current * 0.0004));

      const springForce = currentStiffness * (targetAngle - angleRef.current);
      const dampingForce = -DAMPING * angularVelocityRef.current;
      const accel = springForce + dampingForce;

      angularVelocityRef.current += accel * dt;
      angleRef.current += angularVelocityRef.current * dt;
      angleRef.current = Math.max(-28, Math.min(28, angleRef.current));

      // Applica la rotazione aggiornata insieme alla traslazione corrente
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

    const onPointerDown = (e: MouseEvent | PointerEvent) => {
      if (e.button !== 0) return; // solo click sinistro
      lastMouseXRef.current = e.clientX;
      lastMouseYRef.current = e.clientY;
      lastMoveTimeRef.current = performance.now();
      mouseVxRef.current = 0;
      mouseVyRef.current = 0;
    };

    const onPointerMove = (e: MouseEvent | PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(
        0.001,
        Math.min((now - lastMoveTimeRef.current) / 1000, 0.05)
      );
      const dx = e.clientX - lastMouseXRef.current;
      const dy = e.clientY - lastMouseYRef.current;

      const instantVx = dx / dt;
      const instantVy = dy / dt;

      // Filtro passa-basso per smussare le letture del sensore mouse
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
      isDraggingRef.current = false;
      mouseVxRef.current = 0;
      mouseVyRef.current = 0;

      // Se il pezzo rilasciato non ha più dragging, ripulisci subito
      const activeEl = activePieceRef.current;
      if (activeEl && !activeEl.classList.contains("dragging")) {
        cleanupActivePiece();
        angleRef.current = 0;
        angularVelocityRef.current = 0;
        if (rafIdRef.current) {
          cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      }
    };

    // Ascolto in fase di cattura (capture) per la massima reattività
    board.addEventListener("pointerdown", onPointerDown, {
      capture: true,
      passive: true,
    });
    board.addEventListener("mousedown", onPointerDown, {
      capture: true,
      passive: true,
    });

    window.addEventListener("pointermove", onPointerMove, {
      capture: true,
      passive: true,
    });
    window.addEventListener("mousemove", onPointerMove, {
      capture: true,
      passive: true,
    });

    window.addEventListener("pointerup", onPointerUp, {
      capture: true,
      passive: true,
    });
    window.addEventListener("mouseup", onPointerUp, {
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
      board.removeEventListener("mousedown", onPointerDown, true);

      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("mousemove", onPointerMove, true);

      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("mouseup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerUp, true);
    };
  }, [boardRef, enabled]);
}
