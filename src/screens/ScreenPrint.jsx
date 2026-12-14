import React, { useEffect, useMemo, useRef } from "react";
import GenericSign from "../components/GenericSign";
import FullLetterSign from "../components/FullLetterSign";
import HalfLetterComparativeSign from "../components/HalfLetterComparativeSign";
import QuarterLetterSign from "../components/QuarterLetterSign";
import RedQuarterComparativeSign from "../components/RedQuarterComparativeSign";
import RaisedCentPrice from "../components/RaisedCentPrice";
import PrintDescription from "../components/PrintDescription";
import PrintValidity from "../components/PrintValidity";
import { useFitSignText } from "../hooks/useFitSignText";
import { priceInCents } from "../utils/apartame";
import { APARTAME_FORMAT, RED_QUARTER_TEMPLATE } from "../utils/constants";
import "../components/SignTypography.css";

const COMPARATIVE_QUARTER = "cuarto-comparativo";
const RED_COMPARATIVE_QUARTER = "cuarto-comparativo-rojo";
const COMPARATIVE_HALF = "media-comparativa";

const CAPACITY = {
  pescante: 1,
  tcarta: 1,
  [APARTAME_FORMAT]: 1,
  tresxdos: 6,
  media: 2,
  [COMPARATIVE_HALF]: 2,
  cuarto: 4,
  [COMPARATIVE_QUARTER]: 4,
  [RED_COMPARATIVE_QUARTER]: 4,
};

const SIZE_LABEL = {
  pescante: "Pescante",
  tcarta: "T/Carta",
  [APARTAME_FORMAT]: "Carta con Apartame",
  media: "1/2 Carta genérica",
  [COMPARATIVE_HALF]: "1/2 Carta comparativa",
  cuarto: "1/4 Carta",
  [COMPARATIVE_QUARTER]: "1/4 Carta comparativa",
  [RED_COMPARATIVE_QUARTER]: "1/4 Carta comparativa roja",
  tresxdos: "3x2",
};

function formatPrice(val) {
  if (val === null || val === undefined || val === '') return '';
  const cents = priceInCents(val);
  const num = cents === null ? Number(val) : cents / 100;
  return isNaN(num) ? val : num.toFixed(2);
}

function explodeTiles(items) {
  const out = [];
  for (const it of items || []) {
    const qty = Math.max(0, Number(it.qty || 0));
    const base = {
      size: it.size,
      kind: it.kind,
      template: it.template,
      description: it.description,
      subtitle: String(it.subtitle || "").trim(),
      promotion: it.promotion,
      precioRegular: it.precioRegular ?? null,
      precioPromocion: it.precioPromocion ?? null,
      anticipo: it.anticipo,
    };
    const groupKey = base.promotion.heading;
    for (let i = 0; i < qty; i++) {
      out.push({ ...base, groupKey });
    }
  }
  return out;
}

function paginateByCapacity(tiles, size) {
  const cap = CAPACITY[size] || 1;
  const byGroup = new Map();
  for (const t of tiles) {
    const k = isHalfLetter(size) ? size : t.groupKey || "OFERTA";
    if (!byGroup.has(k)) byGroup.set(k, []);
    byGroup.get(k).push(t);
  }
  const pages = [];
  for (const [, arr] of byGroup) {
    for (let i = 0; i < arr.length; i += cap) {
      pages.push(arr.slice(i, i + cap));
    }
  }
  return pages;
}

const isHalfLetter = (size) => size === "media" || size === COMPARATIVE_HALF;
const isLandscape = (size) => size === "pescante" || isHalfLetter(size);

function getPageFormat(item) {
  if (item.kind === "comparative") {
    if (item.size === "cuarto") {
      return item.template === RED_QUARTER_TEMPLATE ? RED_COMPARATIVE_QUARTER : COMPARATIVE_QUARTER;
    }
    if (item.size === "media") return COMPARATIVE_HALF;
  }
  return item.size;
}

