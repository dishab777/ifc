export function isPdfPayload(contentType: string | null, bytes: Uint8Array) {
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  return contentType?.toLowerCase().includes("application/pdf") === true && header === "%PDF-";
}

export function customerPdfError(status?: number) {
  if (status === 422) return "No public products match these filters. Try broadening your search.";
  if (status && status >= 500) return "The catalogue is taking longer than expected. Please try again in a moment.";
  return "We could not prepare that PDF. Please try again.";
}
