import { jsPDF } from "jspdf";

let registered: WeakSet<jsPDF> | null = null;
let fontsCache: { regular: string; bold: string } | null = null;

async function loadFonts(): Promise<{ regular: string; bold: string }> {
  if (fontsCache) return fontsCache;
  const [reg, bold] = await Promise.all([
    import("@/assets/fonts/Amiri-Regular.b64").then((m) => m.default),
    import("@/assets/fonts/Amiri-Bold.b64").then((m) => m.default),
  ]);
  fontsCache = { regular: reg as string, bold: bold as string };
  return fontsCache;
}

/**
 * Register the Amiri Arabic font on a jsPDF instance and make it the
 * active font. Safe to call multiple times.
 */
export async function registerArabicFont(pdf: jsPDF): Promise<void> {
  registered ??= new WeakSet<jsPDF>();
  if (registered.has(pdf)) {
    pdf.setFont("Amiri", "normal");
    return;
  }
  const { regular, bold } = await loadFonts();
  pdf.addFileToVFS("Amiri-Regular.ttf", regular);
  pdf.addFont("Amiri-Regular.ttf", "Amiri", "normal");
  pdf.addFileToVFS("Amiri-Bold.ttf", bold);
  pdf.addFont("Amiri-Bold.ttf", "Amiri", "bold");
  pdf.setFont("Amiri", "normal");
  registered.add(pdf);
}

/**
 * Pre-warm the font cache so the first export is fast.
 */
export function preloadArabicFont(): void {
  void loadFonts().catch(() => {});
}