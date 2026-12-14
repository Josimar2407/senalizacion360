import React from "react";
import PrintDescription from "./PrintDescription";
import PrintValidity from "./PrintValidity";
import { QuarterPrice } from "./QuarterLetterSign";
import { useFitSignText } from "../hooks/useFitSignText";
import "./RedQuarterComparativeSign.css";

export default function RedQuarterComparativeSign({ tile }) {
  const [titleArea, titleText] = useFitSignText(tile.description, 24);

  return (
    <div className="quarter-letter-sign red-quarter-comparative">
      <div className="quarter-letter-sign__section quarter-letter-sign__title-area" ref={titleArea}>
        <div className="quarter-letter-sign__title" ref={titleText}>
          <PrintDescription text={tile.description} />
        </div>
      </div>
      <QuarterPrice price={tile.precioRegular} regular maxSize={22 * 4 / 3} />
      <QuarterPrice price={tile.precioPromocion} maxSize={44 * 4 / 3} />
      {tile.subtitle && (
        <PrintValidity className="quarter-letter-sign__section quarter-letter-sign__validity-area" maxSize={8 * 4 / 3}>
          {tile.subtitle}
        </PrintValidity>
      )}
    </div>
  );
}
