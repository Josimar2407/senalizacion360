import React from "react";
import PrintDescription from "./PrintDescription";
import { useFitSignText } from "../hooks/useFitSignText";
import { priceInCents } from "../utils/apartame";
import "./QuarterLetterSign.css";

const pesoFormat = new Intl.NumberFormat("es-MX");

function QuarterPrice({ price, regular = false }) {
  const cents = priceInCents(price);
  const pesos = cents === null ? "" : pesoFormat.format(Math.floor(cents / 100));
  const centavos = cents === null ? "" : String(cents % 100).padStart(2, "0");
  const label = regular ? "DE:" : "A:";
  const amount = `${label} $${pesos}.${centavos}`;
  const [areaRef, textRef] = useFitSignText(amount, regular ? 36 : 60);
  if (cents === null) return null;

  return (
    <div className={`quarter-letter-sign__section quarter-letter-sign__${regular ? "regular" : "promo"}`} ref={areaRef}>
      <div className="quarter-letter-sign__price" ref={textRef} aria-label={amount}>
        <span className="quarter-letter-sign__label">{label}</span>
        <span className="quarter-letter-sign__value">
          <sup>$</sup><span>{pesos}</span><sup>{centavos}</sup>
        </span>
      </div>
    </div>
  );
}

export default function QuarterLetterSign({ tile }) {
  const isApartame = tile.template === "apartame";
  const title = tile.description;
  const validity = tile.subtitle && (isApartame ? tile.subtitle : `VIGENCIA: ${tile.subtitle}`);
  const deposit = isApartame ? `$${pesoFormat.format(tile.anticipo)}` : "";
  const [titleArea, titleText] = useFitSignText(title, 36);
  const [validityArea, validityText] = useFitSignText(validity, 16);
  const [depositArea, depositText] = useFitSignText(deposit, 36);

  return (
    <div className={`quarter-letter-sign quarter-letter-sign--${isApartame ? "apartame" : "standard"}`}>
      <div className="quarter-letter-sign__section quarter-letter-sign__title-area" ref={titleArea}>
        <div className="quarter-letter-sign__title" ref={titleText}><PrintDescription text={title} /></div>
      </div>
      <QuarterPrice price={tile.precioRegular} regular />
      <QuarterPrice price={tile.precioPromocion} />
      {isApartame && (
        <div className="quarter-letter-sign__section quarter-letter-sign__apartame-bar">
          <div className="quarter-letter-sign__advance">
            <span>APÁRTAME<br />CON:</span>
            <div ref={depositArea}><strong ref={depositText}>{deposit}</strong></div>
          </div>
        </div>
      )}
      {validity && (
        <div className="quarter-letter-sign__section quarter-letter-sign__validity-area" ref={validityArea}>
          <div ref={validityText}>{validity}</div>
        </div>
      )}
    </div>
  );
}
