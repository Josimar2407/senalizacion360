import React from "react";
import { useFitSignText } from "../hooks/useFitSignText";
import { priceInCents } from "../utils/apartame";
import { cleanGenericDescription } from "../utils/formatUtils";
import "./FullLetterSign.css";

const numberFormat = new Intl.NumberFormat("es-MX");

function LetterPrice({ label, amount, className, maxSize }) {
  const cents = priceInCents(amount);
  const pesos = cents === null ? "" : numberFormat.format(Math.floor(cents / 100));
  const decimals = cents === null ? "" : String(cents % 100).padStart(2, "0");
  const fullPrice = `${label} $${pesos}.${decimals}`;
  const [areaRef, textRef] = useFitSignText(fullPrice, maxSize);
  if (cents === null) return null;

  return (
    <div className={`full-letter-sign__section ${className}`} ref={areaRef}>
      <div className="full-letter-sign__price" ref={textRef} aria-label={fullPrice}>
        <span className="full-letter-sign__price-label">{label}</span>
        <sup>$</sup>
        <span>{pesos}</span>
        <sup>{decimals}</sup>
      </div>
    </div>
  );
}

export default function FullLetterSign({ tile }) {
  const isGeneric = tile.kind === "generic";
  const isApartame = tile.template === "apartame";
  const variant = isGeneric ? "generic" : isApartame ? "apartame" : "standard";
  const description = tile.description || tile.title;
  const title = isGeneric ? cleanGenericDescription(description) : description;
  const [titleAreaRef, titleRef] = useFitSignText(title, isGeneric ? 128 : 104);

  return (
    <div className={`full-letter-sign full-letter-sign--${variant}`}>
      <div className="full-letter-sign__section full-letter-sign__title-area" ref={titleAreaRef}>
        <div className="full-letter-sign__title" ref={titleRef}>{title}</div>
      </div>
      {!isGeneric && (
        <>
          <LetterPrice label="DE:" amount={tile.precioRegular} className="full-letter-sign__regular" maxSize={112} />
          <LetterPrice label="A:" amount={tile.precioPromocion} className="full-letter-sign__promo" maxSize={144} />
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
      <div className="full-letter-sign__section full-letter-sign__notice">NO APLICA CON OTRAS PROMOCIONES</div>
      {tile.subtitle && (
        <div className={`full-letter-sign__section full-letter-sign__validity${tile.subtitle.length > 44 ? " full-letter-sign__validity--long" : ""}`}>
          {tile.subtitle}
        </div>
      )}
    </div>
  );
}
