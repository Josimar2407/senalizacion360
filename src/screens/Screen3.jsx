import React, { useMemo, useRef, useState, useEffect, useId } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import '../styles/brand.css';
import SectionHeader from '../components/SectionHeader';
import NumberInput from '../components/NumberInput';
import CanonicalDescriptionEditor from '../components/CanonicalDescriptionEditor';
import usePreserveScrollOnDeps from '../hooks/usePreserveScrollOnDeps';
import { fmtDmy, vigenciaUnificada, toDate } from '../utils/dateUtils';
import { allowsThreeForTwo, digitsOnly, getComparativePromotion } from '../utils/formatUtils';
import { APARTAME_FORMAT, LETTER_QUANTITY_LIMIT, QUARTER_APARTAME_FORMAT } from '../utils/constants';
import { getApartameOffer } from '../utils/apartame';
import { getMaterialCardEntries } from '../utils/materialKeys';
import { createScanCallback, isExactEANSearch } from '../utils/comparativeSearch';

// Configuración de Hojas
function getFormatConfig(key) {
  switch (key) {
    case 'pescante': return { count: 1, cols: 1, rows: 1 };
    case 'tcarta':   return { count: 1, cols: 1, rows: 1 };
    case 'media':    return { count: 2, cols: 2, rows: 1 };
    case 'cuarto':   return { count: 4, cols: 2, rows: 2 };
    case 'tresxdos': return { count: 6, cols: 2, rows: 3 }; 
    default:         return { count: 1, cols: 1, rows: 1 };
  }
}

// Formatear a 2 decimales
function formatPrice(val) {
  if (val === null || val === undefined || val === '') return '';
  const num = parseFloat(val);
  if (isNaN(num)) return val;
  return num.toFixed(2);
}

// Tamaño dinámico para las miniaturas del modal
function getDynamicFontSize(text, formatCount) {
  const len = (text || "").length;
  if (formatCount <= 2) {
    if (len < 25) return '0.70rem';
    if (len < 50) return '0.55rem';
    return '0.45rem';
  } else if (formatCount === 4) {
    if (len < 25) return '0.45rem';
    if (len < 50) return '0.35rem';
    return '0.25rem';
  } else {
    return '0.2rem'; 
  }
}

// Tamaño dinámico para la Tarjeta Principal
function getCardFontSize(text) {
  const len = (text || "").length;
  if (len < 20) return '1.2rem';
  if (len < 40) return '0.95rem';
  if (len < 60) return '0.8rem';
  return '0.7rem';
}

