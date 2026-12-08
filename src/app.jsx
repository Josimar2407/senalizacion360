import React from "react";
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import * as XLSX from 'xlsx';

// UI
import BottomNav, { FOOTER_H } from './components/BottomNav';
import Screen1 from './screens/Screen1';
import Screen2 from './screens/Screen2';
import Screen3 from './screens/Screen3';
import Screen4 from './screens/Screen4';
import ScreenPrint from './screens/ScreenPrint';

// Utils / constants
import { IDX, APARTAME_SIZES, COMPARATIVE_QUANTITY_KEY, GENERIC_QUANTITY_KEY, LETTER_QUANTITY_LIMIT } from './utils/constants';
import { getApartameOffer } from './utils/apartame';
import { allowsThreeForTwo, getComparativePromotion, parsePromotion, toNum } from './utils/formatUtils';
import { fmtDmy, toDate, fechaNombreArchivoLocal, vigenciaUnificada } from './utils/dateUtils';
import { saveStateRaw, loadState, clearState, useDebouncedEffect } from './utils/storage';
import { createDescriptionResolver, loadCatalog, upsertCatalog } from './utils/catalog';
import { searchComparatives } from './utils/comparativeSearch';
import { indexMaterialsByQuantityKey, restoreComparativeQuantities } from './utils/materialKeys';
import { exportExcel } from './utils/exportExcel';

