import { useLayoutEffect, useRef } from "react";

const STEPS_PER_PIXEL = 4;

export function useFitSignText(text, maxSize) {
  const areaRef = useRef(null);
  const textRef = useRef(null);

  useLayoutEffect(() => {
    const area = areaRef.current;
    const heading = textRef.current;
    if (!area || !heading) return;

    const fitText = () => {
      const { clientWidth, clientHeight } = area;
      if (!clientWidth || !clientHeight) return;

      let min = 1;
      let max = Math.floor(maxSize * STEPS_PER_PIXEL);
      while (min <= max) {
        const step = Math.floor((min + max) / 2);
        heading.style.fontSize = `${step / STEPS_PER_PIXEL}px`;
        const bounds = heading.getBoundingClientRect();
        if (Math.max(bounds.width, heading.scrollWidth) <= clientWidth + 0.5 &&
            Math.max(bounds.height, heading.scrollHeight) <= clientHeight + 0.5) {
          min = step + 1;
        } else {
          max = step - 1;
        }
      }
      heading.style.fontSize = `${Math.max(1, max) / STEPS_PER_PIXEL}px`;
    };

    fitText();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(fitText) : null;
    observer?.observe(area);
    window.addEventListener("beforeprint", fitText);
    return () => {
      observer?.disconnect();
      window.removeEventListener("beforeprint", fitText);
    };
  }, [text, maxSize]);

  return [areaRef, textRef];
}
