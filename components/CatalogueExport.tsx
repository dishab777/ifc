"use client";

export function CatalogueExport({ query }: { query: Record<string, string> }) {
  return (
    <form className="export-panel" action="/api/catalogue/export" method="post" onSubmit={(event) => {
      const codes = Array.from(document.querySelectorAll<HTMLInputElement>(".select-product input:checked")).map(input => input.dataset.code).filter((code): code is string => Boolean(code));
      const input = event.currentTarget.elements.namedItem("codes") as HTMLInputElement;
      input.value = JSON.stringify(codes);
    }}>
      <input type="hidden" name="query" value={JSON.stringify(query)} />
      <input type="hidden" name="codes" value="[]" />
      <strong>Catalogue export</strong>
      <div className="export-options">
        <select className="field" name="layout" aria-label="Catalogue layout"><option value="automatic">Automatic layout</option><option value="compact">Compact grid</option><option value="standard">Standard grid</option><option value="detailed">Detailed cards</option></select>
        <select className="field" name="orientation" aria-label="Page orientation"><option value="portrait">A4 portrait</option><option value="landscape">A4 landscape</option></select>
        <label className="select-product"><input type="checkbox" name="watermark" value="true" /> Watermark</label>
        <button className="btn small" type="submit">Generate PDF</button>
      </div>
    </form>
  );
}
