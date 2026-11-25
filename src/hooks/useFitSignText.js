import { useLayoutEffect, useRef } from "react";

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
      let max = maxSize;
      while (min <= max) {
        const size = Math.floor((min + max) / 2);
        heading.style.fontSize = `${size}px`;
        if (heading.scrollWidth <= clientWidth && heading.getBoundingClientRect().height <= clientHeight) {
          min = size + 1;
        } else {
          max = size - 1;
        }
      }
      heading.style.fontSize = `${Math.max(1, max)}px`;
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
