import { select } from "d3-selection";
import { zoom, zoomIdentity, zoomTransform } from "d3-zoom";
import { useEffect, useMemo, useRef, useState } from "react";

export const MAX_ZOOM = 10;

function shouldHandle(event) {
  if (event.touches?.length === 1 && zoomTransform(event.currentTarget).k === 1) return false;
  return event.type === "wheel" || (!event.ctrlKey && !event.button);
}

export function useZoom(width, height) {
  const ref = useRef(null);
  const [view, setView] = useState(zoomIdentity);
  const [behavior] = useState(() =>
    zoom()
      .scaleExtent([1, MAX_ZOOM])
      .clickDistance(4)
      .filter(shouldHandle)
      .on("zoom", (event) => setView(event.transform)),
  );

  useEffect(() => {
    const target = select(ref.current).call(behavior);
    return () => target.interrupt().on(".zoom", null);
  }, [behavior]);

  useEffect(() => {
    const frame = [
      [0, 0],
      [width, height],
    ];
    behavior.extent(frame).translateExtent(frame);
    select(ref.current).call(behavior.transform, zoomIdentity);
  }, [behavior, width, height]);

  const commands = useMemo(() => {
    const animate = () => {
      const target = select(ref.current);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      return still ? target : target.transition().duration(400);
    };
    return {
      zoomBy: (factor) => animate().call(behavior.scaleBy, factor),
      reset: () => animate().call(behavior.transform, zoomIdentity),
      panBy: (x, y) => {
        const { k } = zoomTransform(ref.current);
        select(ref.current).interrupt().call(behavior.translateBy, -x / k, -y / k);
      },
      flyTo: (x, y, k = 3) => {
        const frame = behavior.translateExtent();
        const [right, bottom] = frame[1];
        const target = zoomIdentity.translate(right / 2, bottom / 2).scale(k).translate(-x, -y);
        animate().call(behavior.transform, behavior.constrain()(target, frame, frame));
      },
    };
  }, [behavior]);

  return [ref, view, commands];
}