export default function App(){
  // ---------------- Navegación con animación izquierda/derecha ----------------
  const [screen, setScreenState] = useState(1); // 1: Deptos, 2: Genéricos, 3: Comparativos, 4: Contacto, 5: Print
  const prevScreenRef = useRef(1);
  const [direction, setDirection] = useState(0);
  const setScreen = (next)=>{
    const prev = prevScreenRef.current;
    if(next!==prev){
      setDirection(next>prev?1:-1);
      prevScreenRef.current = next;
      setScreenState(next);
    }
  };

  // ---------------- Estado global rehidratable -------------------------------
  const [materials, setMaterials] = useState([]);     // filas normalizadas del Excel
  const [deptList, setDeptList] = useState([]);       // catálogo deptos
  const [selectedDepts, setSelectedDepts] = useState([]);

  // P2 (Genéricos)
  const [promoDatesG, setPromoDatesG] = useState({}); // vigencias unificadas por (dept::gen)
  const [qtyP2, setQtyP2] = useState({});             // cantidades por (dept::gen::size)
  const [checkedP2, setCheckedP2] = useState({});     // promos marcadas en P2
  const [openP2, setOpenP2] = useState({});           // acordeón por promoKey

  // P3 (Comparativos)
  const [qtyP3, setQtyP3] = useState({});             // cantidades por (dept::gen::ean-size)
  const [openP3, setOpenP3] = useState({});           // acordeón por mKey
  const [eanSearch, setEANSearch] = useState({ value: '', scanned: false });

  // UI / otros
  const [limitP2, setLimitP2] = useState(139); //Eliminar
  const [limitP3, setLimitP3] = useState(139); //Eliminar
  const [exportMsg, setExportMsg] = useState('');
  const [signDescriptions, setSignDescriptions] = useState({});
  const [catalog, setCatalog] = useState(loadCatalog);
  const catalogRef = useRef(catalog);

  useEffect(()=>{ document.title='Señalizacion 360'; },[]); //Esta quiero Cambiar

  // Rehidrata captura previa (para no perder trabajo al refrescar)
  useEffect(()=>{
    const s = loadState(); if(!s) return;
    setSignDescriptions(s.signDescriptions ?? {});
    setScreenState(s.screen ?? 1); prevScreenRef.current = s.screen ?? 1;
    setDeptList(s.deptList ?? []);
    setSelectedDepts(s.selectedDepts ?? []);
    setPromoDatesG(s.promoDatesG ?? {});
    setQtyP2(s.qtyP2 ?? {});
    setCheckedP2(s.checkedP2 ?? {});
    setMaterials(s.materials ?? []);
    setQtyP3(restoreComparativeQuantities(s.qtyP3 ?? {}, s.materials ?? []));
    setOpenP2(s.openP2 ?? {});
    setOpenP3(s.openP3 ?? {});
  },[]);

  // Persiste con debounce para evitar sobrescrituras excesivas
  useDebouncedEffect(()=>{
    saveStateRaw({ screen, deptList, selectedDepts, promoDatesG, qtyP2, checkedP2, materials, qtyP3, openP2, openP3, signDescriptions });
  }, [screen, deptList, selectedDepts, promoDatesG, qtyP2, checkedP2, materials, qtyP3, openP2, openP3, signDescriptions], 500);

  // ---------------- Carga Excel + normalización ------------------------------
  const handleFile = async (file)=>{
    const data = await file.arrayBuffer();
    const wb = XLSX.read(data, { type:'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const { s: firstCell } = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    // header:1 devuelve AOA, defval:'' evita undefined
    const aoa = XLSX.utils.sheet_to_json(ws, { header:1, defval:'' });
    const body = (aoa||[]).slice(1); // quita encabezado

    // 1) Catálogo de departamentos
    const mapDept = new Map();
    body.forEach(r=>{
      const code = String(r[IDX.DEPT] ?? '').trim();
      if(!code) return;
      if(!mapDept.has(code)){
        const name = String(r[IDX.DEPT_NAME] ?? '').trim();
        const label = name ? `${code} ${name}` : code;
        mapDept.set(code, { code, name, label });
      }
    });
    setDeptList(Array.from(mapDept.values()).sort((a,b)=> String(a.code).localeCompare(String(b.code),'es',{numeric:true})));

    // 2) Materiales (respeta Ajuste 2/3: AA como total, si no, suma Bodega+Piso+Ext)
    const mats = body
      .map((r, index)=>{
        const dept   = String(r[IDX.DEPT] ?? '').trim();
        const promoG = String(r[IDX.G_PROMO] ?? '').trim();  // col G (genérico)
        const descH  = String(r[IDX.H_DESC] ?? '').trim();   // col H (comparativo)
        if(!dept || !promoG) return null;

        const rowIndex = firstCell.r + index + 1;
        const percentCell = ws[XLSX.utils.encode_cell({ r: rowIndex, c: firstCell.c + IDX.Q_DESC_PCT })];
        const eanCell = ws[XLSX.utils.encode_cell({ r: rowIndex, c: firstCell.c + IDX.K_EAN })];
        const formattedEAN = typeof r[IDX.K_EAN] === 'number' && /^\d+$/.test(eanCell?.w ?? '') ? eanCell.w : null;
        const discountLabel = percentCell?.w?.trim();

        const invTotal = (()=>{ // prioriza AA; si 0/empty, calcula manual
          const aa = toNum(r[IDX.AA_TOTAL]);
          if(aa>0) return aa;
          return toNum(r[IDX.C_BODEGA]) + toNum(r[IDX.D_PISO]) + toNum(r[IDX.E_EXT]) + toNum(r[IDX.F_EXT2]);
        })();

        return {
          dept,
          deptName: String(r[IDX.DEPT_NAME] ?? '').trim(),
          promoG,
          descH,
          ean: formattedEAN ?? String(r[IDX.K_EAN] ?? '').trim(),
          invBodega: r[IDX.C_BODEGA],
          invPiso:   r[IDX.D_PISO],
          ext1:      r[IDX.E_EXT],
          ext2:      r[IDX.F_EXT2],
          invTotal,
          precioRegular:   r[IDX.O_PREG],
          precioPromocion: r[IDX.P_PPROMO],
          descuentoPct:    r[IDX.Q_DESC_PCT],
          ...(discountLabel?.endsWith('%') && { discountLabel }),
          centros: r[IDX.W_CENTROS],
          vigDesde: r[IDX.S_VIG_INICIO],
          vigHasta: r[IDX.T_VIG_FIN],
        };
      })
      .filter(Boolean)
      .filter(m=> toNum(m.invTotal) > 0) // solo con existencia visible
      .sort((a,b)=> toNum(b.invTotal) - toNum(a.invTotal)); // más stock arriba

    setMaterials(mats);

    // 3) Vigencias unificadas por (dept::gen)
    const acc = new Map();
    mats.forEach(m=>{
      const key = `${m.dept}::${m.promoG}`;
      const dIni = toDate(m.vigDesde);
      const dFin = toDate(m.vigHasta);
      const prev = acc.get(key) || { desde:null, hasta:null };
      const desde = prev.desde && dIni ? (dIni < prev.desde ? dIni : prev.desde) : (prev.desde || dIni);
      const hasta = prev.hasta && dFin ? (dFin > prev.hasta ? dFin : prev.hasta) : (prev.hasta || dFin);
      acc.set(key, { desde, hasta });
    });
    const obj = {};
    acc.forEach((v,k)=>{ obj[k] = { desde: fmtDmy(v.desde), hasta: fmtDmy(v.hasta) }; });
    setPromoDatesG(obj);

    // 4) Resetea límites de listas
    setLimitP2(75); setLimitP3(75);
  };

  // ---------------- Listas derivadas (P2/P3) ---------------------------------
  // Lista única de promos genéricas visibles según deptos seleccionados
  const promoListAll = useMemo(()=>{
    const set = new Map();
    (materials||[]).forEach(m=>{
      if(!selectedDepts.includes(m.dept)) return;
      const key = `${m.dept}::${m.promoG}`;
      if(!set.has(key)){
        set.set(key, {
          key,
          dept: m.dept,
          gen:  m.promoG,
          desde: promoDatesG[key]?.desde || '',
          hasta: promoDatesG[key]?.hasta || ''
        });
      }
    });
    const arr = Array.from(set.values());
    arr.sort((a,b)=> a.dept===b.dept ? a.gen.localeCompare(b.gen,'es',{numeric:true})
                                     : a.dept.localeCompare(b.dept,'es',{numeric:true}));
    return arr;
  }, [materials, selectedDepts, promoDatesG]);

  // Promos marcadas en P2
  const chosenPromoKeys = useMemo(
    ()=> Object.entries(checkedP2).filter(([,v])=> !!v).map(([k])=> k),
    [checkedP2]
  );

  // Materiales visibles para P3
  const { matches: visibleMaterialsAll, outsideFilters } = useMemo(
    () => searchComparatives(materials, selectedDepts, chosenPromoKeys, eanSearch),
    [materials, selectedDepts, chosenPromoKeys, eanSearch]
  );

  const materialIndex = useMemo(() => indexMaterialsByQuantityKey(materials), [materials]);

  // ---------------- Handlers de UI y captura --------------------------------
  const onQtyP2 = (key, val) =>     setQtyP2(prev => ({...prev, [key]: val}));  // "5", "10" o "" (Ajuste 1)
  const onQtyP3 = (mKey, format, val) => {
    const apartameSize = APARTAME_SIZES[format];
    const captured = Number(val || 0);
    const qty = (apartameSize ?? format) === 'tcarta'
      ? Math.min(LETTER_QUANTITY_LIMIT, Math.max(0, captured))
      : captured;
    if (apartameSize && qty > 0) {
      const material = materialIndex.get(mKey);
      if (!material || getApartameOffer(material).issue) return;
    }
    setQtyP3(prev => ({ ...prev, [`${mKey}-${format}`]: qty }));
  };
  const toggleDept = (code)=> setSelectedDepts(prev=> prev.includes(code)? prev.filter(c=> c!==code) : [...prev, code]);
  const onReset = ()=>{
    if(!window.confirm('¿Seguro que quieres reiniciar? Esto borrará lo capturado.')) return;
    setMaterials([]); setDeptList([]); setSelectedDepts([]);
    setPromoDatesG({}); setQtyP2({}); setCheckedP2({}); setQtyP3({});
    setSignDescriptions({});
    setOpenP2({}); setOpenP3({}); setEANSearch({ value: '', scanned: false });
    clearState();
  };

  const getCanonical = useMemo(() => createDescriptionResolver(catalog, materials), [catalog, materials]);
  const saveCanonical = (kind, record, description) => {
    const next = upsertCatalog(catalogRef.current, kind, record, description);
    catalogRef.current = next;
    setCatalog(next);
  };

  const onExport = () => setScreen(5);
  const printBatch = useMemo(() => {
    if (screen !== 5) return null;
    const items = [];
    const skippedApartame = [];

    for (const [key, value] of Object.entries(qtyP2)) {
      const qty = Number(value || 0);
      const match = key.match(GENERIC_QUANTITY_KEY);
      if (!match || qty <= 0) continue;
      const [, dept, gen, size] = match;
      const dates = promoDatesG[`${dept}::${gen}`];
      const promotion = parsePromotion(gen);
      if (size === 'tresxdos' && !allowsThreeForTwo(promotion)) continue;
      items.push({
        id: key,
        kind: 'generic',
        promotion,
        description: getCanonical('generic', { dept, gen }, signDescriptions[key]),
        subtitle: vigenciaUnificada(dates?.desde, dates?.hasta),
        size,
        qty,
      });
    }

    for (const [key, value] of Object.entries(qtyP3)) {
      const qty = Number(value || 0);
      const match = key.match(COMPARATIVE_QUANTITY_KEY);
      if (!match || qty <= 0) continue;
      const [, materialKey, format] = match;
      const material = materialIndex.get(materialKey);
      if (!material) continue;

      const description = getCanonical('comparative', material, signDescriptions[key]);
      const size = APARTAME_SIZES[format] ?? format;
      const isApartame = size !== format;
      const promotion = getComparativePromotion(material.promoG, material.discountLabel ?? material.descuentoPct);
      if (size === 'tresxdos' && !allowsThreeForTwo(promotion)) continue;
      const apartame = isApartame ? getApartameOffer(material) : null;
      if (apartame?.issue) {
        skippedApartame.push({ id: key, title: description, issue: apartame.issue });
        continue;
      }

      items.push({
        id: key,
        kind: 'comparative',
        template: isApartame ? 'apartame' : 'standard',
        promotion,
        description,
        subtitle: vigenciaUnificada(fmtDmy(toDate(material.vigDesde)), fmtDmy(toDate(material.vigHasta))),
        size,
        qty,
        precioRegular: material.precioRegular ?? null,
        precioPromocion: material.precioPromocion ?? null,
        ...(isApartame && { anticipo: apartame.deposit }),
      });
    }
    return { items, skippedApartame };
  }, [screen, qtyP2, qtyP3, promoDatesG, materialIndex, getCanonical, signDescriptions]);


  // ---------------- EXPORTACIÓN: Excel (utilidad) ---------------------------
  const onExportExcel = ()=>{
    exportExcel({ qtyP2, qtyP3, deptList, promoDatesG, materials, toNum:(x)=>Number(x||0) });
    setExportMsg('✅ Archivo exportado correctamente.');
    setTimeout(()=> setExportMsg(''), 2500);
  };

  // ---------------- Variantes de animación (sin blur) -----------------------
  const variants = {
    enter: (d)=> ({ x: d>0? 40:-40, opacity:0 }),
    center: { x:0, opacity:1, transition:{ type:'spring', stiffness:420, damping:36 } },
    exit:   (d)=> ({ x: d>0? -40:40, opacity:0, transition:{ duration:.25 } }),
  };

  // ---------------- Render ---------------------------------------------------
  return (
    <div className='w-full'>
      {/* Header fijo y limpio (look & feel app móvil) */}
      <header className='px-4 py-2' style={{borderBottom:'1px solid #e5e7eb', background:'#fff', position:'sticky', top:0, zIndex:10, textAlign:'center'}}>
        <h1 className='text-sm' style={{margin:0, fontWeight:700}}>Señalizacion 360</h1>
      </header>

      {/* main con padding inferior = alto del footer para evitar “brinco” móvil */}
      <main className={screen === 5 ? 'print-main' : undefined} style={{ minHeight:'100dvh', paddingBottom:`calc(${FOOTER_H}px + env(safe-area-inset-bottom))` }}>
        <AnimatePresence mode='wait' custom={direction}>
          {screen===1 && (
            <motion.div key='s1' custom={direction} variants={variants} initial='enter' animate='center' exit='exit'>
              <Screen1 onFile={handleFile} deptList={deptList} selectedDepts={selectedDepts} toggleDept={toggleDept} onReset={onReset} />
            </motion.div>
          )}

          {screen===2 && (
            <motion.div key='s2' custom={direction} variants={variants} initial='enter' animate='center' exit='exit'>
              <Screen2
                promoListAll={promoListAll}
                limitP2={limitP2}
                setLimitP2={setLimitP2}
                openP2={openP2}
                setOpenP2={setOpenP2}
                checkedP2={checkedP2}
                setCheckedP2={setCheckedP2}
                qtyP2={qtyP2}
                onQtyP2={onQtyP2}
                selectedDepts={selectedDepts}
                onReset={onReset}
                onExport={onExport}
                onExportExcel={onExportExcel}
                saveCanonical={saveCanonical}
                getCanonical={getCanonical}
              />
            </motion.div>
          )}

          {screen===3 && (
            <motion.div key='s3' custom={direction} variants={variants} initial='enter' animate='center' exit='exit'>
              <Screen3
                visibleMaterialsAll={visibleMaterialsAll}
                limitP3={limitP3}
                setLimitP3={setLimitP3}
                openP3={openP3}
                setOpenP3={setOpenP3}
                qtyP3={qtyP3}
                onQtyP3={onQtyP3}
                selectedDepts={selectedDepts}
                eanSearch={eanSearch}
                setEANSearch={setEANSearch}
                outsideFilters={outsideFilters}
                promoDatesG={promoDatesG}
                saveCanonical={saveCanonical}
                getCanonical={getCanonical}
              />
            </motion.div>
          )}

          {screen===4 && (
            <motion.div key='s4' custom={direction} variants={variants} initial='enter' animate='center' exit='exit'>
              <Screen4 />
            </motion.div>
          )}

          {screen===5 && (
            <motion.div key='s5' custom={direction} variants={variants} initial='enter' animate='center' exit='exit'>
              <ScreenPrint batch={printBatch} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer fijo (sin contorno blanco ni salto) */}
      <BottomNav className="no-print" screen={screen} setScreen={setScreen} />

      {/* Toast de exportación */}
      {!!exportMsg && (
        <div style={{ position:'fixed', bottom:'calc(56px + 8px)', right:16, background:'#fff', border:'1px solid #d1d5db', borderRadius:8, padding:'8px 12px', color:'#166534', boxShadow:'0 4px 14px rgba(0,0,0,.08)'}}>
          {exportMsg}
        </div>
      )}
    </div>
  );
}
