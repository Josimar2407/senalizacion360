import React from "react";
import PrintDescription from "./PrintDescription";
import { useFitSignText } from "../hooks/useFitSignText";
import { PROMOTION_RESTRICTION } from "../utils/constants";
import "./GenericSign.css";

const MAX_TITLE_SIZE = 107;

export default function GenericSign({ title, validity, prices }) {
  const [titleAreaRef, titleRef] = useFitSignText(title, MAX_TITLE_SIZE);
  const [noticeAreaRef, noticeRef] = useFitSignText(PROMOTION_RESTRICTION, 32);
  const [validityAreaRef, validityRef] = useFitSignText(validity, validity?.length > 44 ? 27 : 37);

  return (
    <div className={`generic-sign${prices ? " generic-sign--comparative" : ""}`}>
      <div className="generic-sign__title-area" ref={titleAreaRef}>
        <div className="generic-sign__title" ref={titleRef}><PrintDescription text={title} /></div>
      </div>
      {prices && <div className="generic-sign__prices">{prices}</div>}
      <div className="generic-sign__notice" ref={noticeAreaRef}>
        <div ref={noticeRef}>{PROMOTION_RESTRICTION}</div>
      </div>
      <div className="generic-sign__validity" ref={validityAreaRef}>
        <div ref={validityRef}>{validity}</div>
      </div>
      <div className="generic-sign__cut">Recorta aquí</div>
    </div>
  );
}