export default function Screen3({
  visibleMaterialsAll,
  limitP3, setLimitP3,
  openP3, setOpenP3,
  qtyP3, onQtyP3,
  quarterFamilyP3, onQuarterFamilyP3,
  selectedDepts,
  eanSearch, setEANSearch, outsideFilters,
  promoDatesG,
  saveCanonical, getCanonical
}) {
  const exactSearch = isExactEANSearch(eanSearch.value, eanSearch.scanned);
  const cards = useMemo(
    () => getMaterialCardEntries(exactSearch ? visibleMaterialsAll : visibleMaterialsAll.slice(0, limitP3)),
    [visibleMaterialsAll, limitP3, exactSearch]
  );

  const listRef = useRef(null);
  const { runScrollSafe } = usePreserveScrollOnDeps(listRef, [cards.length]);

  const [activeModalMaterial, setActiveModalMaterial] = useState(null);
  const activeApartame = activeModalMaterial && getApartameOffer(activeModalMaterial);
  const quarterFamily = quarterFamilyP3[activeModalMaterial?.mKey] === 'red' ? 'red' : 'white';
  const activeDescription = activeModalMaterial ? getCanonical('comparative', activeModalMaterial) : '';

  const loadMore = () => runScrollSafe(() => {
    if (limitP3 < visibleMaterialsAll.length) {
      setLimitP3(n => n + 30);
    }
  });

  const FORMATS = [
    { key: 'pescante', label: 'Pescante' },
    { key: 'tcarta',   label: 'Carta completa', apartameFormat: APARTAME_FORMAT },
    { key: 'media',    label: '1/2 Carta' },
    { key: 'cuarto',   label: '1/4 Carta', apartameFormat: QUARTER_APARTAME_FORMAT },
    { key: 'tresxdos', label: '3x2'      },
  ];

  // ========== LECTOR CON CÁMARA ==========
  const [scanSession, setScanSession] = useState(null);
  const [scanError, setScanError] = useState('');
  const nextSession = useRef(0);
  const scannerId = useId();
  const readerId = `reader-${scannerId}-${scanSession}`;
  const scanOn = scanSession !== null;

  useEffect(() => {
    if (!scanOn) return;
    let cancelled = false;
    let scanner;
    let stopping = false;
    const stop = () => {
      if (!scanner?.isScanning || stopping) return;
      stopping = true;
      scanner.stop().catch(() => {});
    };
    const onCode = createScanCallback((value) => {
      if (cancelled) return;
      setEANSearch({ value, scanned: true });
      setActiveModalMaterial(null);
      setScanSession(null);
    });
    const timer = setTimeout(async () => {
      try {
        scanner = new Html5Qrcode(readerId);
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 100 } },
          onCode,
          () => {}
        );
        if (cancelled) stop();
      } catch {
        if (!cancelled) {
          setScanError('No se pudo iniciar la cámara. Revisa los permisos.');
          setScanSession(null);
        }
      }
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      stop();
    };
  }, [scanOn, readerId, setEANSearch]);

  // ========== ESTILOS ==========
  const css = `
    :root { --tabs-h: 64px; }

    .p3-wrap {
      flex: 1 1 auto; overflow-y: auto;
      padding-bottom: calc(var(--tabs-h) + 24px);
    }

    .promo-wrap {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 16px; padding: 16px 0; max-width: 1200px; margin: 0 auto;
    }

    .sign-card {
      border: 2px solid #ef4444; 
      border-radius: 12px; background: #fff;
      overflow: hidden; position: relative;
      display: flex; flex-direction: column; aspect-ratio: 4 / 5;
    }
    
    .sign-head {
      background: #ef4444; color: #fff; 
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; user-select: none; padding: 8px; cursor: pointer;
    }
    .head-title { font-weight: 800; font-size: 14px; }
    .head-ean { font-size: 10px; font-weight: 600; color: rgba(255,255,255,0.8); margin-top: 2px; }
    
    .sign-body {
      padding: 12px 10px 0px; text-align: center; flex-grow: 1; display: flex; flex-direction: column; cursor: pointer;
    }
    .sign-body:active { background: #f8fafc; }
    
    .title-container {
      flex-grow: 1; display: flex; align-items: center; justify-content: center; width: 100%;
    }
    .sign-title { 
      font-weight: 800; text-transform: uppercase; line-height: 1.1; color: #111; 
      word-break: break-word; display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden;
    }
    
    .price-wrap {
      display: flex; flex-direction: column; gap: 0px; justify-content: center; align-items: center; margin-top: auto; margin-bottom: 6px;
    }
    
    .price-regular { 
      font-size: 0.85rem; color: #64748b; line-height: 1; 
      position: relative; display: inline-block; padding: 0 2px;
    }
    .price-regular::after {
      content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 1.5px;
      background: #64748b; transform: rotate(-10deg);
    }
    
    .price-promo { font-size: 1.25rem; font-weight: 900; color: #b91c1c; line-height: 1; margin-top: 2px; }

    .sign-vig { 
      text-align: center; font-size: clamp(6.5px, 3vw, 9px); font-weight: 700; color: #000; 
      margin-bottom: 8px; white-space: nowrap; letter-spacing: -0.3px; width: 100%;
    }

    .scanner-wrap {
      margin-top: 10px; margin-bottom: 10px; border-radius: 12px; overflow: hidden;
      border: 1px solid #e5e7eb; background: #000;
    }
    .barcode-reader { width: 100%; border: none !important; }
    .barcode-reader video { object-fit: cover; border-radius: 12px; }

    .modal-overlay {
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      background: rgba(0, 0, 0, 0.6); backdrop-filter: blur(3px); z-index: 9999;
      display: flex; align-items: center; justify-content: center; padding: 16px;
    }

    .modal-content {
      background: #fff; width: 100%; max-width: 95%; height: auto; max-height: 90vh;
      border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.2);
      display: flex; flex-direction: column; animation: popIn 0.2s ease-out forwards;
    }
    @media (min-width: 768px) { .modal-content { max-width: 500px; } }
    @keyframes popIn { from { transform: scale(0.95); opacity: 0; } to { transform: scale(1); opacity: 1; } }
    
    .modal-header {
      background: #ef4444; color: #fff; padding: 12px 16px; text-align: center; position: relative; display: flex; flex-direction: column;
    }
    .modal-close {
      position: absolute; right: 16px; top: 50%; transform: translateY(-50%);
      background: transparent; border: none; color: #fff; font-size: 1.8rem; line-height: 1; cursor: pointer; padding: 0; margin: 0;
    }

    .modal-body-content { display: flex; flex-direction: column; overflow-y: auto; }
    
    
    .formats-carousel {
      display: flex; gap: 16px; overflow-x: auto; padding: 20px; scroll-snap-type: x mandatory; align-items: stretch;
    }
    .formats-carousel::-webkit-scrollbar { height: 6px; }
    .formats-carousel::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }

    .format-slide {
      min-width: 220px; width: 75vw; max-width: 280px;
      border: 1px solid #e2e8f0; border-radius: 16px; padding: 16px; text-align: center; background: #f8fafc;
      flex-shrink: 0; scroll-snap-align: center; display: flex; flex-direction: column; align-items: center;
      box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05);
    }
    .format-slide-title { font-weight: 800; font-size: 1.1rem; color: #0f172a; margin-bottom: 12px; }

    .page-sheet {
      width: 130px; height: 168px; background: #fff; border: 1px solid #cbd5e1; box-shadow: 2px 2px 6px rgba(0,0,0,0.1);
      padding: 4px; display: grid; gap: 4px; margin-bottom: 16px;
    }
    .page-sheet--half { width: 168px; height: 130px; }

    .mini-sign-mockup {
      border: 1px solid #ef4444; border-radius: 2px; overflow: hidden; display: flex; flex-direction: column; background: #fff;
    }
    .mini-head {
      background: #ef4444; color: #fff; flex: 0 0 25%; display: flex; align-items: center; justify-content: center;
      font-weight: 800; text-align: center; line-height: 1.1; padding: 2px;
    }
    .mini-body {
      flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
      text-align: center; font-weight: 800; padding: 2px 4px 0; color: #111; line-height: 1.1; word-break: break-word;
    }
    .mini-body-text {
      display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden;
      min-height: 2.2em; width: 100%;
    }
    
    .mini-price-regular {
      font-size: 0.45rem; color: #64748b; line-height: 1; position: relative; display: inline-block; padding: 0 1px;
    }
    .mini-price-regular::after {
      content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: #64748b; transform: rotate(-10deg);
    }

    .mini-vig { font-weight: 700; color: #000; text-align: center; white-space: nowrap; margin-bottom: 2px; letter-spacing: -0.2px; }

    .format-input-area { margin-top: auto; display: flex; flex-direction: column; align-items: center; gap: 6px; width: 100%; }
    .apartame-capture {
      width: 100%; margin-top: 8px; padding-top: 12px; border-top: 1px solid #cbd5e1;
      display: grid; justify-items: center; gap: 6px;
    }
    .apartame-availability { margin: 0; font-size: 0.85rem; color: #334155; }
    .apartame-availability.warning { color: #9a3412; }
    .input-label { font-size: 0.8rem; color: #64748b; font-weight: 700; text-transform: uppercase; }
    .quarter-family { width: 100%; display: grid; gap: 4px; text-align: left; }
    .quarter-family select { width: 100%; border: 1px solid #cbd5e1; border-radius: 6px; background: #fff; padding: 6px; font-size: 0.8rem; }
  `;

  return (
    <div className='px-4 flex flex-col' style={{ minHeight: 'calc(100vh - 56px)' }}>
      <style>{css}</style>

      {/* HEADER DINÁMICO */}
      <div className='py-2 flex flex-col gap-2' style={{ flexShrink: 0, marginTop: '8px' }}>
        <div className='flex items-center justify-between gap-2'>
          <div style={{ color: '#475569', fontSize: '14px', fontWeight: 600 }}>
            {visibleMaterialsAll.length} materiales · {selectedDepts.length} depto(s)
          </div>
        </div>

        {/* BUSCADOR Y BOTÓN ESCÁNER */}
        <div className='flex items-center gap-2'>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={eanSearch.value}
            onChange={(e) => setEANSearch({ value: digitsOnly(e.target.value), scanned: false })}
            onFocus={(e)=> e.target.select()}
            placeholder='Escanear / escribir EAN…'
            style={{
              border:'1px solid #e5e7eb', borderRadius: 8, padding: '8px 12px', minWidth: 0, flex: 1, fontSize: '15px'
            }}
          />
          <button
            type="button"
            onClick={() => {
              setScanError('');
              setScanSession(scanOn ? null : ++nextSession.current);
            }}
            style={{
              border:'1px solid #e5e7eb', borderRadius: 8, padding: '8px 12px', fontSize: 14, fontWeight: 700,
              background: scanOn ? '#fee2e2' : '#ef4444', color: scanOn ? '#b91c1c' : '#fff'
            }}
          >
            {scanOn ? 'Detener' : 'Cámara'}
          </button>
        </div>

        {/* LECTOR HTML5-QRCODE */}
        {scanOn && (
          <div className='scanner-wrap'>
            <div id={readerId} key={readerId} className="barcode-reader"></div>
          </div>
        )}
        {scanError && <div role="alert" style={{ color: '#b91c1c', fontSize: '13px', marginTop: '4px' }}>{scanError}</div>}
        {eanSearch.value && visibleMaterialsAll.length === 0 && (
          <p role="status">{exactSearch ? 'No se encontró el EAN en el Excel cargado.' : 'No hay coincidencias con los filtros actuales.'}</p>
        )}
        {outsideFilters && <p role="status">La búsqueda incluye coincidencias fuera de los filtros actuales.</p>}
      </div>

      {/* GRID DE COMPARATIVOS */}
      <div ref={listRef} className='p3-wrap'>
        <div className="promo-wrap">
          {cards.map(({ material: m, quantityKey: mKey, cardKey }) => {
            const finalTitle = getCanonical('comparative', m) || '(Sin descripción)';

            const pKey  = `${m.dept}::${m.promoG}`;
            const desde = promoDatesG[pKey]?.desde || fmtDmy(toDate(m.vigDesde));
            const hasta = promoDatesG[pKey]?.hasta || fmtDmy(toDate(m.vigHasta));
            const vig   = vigenciaUnificada(desde, hasta);
            const promotion = getComparativePromotion(m.promoG, m.discountLabel ?? m.descuentoPct);
            const headRaw = promotion.heading;
            const openMaterial = () => setActiveModalMaterial({ ...m, mKey, promotion, headRaw, vig });

            // ✨ Validación lógica para verificar si se solicitó algún formato en este material
            const isRequested = FORMATS.some(({ key, apartameFormat }) => {
              if (key === 'tresxdos' && !allowsThreeForTwo(promotion)) return false;
              return Number(qtyP3[`${mKey}-${key}`]) > 0 ||
                (apartameFormat && Number(qtyP3[`${mKey}-${apartameFormat}`]) > 0);
            });

            return (
              <div className="sign-card" key={cardKey}>
                {/* ✨ SELLO VISUAL DE "SOLICITADO" EN SCREEN 3 */}
                {isRequested && <div className="stamp-requested">SOLICITADO</div>}

                <div 
                  className="sign-head"
                  onClick={openMaterial}
                >
                  <div className="head-title">{headRaw}</div>
                  {m.ean && <div className="head-ean">EAN: {m.ean}{exactSearch && <> · Depto. {m.dept}</>}</div>}
                </div>
                
                <div 
                  className="sign-body"
                  onClick={openMaterial}
                >
                  <div className="title-container">
                    <div className="sign-title" style={{ fontSize: getCardFontSize(finalTitle) }}>
                      {finalTitle}
                    </div>
                  </div>

                  {(m.precioRegular || m.precioPromocion) && (
                    <div className="price-wrap">
                      {m.precioRegular && (
                        <span className="price-regular">${formatPrice(m.precioRegular)}</span>
                      )}
                      {m.precioPromocion && (
                        <span className="price-promo">${formatPrice(m.precioPromocion)}</span>
                      )}
                    </div>
                  )}

                  {vig && <div className="sign-vig">{vig}</div>}
                </div>
              </div>
            );
          })}
        </div>

        {visibleMaterialsAll.length > cards.length && (
          <div style={{ textAlign: 'center', padding: '12px 0 84px' }}>
            <button className='btn-pill btn-pill-dark' onClick={loadMore}>Cargar 30 más</button>
          </div>
        )}
      </div>

      {/* ✨ MODAL CARRUSEL CON HOJAS Y PRECIOS ✨ */}
      {activeModalMaterial && (
        <div className="modal-overlay" onClick={() => setActiveModalMaterial(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            
            <div className="modal-header">
              <div style={{ fontWeight: 800, fontSize: '1.2rem' }}>{activeModalMaterial.headRaw}</div>
              {activeModalMaterial.ean && <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'rgba(255,255,255,0.8)' }}>EAN: {activeModalMaterial.ean}</div>}
              <button className="modal-close" onClick={() => setActiveModalMaterial(null)}>×</button>
            </div>

            <div className="modal-body-content">
              
              <CanonicalDescriptionEditor
                key={activeModalMaterial.mKey}
                description={activeDescription}
                onSave={(description) => saveCanonical('comparative', activeModalMaterial, description)}
              />

              {/* Carrusel de Hojas */}
              <div className="formats-carousel">
                {FORMATS.filter(({ key }) => key !== 'tresxdos' || allowsThreeForTwo(activeModalMaterial.promotion)).map(({ key, label, apartameFormat }) => {
                  const kk = `${activeModalMaterial.mKey}-${key}`;
                  const isFullLetter = key === 'tcarta';
                  const v = isFullLetter ? qtyP3[kk] ?? 0 : qtyP3[kk] || "";
                  const availabilityId = isFullLetter ? 'apartame-availability' : 'cuarto-apartame-availability';
                  const normalLabel = isFullLetter ? 'Carta comparativa normal' : '1/4 de carta normal';
                  const apartameLabel = isFullLetter ? 'Carta con Apartame' : '1/4 de carta con Apartame';
                  const rangeLabel = isFullLetter ? ` (0 a ${LETTER_QUANTITY_LIMIT})` : '';
                  const config = getFormatConfig(key);
                  const dynamicSize = getDynamicFontSize(activeDescription, config.count);

                  return (
                    <div className="format-slide" key={kk}>
                      <div className="format-slide-title">{label}</div>
                      
                      <div className={`page-sheet${key === 'media' ? ' page-sheet--half' : ''}`} style={{ gridTemplateColumns: `repeat(${config.cols}, 1fr)`, gridTemplateRows: `repeat(${config.rows}, 1fr)` }}>
                        {Array.from({ length: config.count }).map((_, i) => (
                          <div className="mini-sign-mockup" key={i}>
                            
                            <div className="mini-head" style={{ fontSize: config.count <= 2 ? '0.60rem' : '0.35rem' }}>
                              {config.count <= 4 ? activeModalMaterial.headRaw : ''}
                            </div>
                            
                            <div className="mini-body">
                              <div className="mini-body-text" style={{ fontSize: dynamicSize }}>
                                {config.count <= 4 ? activeDescription : ''}
                              </div>
                              
                              {/* Precios Reales en Mockup */}
                              {config.count <= 2 && (
                                <div style={{ marginTop: '2px', display: 'flex', flexDirection: 'column', gap: '0px', alignItems: 'center' }}>
                                  {activeModalMaterial.precioRegular && (
                                    <span className="mini-price-regular">
                                      ${formatPrice(activeModalMaterial.precioRegular)}
                                    </span>
                                  )}
                                  {activeModalMaterial.precioPromocion && (
                                    <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#b91c1c', lineHeight: 1, marginTop: '2px' }}>
                                      ${formatPrice(activeModalMaterial.precioPromocion)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="mini-vig" style={{ fontSize: config.count <= 2 ? '0.35rem' : '0.2rem' }}>
                              {config.count <= 4 ? activeModalMaterial.vig : ''}
                            </div>

                          </div>
                        ))}
                      </div>

                      <div className="format-input-area">
                        {key === 'cuarto' && (
                          <label className="quarter-family input-label">
                            Familia de 1/4 comparativo
                            <select
                              value={quarterFamily}
                              onChange={(event) => onQuarterFamilyP3(activeModalMaterial.mKey, event.target.value)}
                            >
                              <optgroup label="Formatos blancos">
                                <option value="white">1/4 carta comparativa blanca</option>
                              </optgroup>
                              <optgroup label="Formatos rojos">
                                <option value="red">1/4 carta comparativa roja</option>
                              </optgroup>
                            </select>
                          </label>
                        )}
                        <div className="input-label">
                          {apartameFormat ? `${normalLabel}${rangeLabel}` : 'Cantidad'}
                        </div>
                        <NumberInput
                          value={v}
                          onChange={(nv) => onQtyP3(activeModalMaterial.mKey, key, nv)}
                          maxDigits={2}
                          width={80}
                          ariaLabel={apartameFormat ? `Cantidad ${normalLabel.charAt(0).toLowerCase()}${normalLabel.slice(1)}` : `Cantidad ${label}`}
                        />
                        {apartameFormat && (
                          <div className="apartame-capture">
                            <div className="input-label">{apartameLabel}{rangeLabel}</div>
                            <NumberInput
                              value={qtyP3[`${activeModalMaterial.mKey}-${apartameFormat}`] ?? 0}
                              onChange={(nv) => onQtyP3(activeModalMaterial.mKey, apartameFormat, nv)}
                              maxDigits={2}
                              width={80}
                              ariaLabel={`Cantidad ${apartameLabel.charAt(0).toLowerCase()}${apartameLabel.slice(1)}`}
                              ariaDescribedBy={availabilityId}
                              disabled={Boolean(activeApartame.issue)}
                            />
                            <p id={availabilityId} className={`apartame-availability${activeApartame.issue ? ' warning' : ''}`}>
                              {activeApartame.issue || `Anticipo $${activeApartame.deposit.toLocaleString('es-MX')}`}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
}