function generarPlanDeImpresion(items) {
  const agrupado = {};
  const apartamePorCabecera = {};
  items.forEach(it => {
    const qty = Number(it.qty || 0);
    if (qty <= 0) return;
    const formato = it.template === "apartame" && it.size === "tcarta" ? APARTAME_FORMAT : getPageFormat(it);
    const heading = it.promotion.heading;
    const cabecera = isHalfLetter(formato) ? "MEDIA CARTA" : heading === 'OFERTA' ? 'OFERTA / SIN DESCUENTO' : heading;
    if (!agrupado[cabecera]) {
      agrupado[cabecera] = {};
    }
    agrupado[cabecera][formato] = (agrupado[cabecera][formato] || 0) + qty;
    if (formato === COMPARATIVE_QUARTER && it.template === "apartame") {
      apartamePorCabecera[cabecera] = (apartamePorCabecera[cabecera] || 0) + qty;
    }
  });

  const planImpresion = [];
  Object.entries(agrupado).forEach(([cabecera, formatos]) => {
    Object.entries(formatos).forEach(([formato, cantidadPedida]) => {
      if (cantidadPedida <= 0) return;
      const capacidadHoja = CAPACITY[formato] || 1;
      const hojasNecesarias = Math.ceil(cantidadPedida / capacidadHoja);
      const espaciosTotales = hojasNecesarias * capacidadHoja;
      const desperdicio = espaciosTotales - cantidadPedida;
      planImpresion.push({
        cabecera, formato, cantidadPedida, capacidadHoja, hojasNecesarias, desperdicio,
        ...(formato === COMPARATIVE_QUARTER && { cantidadApartame: apartamePorCabecera[cabecera] || 0 }),
      });
    });
  });

  const planAgrupado = {};
  planImpresion.forEach(item => {
    if(!planAgrupado[item.cabecera]) planAgrupado[item.cabecera] = [];
    planAgrupado[item.cabecera].push(item);
  });
  return planAgrupado;
}

function SignPrice({ label, amount, regular = false, scale }) {
  const basePrice = formatPrice(amount);
  const price = basePrice === '' ? '' : `$${basePrice}`;
  const [areaRef, priceRef] = useFitSignText(price, (regular ? 72 : 102) * scale);
  return (
    <div className={`sign-band ${regular ? 'regular-row' : 'promo-row'}`} ref={areaRef}>
      {price !== '' && (
        <div className="price-row" ref={priceRef}>
          <span className="price-label">{label}</span>
          <span className={regular ? 'regular' : 'promo'}>{price}</span>
        </div>
      )}
    </div>
  );
}

function ComparativePrices({ tile, scale }) {
  return (
    <>
      <SignPrice label="DE:" amount={tile.precioRegular} regular scale={scale} />
      <SignPrice label="A:" amount={tile.precioPromocion} scale={scale} />
    </>
  );
}

function SignContent({ tile }) {
  const hasPrices = tile.precioRegular != null || tile.precioPromocion != null;
  const scale = 0.45;
  const title = tile.description;
  const heading = tile.promotion.heading;
  const [titleArea, titleText] = useFitSignText(`${heading}\n${title}`, 150 * scale);

  return (
    <div className={`sign-inner ${hasPrices ? 'has-prices' : 'no-prices'}`}>
      <div className="sign-band" ref={titleArea}>
        <div className="sign-title" ref={titleText}>{heading}{title && <><br /><PrintDescription text={title} /></>}</div>
      </div>
      {hasPrices && <ComparativePrices tile={tile} scale={scale} />}
      <PrintValidity className="sign-band sign-vigencia" maxSize={18 * scale} minimumSize={8}>
        {tile.subtitle}
      </PrintValidity>
    </div>
  );
}

