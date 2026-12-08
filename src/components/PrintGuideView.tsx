export function PrintGuideView() {
  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <header className="border-b border-[#E2E4E9] pb-6">
        <p className="text-xs font-medium text-stone-500">Studio Handbook</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#111827] mt-2 text-balance">
          Printing &amp; Paper Guide for Pencils and Markers
        </h1>
        <p className="text-base text-stone-600 mt-3 max-w-2xl leading-relaxed">
          Every page from Inkpress Studio exports with crisp pure-black linework on a clean white
          sheet at 2400 × 3000 pixels (300 DPI for 8 × 10 in prints). Use these tips for the best
          results at home or at a print shop.
        </p>
      </header>

      <div className="mt-8 grid gap-8 md:grid-cols-3">
        <article className="bg-white border border-[#E2E4E9] rounded-xl p-6">
          <h2 className="font-serif text-lg font-semibold text-[#111827]">01. Recommended Paper</h2>
          <p className="text-sm text-stone-600 mt-2 leading-relaxed">
            Standard 80 gsm copy paper works well for crayons and dry coloured pencils. For
            water-based or alcohol markers, print on 120–160 gsm cardstock or heavyweight matte
            presentation paper to prevent bleed-through.
          </p>
        </article>

        <article className="bg-white border border-[#E2E4E9] rounded-xl p-6">
          <h2 className="font-serif text-lg font-semibold text-[#111827]">02. Printer Settings</h2>
          <p className="text-sm text-stone-600 mt-2 leading-relaxed">
            When printing your combined PDF book, choose US Letter (8.5 × 11 in) or A4 to match your
            tray, set Scale to &ldquo;Fit to Printable Area&rdquo;, and select &ldquo;Black &amp;
            White&rdquo; or &ldquo;Grayscale&rdquo; ink mode for the sharpest black outlines.
          </p>
        </article>

        <article className="bg-white border border-[#E2E4E9] rounded-xl p-6">
          <h2 className="font-serif text-lg font-semibold text-[#111827]">03. Choosing Detail</h2>
          <p className="text-sm text-stone-600 mt-2 leading-relaxed">
            Pick Easy for thick felt markers and young artists, Medium for everyday family colouring
            books, and Detailed for fine-tip pens, gel pens, and layered coloured-pencil shading.
          </p>
        </article>
      </div>
    </section>
  );
}
