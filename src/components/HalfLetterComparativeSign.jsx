import React from "react";
import { useFitSignText } from "../hooks/useFitSignText";
import { PROMOTION_RESTRICTION } from "../utils/constants";
import "./HalfLetterComparativeSign.css";

export default function HalfLetterComparativeSign({ tile, prices }) {
  const title = tile.description || tile.title;
  const heading = tile.percent == null ? "OFERTA" : `${tile.percent}%`;
  const [headingArea, headingText] = useFitSignText(heading, tile.percent == null ? 115 : 196);
  const [titleArea, titleText] = useFitSignText(title, 63);
  const [noticeArea, noticeText] = useFitSignText(PROMOTION_RESTRICTION, 20);
  const [validityArea, validityText] = useFitSignText(tile.subtitle, 20);

  return (
    <div className="half-letter-comparative">
      <div className={`half-letter-comparative__header${tile.percent == null ? "" : " half-letter-comparative__header--discount"}`}>
        <div className="half-letter-comparative__band" ref={headingArea}>
          <div className="half-letter-comparative__heading" ref={headingText}>
            {tile.percent == null ? heading : <>{tile.percent}<sup>%</sup></>}
          </div>
        </div>
        {tile.percent != null && <div className="half-letter-comparative__discount">DE DESCUENTO</div>}
      </div>
      <div className="half-letter-comparative__band" ref={titleArea}>
        <div className="half-letter-comparative__title" ref={titleText}>{title}</div>
      </div>
      {prices}
      <div className="half-letter-comparative__band" ref={noticeArea}>
        <div ref={noticeText}>{PROMOTION_RESTRICTION}</div>
      </div>
      <div className="half-letter-comparative__band" ref={validityArea}>
        <div ref={validityText}>{tile.subtitle}</div>
      </div>
    </div>
  );
}
