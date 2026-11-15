import { type RefObject, useEffect, useRef } from "react";

/**
 * Hook che implementa la fisica del pendolo e cardine per i pezzi degli scacchi
 * durante il trascinamento con il mouse/touch.
 *
 * Quando un pezzo viene afferrato:
 * 1. Rileva il punto relativo in cui il cursore ha cliccato sul pezzo (il "cardine" o pivot).
 * 2. Simula un oscillatore armonico smorzato (pendolo elastico) guidato dalla velocità del mouse.
 * 3. Quando il mouse si muove verso destra, il fondo del pezzo oscilla all'indietro (a sinistra per inerzia).
 * 4. Quando il mouse rallenta o si ferma, il pezzo oscilla avanti e indietro prima di stabilizzarsi dolcemente a 0°.
 */
export function usePendulumPhysics(
  boardRef: RefObject<HTMLDivElement | null>,
  enabled: boolean
) {
  // Riferimenti per lo stato continuo della simulazione fisica
  const isDraggingRef = useRef(false);
  const activePieceRef = useRef<HTMLElement | null>(null);
  const lastMouseXRef = useRef(0);
  const lastMouseYRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const mouseVxRef = useRef(0);
  const mouseVyRef = useRef(0);
  const angleRef = useRef(0);
  const angularVelocityRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const lastPhysicsTimeRef = useRef(0);
  const pivotXRef = useRef(50);
  const pivotYRef = useRef(20);

  useEffect(() => {
    const board = boardRef.current;
    if (!enabled || !board) return;

    // Parametri fisici tarati per una risposta tattile ed ergonomica
    const MAX_TILT = 22; // Inclinazione massima in gradi
    const TILT_SENSITIVITY = 0.016; // Gradi per (px/sec) di velocità del mouse
    const STIFFNESS = 185; // Costante elastica di richiamo del pendolo
    const DAMPING = 12; // Smorzamento dell'attrito dell'aria / inerzia

    const stepPhysics = () => {
      const now = performance.now();
      const dt = Math.max(0.001, Math.min((now - lastPhysicsTimeRef.current) / 1000, 0.033));
      lastPhysicsTimeRef.current = now;

      const activeEl = activePieceRef.current;

      // Se l'elemento ha perso la classe dragging, la presa è terminata
      if (activeEl && !activeEl.classList.contains("dragging")) {
        isDraggingRef.current = false;
      }

      // Se il mouse è fermo da più di 35ms, la velocità del mouse decade rapidamente
      if (now - lastMoveTimeRef.current > 35) {
        mouseVxRef.current *= Math.pow(0.05, dt * 15);
      }

      // Angolo target del pendolo: se trascinato verso destra (vx > 0), il fondo arretra (angolo negativo)
      const targetAngle = isDraggingRef.current
        ? -Math.max(-MAX_TILT, Math.min(MAX_TILT, mouseVxRef.current * TILT_SENSITIVITY))
        : 0;

      // Leggera modulazione della rigidità con l'accelerazione verticale
      const currentStiffness =
        STIFFNESS * Math.max(0.75, Math.min(1.4, 1 - mouseVyRef.current * 0.0004));

      const springForce = currentStiffness * (targetAngle - angleRef.current);
      const dampingForce = -DAMPING * angularVelocityRef.current;
      const accel = springForce + dampingForce;

      angularVelocityRef.current += accel * dt;
      angleRef.current += angularVelocityRef.current * dt;

      // Limita l'angolo a valori fisicamente naturali
      angleRef.current = Math.max(-30, Math.min(30, angleRef.current));

      // Applica la rotazione alla proprietà CSS
      if (activeEl) {
        activeEl.style.setProperty("--drag-angle", `${angleRef.current.toFixed(2)}deg`);
      }

      // Se non si sta più trascinando e l'oscillazione si è estinta, pulisci e termina il loop
      if (
        !isDraggingRef.current &&
        Math.abs(angleRef.current) < 0.08 &&
        Math.abs(angularVelocityRef.current) < 0.08
      ) {
        if (activeEl) {
          activeEl.style.removeProperty("--drag-angle");
          activeEl.style.removeProperty("--drag-pivot-x");
          activeEl.style.removeProperty("--drag-pivot-y");
          activePieceRef.current = null;
        }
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

      // Individua la casella/pezzo cliccata per determinare il cardine di presa
      const pieceEl = (e.target as HTMLElement | null)?.closest?.("piece") as HTMLElement | null;
      if (pieceEl) {
        const rect = pieceEl.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const rawX = ((e.clientX - rect.left) / rect.width) * 100;
          const rawY = ((e.clientY - rect.top) / rect.height) * 100;
          // Cardine: orizzontale tra 25% e 75%, verticale tra 12% e 35% (in testa al pezzo)
          pivotXRef.current = Math.max(25, Math.min(75, rawX));
          pivotYRef.current = Math.max(12, Math.min(35, rawY));
        }
      } else {
        pivotXRef.current = 50;
        pivotYRef.current = 20;
      }
    };

    const onPointerMove = (e: MouseEvent | PointerEvent) => {
      const now = performance.now();
      const dt = Math.max(0.001, Math.min((now - lastMoveTimeRef.current) / 1000, 0.05));
      const dx = e.clientX - lastMouseXRef.current;
      const dy = e.clientY - lastMouseYRef.current;

      const instantVx = dx / dt;
      const instantVy = dy / dt;

      // Filtro passa-basso per smussare il campionamento del puntatore
      mouseVxRef.current = mouseVxRef.current * 0.35 + instantVx * 0.65;
      mouseVyRef.current = mouseVyRef.current * 0.35 + instantVy * 0.65;

      lastMouseXRef.current = e.clientX;
      lastMouseYRef.current = e.clientY;
      lastMoveTimeRef.current = now;

      // Rileva il pezzo che Chessground ha impostato in modalità dragging
      const draggingPiece = board.querySelector("piece.dragging") as HTMLElement | null;

      if (draggingPiece) {
        if (!isDraggingRef.current || activePieceRef.current !== draggingPiece) {
          isDraggingRef.current = true;
          activePieceRef.current = draggingPiece;
          activePieceRef.current.style.setProperty("--drag-pivot-x", `${pivotXRef.current.toFixed(1)}%`);
          activePieceRef.current.style.setProperty("--drag-pivot-y", `${pivotYRef.current.toFixed(1)}%`);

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
    };

    // Ascolto in fase di cattura (capture) per garantire la massima tempestività
    board.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    board.addEventListener("mousedown", onPointerDown, { capture: true, passive: true });

    window.addEventListener("pointermove", onPointerMove, { capture: true, passive: true });
    window.addEventListener("mousemove", onPointerMove, { capture: true, passive: true });

    window.addEventListener("pointerup", onPointerUp, { capture: true, passive: true });
    window.addEventListener("mouseup", onPointerUp, { capture: true, passive: true });
    window.addEventListener("pointercancel", onPointerUp, { capture: true, passive: true });

    return () => {
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      if (activePieceRef.current) {
        activePieceRef.current.style.removeProperty("--drag-angle");
        activePieceRef.current.style.removeProperty("--drag-pivot-x");
        activePieceRef.current.style.removeProperty("--drag-pivot-y");
        activePieceRef.current = null;
      }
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
