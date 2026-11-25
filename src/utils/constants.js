export const IDX = {
  DEPT: 0,
  DEPT_NAME: 1,
  G_PROMO: 6,
  H_DESC: 7,
  C_BODEGA: 2,
  D_PISO: 3,
  E_EXT: 4,
  F_EXT2: 5,
  K_EAN: 10,
  O_PREG: 14,
  P_PPROMO: 15,
  Q_DESC_PCT: 16,
  S_VIG_INICIO: 18,
  T_VIG_FIN: 19,
  W_CENTROS: 22,
  AA_TOTAL: 26,
};

export const SHEET_P2 = "Promociones";
export const SHEET_P3 = "Comparativos";

export const HEADERS_P2 = {
  pescante: "Pescante",
  tcarta: "T/Carta",
  media: "1/2",
  cuarto: "1/4",
  octavo: "1/8",
  tresxdos: "3x2"
};

export const FOOTER_H = 56;

export const APARTAME_FORMAT = "tcarta-apartame";
export const QUARTER_APARTAME_FORMAT = "cuarto-apartame";
export const APARTAME_SIZES = {
  [APARTAME_FORMAT]: "tcarta",
  [QUARTER_APARTAME_FORMAT]: "cuarto",
};
export const LETTER_QUANTITY_LIMIT = 36;
export const COMPARATIVE_QUANTITY_KEY = /^(.+)-(pescante|tcarta|tcarta-apartame|media|cuarto|cuarto-apartame|octavo|tresxdos)$/s;
