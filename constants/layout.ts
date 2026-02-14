export const A4_LAYOUT = {
  pageWidthMm: 210,
  pageHeightMm: 297,
  marginTopMm: 25,
  marginRightMm: 25,
  marginBottomMm: 25,
  marginLeftMm: 25,
  headerHeightMm: 25,
  footerHeightMm: 25,
  baseFontSizePx: 16,
  baseLineHeight: 1.6,
} as const;

export const contentWidthMm = A4_LAYOUT.pageWidthMm - A4_LAYOUT.marginLeftMm - A4_LAYOUT.marginRightMm;
export const contentHeightMm = A4_LAYOUT.pageHeightMm - A4_LAYOUT.marginTopMm - A4_LAYOUT.marginBottomMm;

export const mm = (value: number) => `${value}mm`;

