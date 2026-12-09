import React from "react";

const brand = /\b(DODDY['’]S)\b/i;

export default function PrintDescription({ text = "" }) {
  return (
    <span className="print-description">
      {text.split(brand).map((part, index) => index % 2 === 0
        ? part
        : <span className="print-description__brand" key={index}>{part}</span>)}
    </span>
  );
}
