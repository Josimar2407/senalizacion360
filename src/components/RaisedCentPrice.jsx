import React from "react";
import { useFitSignText } from "../hooks/useFitSignText";
import { priceInCents } from "../utils/formatUtils";

const numberFormat = new Intl.NumberFormat("es-MX");

export default function RaisedCentPrice({ label, amount, className, maxSize, allowZero = false }) {
  const cents = priceInCents(amount, { allowZero });
  const pesos = cents === null ? "" : numberFormat.format(Math.floor(cents / 100));
  const centavos = cents === null ? "" : String(cents % 100).padStart(2, "0");
  const fullPrice = `${label} $${pesos}.${centavos}`;
  const [areaRef, textRef] = useFitSignText(fullPrice, maxSize);
  if (cents === null) return null;

  return (
    <div className={className} ref={areaRef}>
      <div className="raised-cent-price" ref={textRef} role="group" aria-label={fullPrice}>
        <span className="raised-cent-price__label" aria-hidden="true">{label}</span>
        <sup aria-hidden="true">$</sup>
        <span aria-hidden="true">{pesos}</span>
        <sup aria-hidden="true">{centavos}</sup>
      </div>
    </div>
  );
}
