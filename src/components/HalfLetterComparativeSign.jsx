import React from "react";
import PrintDescription from "./PrintDescription";
import RaisedCentPrice from "./RaisedCentPrice";
import { useFitSignText } from "../hooks/useFitSignText";
import { PROMOTION_RESTRICTION } from "../utils/constants";
import "./HalfLetterComparativeSign.css";

export default function HalfLetterComparativeSign({ tile }) {
  const title = tile.description;
  const { percent, type, heading: commercialHeading } = tile.promotion;
  const prefix = type === 'upTo' ? 'HASTA ' : '';
  const heading = percent == null ? commercialHeading : `${prefix}${percent}%`;
  const [headingArea, headingText] = useFitSignText(heading, percent == null ? 115 : 196);
  const [titleArea, titleText] = useFitSignText(title, 63);
  const [noticeArea, noticeText] = useFitSignText(PROMOTION_RESTRICTION, 20);
  const [validityArea, validityText] = useFitSignText(tile.subtitle, 20);

  return (
    <div className="half-letter-comparative">
      <div className={`half-letter-comparative__header${percent == null ? "" : " half-letter-comparative__header--discount"}`}>
        <div className="half-letter-comparative__band" ref={headingArea}>
          <div className="half-letter-comparative__heading" ref={headingText}>
            {percent == null ? heading : <>{prefix}{percent}<sup>%</sup></>}
          </div>
        </div>
        {percent != null && <div className="half-letter-comparative__discount">DE DESCUENTO</div>}
      </div>
      <div className="half-letter-comparative__band" ref={titleArea}>
        <div className="half-letter-comparative__title" ref={titleText}><PrintDescription text={title} /></div>
      </div>
      <RaisedCentPrice label="DE:" amount={tile.precioRegular} className="half-letter-comparative__band half-letter-comparative__regular" maxSize={72 * 0.74} allowZero preserveFullAmountFit />
      <RaisedCentPrice label="A:" amount={tile.precioPromocion} className="half-letter-comparative__band half-letter-comparative__promo" maxSize={102 * 0.74} allowZero preserveFullAmountFit />
      <div className="half-letter-comparative__band half-letter-comparative__notice" ref={noticeArea}>
        <div ref={noticeText}>{PROMOTION_RESTRICTION}</div>
      </div>
      <div className="half-letter-comparative__band half-letter-comparative__validity" ref={validityArea}>
        <div ref={validityText}>{tile.subtitle}</div>
      </div>
    </div>
  );
}
