import React from "react";
import { useFitSignText } from "../hooks/useFitSignText";
import RaisedCentPrice from "./RaisedCentPrice";
import { PROMOTION_RESTRICTION } from "../utils/constants";
import { cleanGenericDescription } from "../utils/formatUtils";
import "./FullLetterSign.css";

const numberFormat = new Intl.NumberFormat("es-MX");

export default function FullLetterSign({ tile, scale = 1 }) {
  const isGeneric = tile.kind === "generic";
  const isApartame = tile.template === "apartame";
  const variant = isGeneric ? "generic" : isApartame ? "apartame" : "standard";
  const description = tile.description || tile.title;
  const title = isGeneric ? cleanGenericDescription(description) : description;
  const validitySize = tile.subtitle?.length > 44 ? 25.33 : isGeneric ? 32 : 29.33;
  const [titleAreaRef, titleRef] = useFitSignText(title, (isGeneric ? 128 : 104) * scale);
  const [noticeAreaRef, noticeRef] = useFitSignText(PROMOTION_RESTRICTION, 26.67 * scale);
  const [validityAreaRef, validityRef] = useFitSignText(tile.subtitle, validitySize * scale);

  return (
    <div className={`full-letter-sign full-letter-sign--${variant}`} style={{ "--letter-scale": scale }}>
      <div className="full-letter-sign__section full-letter-sign__title-area" ref={titleAreaRef}>
        <div className="full-letter-sign__title" ref={titleRef}>{title}</div>
      </div>
      {!isGeneric && (
        <>
          <RaisedCentPrice label="DE:" amount={tile.precioRegular} className="full-letter-sign__section full-letter-sign__regular" maxSize={112} />
          <RaisedCentPrice label="A:" amount={tile.precioPromocion} className="full-letter-sign__section full-letter-sign__promo" maxSize={144} />
        </>
      )}
      {isApartame && (
        <div className="full-letter-sign__section full-letter-sign__apartame">
          <div className="full-letter-sign__apartame-amount">
            <span>APÁRTAME<br />CON:</span>
            <strong>${numberFormat.format(tile.anticipo)}</strong>
          </div>
        </div>
      )}
      <div className="full-letter-sign__section full-letter-sign__notice" ref={noticeAreaRef}>
        <div ref={noticeRef}>{PROMOTION_RESTRICTION}</div>
      </div>
      {tile.subtitle && (
        <div className="full-letter-sign__section full-letter-sign__validity" ref={validityAreaRef}>
          <div ref={validityRef}>{tile.subtitle}</div>
        </div>
      )}
    </div>
  );
}
