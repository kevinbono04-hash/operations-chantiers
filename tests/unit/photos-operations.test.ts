import { describe, expect, it } from "vitest";
import { datePriseDeVue, heureParisVersUtc, lireDateExif } from "@/lib/exif";

// Fabrique un JPEG minimal avec un bloc EXIF (DateTimeOriginal, décalage facultatif).
function jpegExif(date: string, { petitBoutiste = true, decalage }: { petitBoutiste?: boolean; decalage?: string } = {}): ArrayBuffer {
  const le = petitBoutiste;
  const tiff: number[] = [];
  const u16 = (v: number) => (le ? [v & 0xff, v >> 8] : [v >> 8, v & 0xff]);
  const u32 = (v: number) => (le ? [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, v >>> 24] : [v >>> 24, (v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff]);
  const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0)).concat(0);
  const nExif = decalage ? 2 : 1;
  const ifd0 = 8;
  const exifIfd = ifd0 + 2 + 12 + 4;
  const donnees = exifIfd + 2 + nExif * 12 + 4;
  tiff.push(...(le ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(ifd0));
  tiff.push(...u16(1), ...u16(0x8769), ...u16(4), ...u32(1), ...u32(exifIfd), ...u32(0));
  tiff.push(...u16(nExif), ...u16(0x9003), ...u16(2), ...u32(20), ...u32(donnees));
  if (decalage) tiff.push(...u16(0x9011), ...u16(2), ...u32(7), ...u32(donnees + 20));
  tiff.push(...u32(0), ...ascii(date));
  if (decalage) tiff.push(...ascii(decalage));
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const octets = [0xff, 0xd8, 0xff, 0xe1, (app1.length + 2) >> 8, (app1.length + 2) & 0xff, ...app1, 0xff, 0xd9];
  return new Uint8Array(octets).buffer;
}

const MAINTENANT = new Date("2026-12-09T12:00:00Z");

describe("date de prise de vue (EXIF)", () => {
  it("lit la date d'origine, en heure de Paris (hiver et été)", () => {
    expect(datePriseDeVue(jpegExif("2026:12:01 08:00:00"), MAINTENANT)).toBe("2026-12-01T07:00:00.000Z");
    expect(datePriseDeVue(jpegExif("2026:07:15 14:30:00", { petitBoutiste: false }), MAINTENANT)).toBe("2026-07-15T12:30:00.000Z");
  });

  it("respecte le décalage horaire enregistré par le téléphone", () => {
    expect(datePriseDeVue(jpegExif("2026:11:20 10:00:00", { decalage: "-05:00" }), MAINTENANT)).toBe("2026-11-20T15:00:00.000Z");
  });

  it("renvoie null sans EXIF, sur un fichier illisible ou une date dans le futur", () => {
    expect(datePriseDeVue(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer, MAINTENANT)).toBeNull();
    expect(datePriseDeVue(new Uint8Array([1, 2, 3]).buffer, MAINTENANT)).toBeNull();
    expect(datePriseDeVue(jpegExif("2027:06:01 10:00:00"), MAINTENANT)).toBeNull();
    expect(datePriseDeVue(jpegExif("0000:00:00 00:00:00"), MAINTENANT)).toBeNull();
  });

  it("gère le changement d'heure et les textes mal formés", () => {
    expect(heureParisVersUtc(2026, 3, 29, 3, 30, 0).toISOString()).toBe("2026-03-29T01:30:00.000Z");
    expect(heureParisVersUtc(2026, 10, 25, 12, 0, 0).toISOString()).toBe("2026-10-25T11:00:00.000Z");
    expect(lireDateExif("pas une date")).toBeNull();
    expect(lireDateExif("2026:13:01 10:00:00")).toBeNull();
  });
});
