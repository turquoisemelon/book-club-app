"use client";

const pageSizes = {
  // Forms and other single-column reading.
  narrow: "md:mx-auto md:max-w-2xl",
  // Lists and grids; lines up with the header.
  wide: "md:mx-auto md:max-w-6xl md:px-4",
  // Beside the club sidebar.
  club: "md:max-w-3xl",
};

// Sets how wide a page gets on big screens. On phones it does nothing.
export function Page({ size, children }: { size: keyof typeof pageSizes; children: React.ReactNode }) {
  return <div className={pageSizes[size]}>{children}</div>;
}
