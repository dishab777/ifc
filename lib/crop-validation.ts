export function cropIsValid(width: number, height: number, pageWidth: number, pageHeight: number) {
  return width >= 48 && height >= 48 && width * height <= pageWidth * pageHeight * 0.92;
}