function Page({ size, tiles }) {
  const [firstTile] = tiles;
  if (size === "pescante") {
    return (
      <div className="print-page landscape-sim pescante-page">
        {firstTile.kind === "generic" ? (
          <GenericSign title={firstTile.description} validity={firstTile.subtitle} />
        ) : (
          <GenericSign
            title={firstTile.description}
            validity={firstTile.subtitle}
            prices={(
              <>
                <RaisedCentPrice label="DE:" amount={firstTile.precioRegular} className="sign-band regular-row" maxSize={72} allowZero />
                <RaisedCentPrice label="A:" amount={firstTile.precioPromocion} className="sign-band promo-row" maxSize={102} allowZero />
              </>
            )}
          />
        )}
      </div>
    );
  }

  if (size === "tcarta" && (firstTile?.kind === "generic" || firstTile?.kind === "comparative")) {
    return (
      <div className="print-page full-letter-page">
        <FullLetterSign tile={firstTile} />
      </div>
    );
  }

  if (size === "cuarto" || size === COMPARATIVE_QUARTER || size === RED_COMPARATIVE_QUARTER) {
    const isRed = size === RED_COMPARATIVE_QUARTER;
    const ComparativeSign = isRed ? RedQuarterComparativeSign : QuarterLetterSign;
    return (
      <div className={`print-page quarter-letter-page${isRed ? " red-quarter-letter-page" : ""}`}>
        <div className="grid-wrap quarter-letter-grid">
          {tiles.map((tile, i) => size === "cuarto"
            ? <FullLetterSign key={i} tile={tile} scale={0.5} />
            : <ComparativeSign key={i} tile={tile} />)}
        </div>
      </div>
    );
  }

  if (isHalfLetter(size)) {
    return (
      <div className="print-page landscape-sim half-letter-page">
        <div className="grid-wrap half-letter-grid">
          {tiles.map((tile, i) => size === "media"
            ? <FullLetterSign key={i} tile={tile} scale={0.65} />
            : <HalfLetterComparativeSign key={i} tile={tile} />)}
        </div>
      </div>
    );
  }

  return (
    <div className="print-page">
      <div className="grid-wrap grid-6">
        {tiles.map((t, i) => (
          <div key={i} className="sign">
            <SignContent tile={t} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ScreenPrint({ batch }) {
  const printRootRef = useRef(null);
  const items = useMemo(() => {
    if (!Array.isArray(batch?.items)) return [];
    return batch.items.filter(it => Object.prototype.hasOwnProperty.call(CAPACITY, getPageFormat(it)));
  }, [batch]);
  const skippedApartame = batch?.skippedApartame ?? [];

  const tiles = useMemo(() => explodeTiles(items), [items]);
  const planDeImpresion = useMemo(() => generarPlanDeImpresion(items), [items]);

  const tilesBySize = useMemo(() => {
    const map = new Map();
    for (const t of tiles) {
      const format = getPageFormat(t);
      if (!map.has(format)) map.set(format, []);
      map.get(format).push(t);
    }
    return map;
  }, [tiles]);

  const pages = useMemo(() => {
    const out = [];
    for (const [size, arr] of tilesBySize) {
      const groups = paginateByCapacity(arr, size);
      groups.forEach((g) => out.push({ size, tiles: g }));
    }
    return out;
  }, [tilesBySize]);

  const whitePages = pages.filter(({ size }) => size !== RED_COMPARATIVE_QUARTER);
  const hasRedPages = whitePages.length < pages.length;
  const whiteFamily = hasRedPages ? "white" : undefined;
  const hasHalfLetter = whitePages.some(({ size }) => isHalfLetter(size));
  const hasMixedOrientations = whitePages.some(({ size }) => isLandscape(size))
    && whitePages.some(({ size }) => !isLandscape(size));

  useEffect(() => {
    const root = printRootRef.current;
    const clearPrintSelection = () => {
      delete root.dataset.printOrientation;
      delete root.dataset.printFamily;
    };
    window.addEventListener("afterprint", clearPrintSelection);
    return () => window.removeEventListener("afterprint", clearPrintSelection);
  }, []);

  const printSheets = (family, orientation) => {
    const { dataset } = printRootRef.current;
    if (orientation) dataset.printOrientation = orientation;
    else delete dataset.printOrientation;
    if (family) dataset.printFamily = family;
    else delete dataset.printFamily;
    window.print();
  };

  const guardarPlanEnBD = () => {
    const totalHojas = Object.values(planDeImpresion)
      .flat()
      .reduce((sum, item) => sum + item.hojasNecesarias, 0);

    const payload = {
      fechaCreacion: new Date().toISOString(),
      totalHojasCarta: totalHojas,
      planDetallado: planDeImpresion,
      materialesEAN: items.map(it => ({
        id: it.id, cantidad: it.qty, descuento: it.percent,
        template: it.template, anticipo: it.anticipo,
      }))
    };

    console.log("🚀 Payload listo para enviar a la Base de Datos:", JSON.stringify(payload, null, 2));
    alert("¡Informe generado y estructurado en Consola!\n\nListo para conectarse al Backend.");
  };

  const css = `
      .print-page{
        width: 8.5in; height: 11in; margin: 24px auto;
        background: #fff;
        box-shadow: 0 10px 30px rgba(0,0,0,0.1); overflow: hidden; box-sizing: border-box;
      }
      .print-page.landscape-sim { width: 11in; height: 8.5in; }
      .pescante-page { padding: 0.17in 0.4in; }
      .preview-wall { margin-top: 30px; }

      .grid-wrap{ width:100%; height:100%; display:grid; box-sizing:border-box; }
      .half-letter-grid { position: relative; grid-template: minmax(0, 1fr) / repeat(2, minmax(0, 1fr)); }
      .half-letter-grid::after {
        content: ""; position: absolute; inset-block: 0.17in; inset-inline-start: 50%;
        border-inline-start: 0.5pt solid #aaa; pointer-events: none;
      }
      .quarter-letter-grid { grid-template: repeat(2, minmax(0, 1fr)) / repeat(2, minmax(0, 1fr)); }
      .grid-6 { padding:32px; gap:16px; grid-template: repeat(3, minmax(0, 1fr)) / repeat(2, minmax(0, 1fr)); }

      .sign{
        outline: 2px solid #ef4444; background:#fff; border-radius:12px;
        min-width: 0; min-height: 0; padding: 12px; box-sizing: border-box;
      }

      .sign-inner {
        width: 100%; height: 100%; display: grid;
        grid-template-columns: minmax(0, 1fr);
        text-align: center;
      }
      .sign-inner.no-prices { grid-template-rows: 85% 15%; }
      .sign-inner.has-prices { grid-template-rows: 60% 13% 19% 8%; }
      .sign-band { display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr); place-items: center; }

      .sign-inner .sign-title {
        width: 100%; font-weight: 900; text-transform: uppercase; line-height: 1.08;
        text-wrap: balance; white-space: pre-line; overflow-wrap: normal; hyphens: none;
      }
      .print-page .price-row { display: flex; align-items: baseline; gap: 0.12em; white-space: nowrap; line-height: 1; }
      .print-page .price-label { font-size: 0.48em; font-weight: 900; color: #111; }
      .print-page .regular {
        color: #64748b; font-weight: 700; position: relative; padding-inline: 0.06em;
      }
      .print-page .regular::after {
        content: ""; position: absolute; inset-inline: 0; top: 50%; height: 0.05em;
        background: #64748b; transform: rotate(-10deg);
      }
      .print-page .promo { color: #b91c1c; font-weight: 900; }
      .sign-inner .sign-vigencia { color: #334155; font-weight: 700; line-height: 1.1; }

      .validity-fit-warning { display: none; color: #9a3412; }
      .plan-root:has(.print-validity[data-fit-overflow]) .validity-fit-warning { display: block; }
      .print-page:has(.print-validity[data-fit-overflow]) { overflow: visible; }
      @media screen {
        .print-validity[data-fit-overflow] { outline: 2px solid #b45309; }
      }

      /* Estilos del Plan de Impresión */
      .print-plan-container {
        margin: 20px auto; max-width: 1056px; padding: 20px;
        background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;
      }
      .plan-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 16px; }
      .task-card {
        background: #fff; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden;
        box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); display: flex; flex-direction: column;
      }
      .task-head { background: #ef4444; color: #fff; padding: 12px 16px; font-weight: 800; font-size: 1.1rem; text-align: center; }
      .task-body { padding: 16px; display: flex; flex-direction: column; gap: 12px; }
      .task-row { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px; }
      .task-row:last-child { border-bottom: none; padding-bottom: 0; }
      .task-format { font-weight: 800; color: #0f172a; text-transform: uppercase; font-size: 0.95rem; }
      .task-stats { text-align: right; }
      .task-hojas { font-size: 1.1rem; font-weight: 900; color: #0369a1; background: #e0f2fe; padding: 2px 8px; border-radius: 6px; }
      .task-piezas { font-size: 0.8rem; color: #64748b; font-weight: 600; margin-top: 4px; display: block; }
      .task-merma-ok { font-size: 0.75rem; color: #16a34a; font-weight: 700; display: block; margin-top: 2px; }
      .task-merma-warn { font-size: 0.75rem; color: #b91c1c; font-weight: 700; display: block; margin-top: 2px; }

      /* Limpieza total al mandar a imprimir físicamente */
      @media print {
        body * { visibility: hidden; }
        .plan-root, .plan-root * { visibility: visible; }
        .no-print { display: none !important; }
        
        /* ✨ ESTO QUITA EL CONTORNO ROJO DE LAS ETIQUETAS AL IMPRIMIR ✨ */
        .sign {
          outline: none !important;
          box-shadow: none !important;
        }

        html, body, #root { height: auto !important; margin: 0 !important; padding: 0 !important; background: #fff !important; }
        .print-main { min-height: 0 !important; padding: 0 !important; }
        .print-main > div { opacity: 1 !important; transform: none !important; }
        .preview-wall { margin: 0; }
        * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

        .print-page{
          width: 8.5in; height: 11in; margin: 0 auto;
          border: 0 !important; box-shadow: none !important;
        }

        .print-page.landscape-sim { page: horizontal; width: 11in; height: 8.5in; }
        [data-print-orientation="landscape"] .print-page:not(.landscape-sim),
        [data-print-orientation="portrait"] .print-page.landscape-sim,
        [data-print-family="white"] .red-quarter-letter-page,
        [data-print-family="red"] .print-page:not(.red-quarter-letter-page) { display: none; }
        .print-page, .grid-wrap, .sign { page-break-inside: avoid; break-inside: avoid-page; }
        
        /* ✨ ESTO ES CLAVE: ELIMINA LA FECHA, LA IP Y LA PAGINACIÓN (X/Y) DEL NAVEGADOR ✨ */
        @page { 
          size: letter portrait; 
          margin: 0px !important; 
        }
        @page horizontal { size: letter landscape; }
      }
  `;

  return (
    <div className="plan-root" ref={printRootRef}>
      <style>{css}</style>

      {/* Cabecera de Acciones */}
      <div className="plan-head no-print" style={{ padding: '16px', background: '#fff', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Módulo de Impresión</h2>
          <div style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '4px' }}>Tamaños de letras dinámicos + Distribución por porcentajes.</div>
        </div>
        <div className="actions" style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          <button className="btn-pill btn-pill-dark" onClick={() => window.history.back?.()}>Volver</button>
          <button className="btn-pill" style={{ background: '#10b981', color: '#fff' }} onClick={guardarPlanEnBD}>Guardar Plan (BD)</button>
          {hasMixedOrientations ? (
            <>
              <button className="btn-pill btn-red" onClick={() => printSheets(whiteFamily, "landscape")}>
                {hasHalfLetter ? "Imprimir formatos horizontales" : "Imprimir pescantes"}
              </button>
              <button className="btn-pill btn-red" onClick={() => printSheets(whiteFamily, "portrait")}>Imprimir formatos verticales</button>
            </>
          ) : (!hasRedPages || whitePages.length > 0) && (
            <button className="btn-pill btn-red" onClick={() => printSheets(whiteFamily)}>
              {hasRedPages ? "Imprimir formatos blancos" : "Mandar a Imprimir"}
            </button>
          )}
          {hasRedPages && (
            <button className="btn-pill btn-red" onClick={() => printSheets("red")}>Imprimir cuartos rojos</button>
          )}
        </div>
      </div>

      <p className="no-print print-plan-container validity-fit-warning" role="status">
        Revisa las vigencias marcadas. Superan el ancho disponible aun con el tamaño mínimo de letra.
      </p>

      {skippedApartame.length > 0 && (
        <div className="no-print print-plan-container" role="alert">
          <strong>No se generaron estas cartas con Apartame:</strong>
          <ul>
            {skippedApartame.map(({ id, title, issue }) => (
              <li key={id}>{title} · {issue}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Informe Digerible */}
      {Object.keys(planDeImpresion).length > 0 && (
        <div className="no-print print-plan-container">
          <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', marginBottom: '16px' }}>
            Plan de Acción para Impresora
          </h3>
          
          <div className="plan-grid">
            {Object.entries(planDeImpresion).map(([cabecera, formatos]) => (
              <div key={cabecera} className="task-card">
                <div className="task-head">🔴 {cabecera}</div>
                <div className="task-body">
                  {formatos.map((item, idx) => (
                    <div key={idx} className="task-row">
                      <div className="task-format">{SIZE_LABEL[item.formato] || item.formato}</div>
                      <div className="task-stats">
                        <span className="task-hojas">{item.hojasNecesarias} {item.hojasNecesarias === 1 ? 'Hoja' : 'Hojas'}</span>
                        <span className="task-piezas">Imprime {item.cantidadPedida} piezas</span>
                        {item.cantidadApartame > 0 && <span className="task-piezas">{item.cantidadApartame} con Apartame</span>}
                        {item.desperdicio === 0 ? (
                          <span className="task-merma-ok">✓ Sin desperdicio</span>
                        ) : (
                          <span className="task-merma-warn">⚠️ Sobran {item.desperdicio} en blanco</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pared de páginas */}
      <div className="preview-wall">
        {pages.length === 0 ? (
          <div style={{ color: "#64748b", textAlign: "center", marginTop: "40px" }}>No hay elementos para imprimir.</div>
        ) : (
          pages.map((pg, idx) => (
            <Page key={idx} size={pg.size} tiles={pg.tiles} />
          ))
        )}
      </div>
    </div>
  );
}
