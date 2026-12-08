import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";

/** Mounted inside the room's Suspense boundary. All passes use the gameplay camera. */
export function EntranceFrames({ children, assetsReady, snapshot, onRoom, onReveal }: {
  children: ReactNode;
  assetsReady: boolean;
  snapshot?: RefObject<HTMLDivElement | null>;
  onRoom: () => void;
  onReveal: () => void;
}) {
  const group = useRef<Group>(null);
  const firstFrame = useRef<number | null>(null);
  const captured = useRef(false);
  const revealed = useRef(false);
  const invalidate = useThree(state => state.invalidate);
  useEffect(() => { invalidate(); }, [assetsReady, invalidate]);
  useFrame(({gl}) => {
    if (!group.current || revealed.current) return;
    const now = performance.now();
    const first = firstFrame.current === null;
    if (first) firstFrame.current = now;

    // A single copy of the empty room makes the subject dissolve possible without
    // changing skinned materials, shadow opacity, camera offsets, or live lights.
    const layer = snapshot?.current;
    const capture = assetsReady && layer && !captured.current && now - firstFrame.current! > 140;
    group.current.visible = assetsReady && !capture;
    if (first || capture || assetsReady) {
      const show = group.current.visible;
      if (show) revealed.current = true;
      // Fiber draws synchronously after useFrame. Copy only once that draw has
      // finished, including on canvases with preserveDrawingBuffer disabled.
      queueMicrotask(() => {
        if (!group.current) return;
        if (first) onRoom();
        if (capture) {
          captured.current = true;
          const source = gl.domElement;
          const scale = Math.min(1, 1200 / Math.max(source.width, source.height));
          const still = document.createElement("canvas");
          still.width = Math.max(1, Math.round(source.width * scale));
          still.height = Math.max(1, Math.round(source.height * scale));
          still.getContext("2d")?.drawImage(source, 0, 0, still.width, still.height);
          still.style.cssText = "display:block;width:100%;height:100%";
          // Keep the short-lived copy out of the studio's WebGL canvas selectors.
          (layer.shadowRoot ?? layer.attachShadow({mode:"open"})).replaceChildren(still);
          layer.dataset.captured = "true";
          invalidate();
        }
        if (show) onReveal();
      });
    }
  });
  return <group ref={group}>{children}</group>;
}
