import QRCode from 'qrcode';

export interface CertTemplate {
  background: string;
  ink: string;
  name_y: number;
  reg_y: number;
  signatory: string;
}
export interface CertData {
  id: string;
  name: string;
  registerNo: string;
  college?: string;
  type: string;
  event: { title: string; date: string };
  template: CertTemplate | null;
}

type Pdf = import('pdf-lib').PDFDocument;
type Page = import('pdf-lib').PDFPage;

/** Draws the university logo at the left and the club logo at the right, both straight on the paper. */
async function drawLogos(doc: Pdf, page: Page, left: number, right: number, top: number) {
  const load = async (path: string) => {
    try {
      const res = await fetch(path);
      return res.ok ? await doc.embedPng(await res.arrayBuffer()) : null;
    } catch {
      return null;
    }
  };
  const [university, club] = await Promise.all([load('/ramaiah-logo.png'), load('/ai-club-mark-on-light.png')]);
  if (university) {
    const h = 46;
    page.drawImage(university, { x: left, y: top - h - 7, width: (university.width / university.height) * h, height: h });
  }
  if (club) {
    const h = 62;
    const w = (club.width / club.height) * h;
    page.drawImage(club, { x: right - w - 4, y: top - h - 4, width: w, height: h });
  }
}

/** Built in the visitor's browser, so the server never has to render PDFs. */
export async function certificatePdf(c: CertData, verifyUrl: string): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const page = doc.addPage([842, 595]);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const t = c.template;
  const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const ink = hex(t?.ink || '#14161c');
  const accent = hex('#3b82f6');
  // The built-in PDF fonts cover Latin letters only.
  const safe = (s: string) => s.replace(/[^\x20-\x7e -ÿ]/g, '?');

  const centre = (text: string, yPct: number, size: number, font = regular, color = ink) => {
    const value = safe(text);
    let s = size;
    while (s > 9 && font.widthOfTextAtSize(value, s) > 700) s -= 1;
    page.drawText(value, { x: (842 - font.widthOfTextAtSize(value, s)) / 2, y: 595 * (1 - yPct / 100), size: s, font, color });
  };

  const typeLabel = c.type.charAt(0).toUpperCase() + c.type.slice(1);
  if (t?.background) {
    const bytes = Uint8Array.from(atob(t.background.split(',')[1]), (ch) => ch.charCodeAt(0));
    const image = t.background.startsWith('data:image/png') ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    page.drawImage(image, { x: 0, y: 0, width: 842, height: 595 });
    centre(c.name, t.name_y, 36, bold);
    centre(`Registration number: ${c.registerNo}`, t.reg_y, 14);
  } else {
    page.drawRectangle({ x: 34, y: 20, width: 788, height: 541, color: accent });
    page.drawRectangle({ x: 20, y: 34, width: 788, height: 541, color: rgb(1, 1, 1), borderColor: ink, borderWidth: 1 });
    await drawLogos(doc, page, 44, 786, 555);
    centre('RUAS AI CLUB', 19, 12, bold, accent);
    centre(`Certificate of ${typeLabel}`, 28, 34, bold);
    centre('This is to certify that', 37, 13);
    centre(c.name, t?.name_y ?? 48, 36, bold);
    centre(`Registration number: ${c.registerNo}`, t?.reg_y ?? 56, 14);
    centre(`${c.type === 'participation' ? 'participated in' : `is recognised as ${c.type} at`} ${c.event.title}`, 65, 15);
    centre(`held on ${c.event.date}`, 70, 13);
    if (c.college) centre(c.college, (t?.reg_y ?? 56) + 4, 11);
    if (t?.signatory) page.drawText(safe(t.signatory), { x: 60, y: 92, size: 12, font: bold, color: ink });
  }
  const qr = await doc.embedPng(await QRCode.toDataURL(verifyUrl, { margin: 1, width: 300 }));
  page.drawImage(qr, { x: 842 - 60 - 76, y: 62, width: 76, height: 76 });
  page.drawText(`Verify: ${c.id}`, { x: 842 - 60 - 112, y: 50, size: 8, font: regular, color: ink });
  const out = await doc.save();
  return new Blob([out as BlobPart], { type: 'application/pdf' });
}

export interface Letter {
  id: string;
  name: string;
  registerNo: string;
  department: string;
  year: string;
  college: string;
  approvedBy: string;
  approvedAt: number;
  signature: string;
  event: { title: string; date: string; time: string; venue: string };
}

/** Attendance letter for a student's department, carrying the approving faculty member's signature if saved. */
export async function attendanceLetterPdf(l: Letter, verifyUrl: string): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const ink = rgb(0.08, 0.09, 0.11);
  const accent = rgb(0.23, 0.51, 0.96);
  const safe = (s: string) => s.replace(/[^\x20-\x7e\u00a0-\u00ff]/g, '?');
  let y = 780;
  const write = (text: string, size = 11, font = regular, color = ink, gap = 6) => {
    let line = '';
    const flush = () => {
      page.drawText(line, { x: 60, y, size, font, color });
      y -= size + gap;
      line = '';
    };
    for (const word of safe(text).split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.widthOfTextAtSize(next, size) > 475) {
        flush();
        line = word;
      } else line = next;
    }
    flush();
  };
  await drawLogos(doc, page, 60, 535, 810);
  y = 718;
  write('M S Ramaiah University of Applied Sciences', 15, bold);
  write('RUAS AI Club', 11, bold, accent);
  page.drawRectangle({ x: 60, y: y - 2, width: 475, height: 2, color: accent });
  y -= 44;
  write(`Date: ${new Date(l.approvedAt).toLocaleDateString('en-IN')}`);
  write(`Letter ID: ${l.id}`);
  y -= 24;
  write('Request to grant attendance', 16, bold);
  y -= 14;
  write(`This is to certify that ${l.name}, registration number ${l.registerNo}, ${l.department}, ${l.year}, attended the following event organised by the RUAS AI Club.`, 12, regular, ink, 8);
  y -= 12;
  write(`Event: ${l.event.title}`, 12, bold);
  write(`Date and time: ${l.event.date}, ${l.event.time}`, 12);
  write(`Venue: ${l.event.venue}`, 12);
  y -= 12;
  write('Kindly consider granting attendance for the classes missed on this account.', 12, regular, ink, 8);
  y = 250;
  if (l.signature) {
    const bytes = Uint8Array.from(atob(l.signature.split(',')[1]), (c) => c.charCodeAt(0));
    const image = l.signature.startsWith('data:image/png') ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    const scale = Math.min(160 / image.width, 60 / image.height);
    page.drawImage(image, { x: 60, y: y + 4, width: image.width * scale, height: image.height * scale });
  }
  y -= 6;
  write(l.approvedBy, 12, bold);
  write('Faculty, approved through the RUAS AI Club portal', 10);
  const qr = await doc.embedPng(await QRCode.toDataURL(verifyUrl, { margin: 1, width: 300 }));
  page.drawImage(qr, { x: 440, y: 110, width: 90, height: 90 });
  page.drawText('Scan to verify this letter', { x: 430, y: 96, size: 8, font: regular, color: ink });
  const out = await doc.save();
  return new Blob([out as BlobPart], { type: 'application/pdf' });
}
