import { useLayoutEffect, useRef } from "react";

const STEPS_PER_PIXEL = 4;

export function useFitSignText(text, maxSize, minimumSize) {
  const areaRef = useRef(null);
  const textRef = useRef(null);

  useLayoutEffect(() => {
    const area = areaRef.current;
    const heading = textRef.current;
    if (!area || !heading) return;

    let disposed = false;
    const minimumStep = minimumSize == null ? 1 : Math.ceil(minimumSize * STEPS_PER_PIXEL);
    const fitText = () => {
      const { clientWidth, clientHeight } = area;
      if (!clientWidth || !clientHeight) return;

      const exactArea = minimumSize == null ? null : area.getBoundingClientRect();
      const width = exactArea?.width ?? clientWidth + 0.5;
      const height = exactArea?.height ?? clientHeight + 0.5;
      let min = minimumStep;
      let max = Math.floor(maxSize * STEPS_PER_PIXEL);
      while (min <= max) {
        const step = Math.floor((min + max) / 2);
        heading.style.fontSize = `${step / STEPS_PER_PIXEL}px`;
        const bounds = heading.getBoundingClientRect();
        const measuredWidth = exactArea ? bounds.width : Math.max(bounds.width, heading.scrollWidth);
        const measuredHeight = exactArea ? bounds.height : Math.max(bounds.height, heading.scrollHeight);
        if (measuredWidth <= width && measuredHeight <= height) {
          min = step + 1;
        } else {
          max = step - 1;
        }
      }
      heading.style.fontSize = `${Math.max(minimumStep, max) / STEPS_PER_PIXEL}px`;
      if (minimumSize != null) area.toggleAttribute("data-fit-overflow", max < minimumStep);
    };

    fitText();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(fitText) : null;
    observer?.observe(area);
    window.addEventListener("beforeprint", fitText);
    const fonts = minimumSize == null ? null : document.fonts;
    fonts?.ready.then(() => { if (!disposed) fitText(); });
    fonts?.addEventListener("loadingdone", fitText);
    return () => {
      disposed = true;
      observer?.disconnect();
      fonts?.removeEventListener("loadingdone", fitText);
      window.removeEventListener("beforeprint", fitText);
    };
  }, [text, maxSize, minimumSize]);

  return [areaRef, textRef];
}
