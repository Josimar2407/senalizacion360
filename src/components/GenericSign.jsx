import React from "react";
import { useFitSignText } from "../hooks/useFitSignText";
import { cleanGenericDescription } from "../utils/formatUtils";
import "./GenericSign.css";

const MAX_TITLE_SIZE = 107;

export default function GenericSign({ title, validity }) {
  const description = cleanGenericDescription(title);
  const [titleAreaRef, titleRef] = useFitSignText(description, MAX_TITLE_SIZE);

  return (
    <div className="generic-sign">
      <div className="generic-sign__title-area" ref={titleAreaRef}>
        <div className="generic-sign__title" ref={titleRef}>{description}</div>
      </div>
      <div className="generic-sign__notice">NO APLICA CON OTRAS PROMOCIONES</div>
      <div className={`generic-sign__validity${validity?.length > 44 ? " generic-sign__validity--long" : ""}`}>
        {validity}
      </div>
      <div className="generic-sign__cut">Recorta aquí</div>
    </div>
  );
}
