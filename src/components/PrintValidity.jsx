import React from "react";
import { useFitSignText } from "../hooks/useFitSignText";
import "./PrintValidity.css";

export default function PrintValidity({ children, className, maxSize, minimumSize = 10 }) {
  const [areaRef, textRef] = useFitSignText(children, maxSize, minimumSize);
  return (
    <div className={`${className} print-validity`} ref={areaRef}>
      <div className="print-validity__text" ref={textRef}>{children}</div>
    </div>
  );
}
