import { afterEach, describe, expect, it } from "vitest";
import {
  adToBs,
  bsToAd,
  daysInBsMonth,
  formatAdDate,
  formatAdWithBs,
  formatKathmanduDateTime,
  isoToKathmanduInput,
  kathmanduDateOf,
  kathmanduInputToIso,
  parseIsoDate,
  todayInKathmandu,
} from "@/lib/nepali-date";

// Verified AD/BS pairs (month is 1-based).
const PAIRS: [string, number, number, number, string][] = [
  ["2026-12-12", 2083, 8, 26, "26 Mangsir 2083"],
  ["2026-12-15", 2083, 8, 29, "29 Mangsir 2083"],
  ["2026-07-17", 2083, 4, 1, "01 Shrawan 2083"],
  ["2027-04-14", 2084, 1, 1, "01 Baisakh 2084"],
];

const originalTz = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalTz;
});

describe("adToBs", () => {
  it.each(PAIRS)("%s is %s", (ad, year, month, day, label) => {
    expect(adToBs(ad)).toEqual({ year, month, day, label });
  });

  it("rejects malformed and impossible dates", () => {
    expect(adToBs("2026-02-30")).toBeNull();
    expect(adToBs("12/12/2026")).toBeNull();
    expect(adToBs("")).toBeNull();
  });
});

describe("bsToAd", () => {
  it.each(PAIRS)("%s comes back from BS", (ad, year, month, day) => {
    expect(bsToAd(year, month, day)).toBe(ad);
  });

  it("rejects a day past the end of the month instead of rolling over", () => {
    expect(daysInBsMonth(2083, 8)).toBe(29);
    expect(bsToAd(2083, 8, 30)).toBeNull();
    expect(bsToAd(2083, 8, 0)).toBeNull();
    expect(bsToAd(2083, 13, 1)).toBeNull();
  });

  it("round-trips every day of BS 2083", () => {
    for (let month = 1; month <= 12; month += 1) {
      for (let day = 1; day <= daysInBsMonth(2083, month); day += 1) {
        const ad = bsToAd(2083, month, day);
        expect(ad).not.toBeNull();
        expect(adToBs(ad as string)).toMatchObject({ year: 2083, month, day });
      }
    }
  });

  it("round-trips AD dates across a whole year", () => {
    const start = Date.UTC(2026, 0, 1);
    for (let i = 0; i < 366; i += 1) {
      const date = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
      const bs = adToBs(date);
      expect(bs).not.toBeNull();
      expect(bsToAd(bs!.year, bs!.month, bs!.day)).toBe(date);
    }
  });
});

describe("daysInBsMonth", () => {
  it("reads the month lengths of BS 2083", () => {
    expect(
      Array.from({ length: 12 }, (_, index) => daysInBsMonth(2083, index + 1)),
    ).toEqual([31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30]);
  });

  it("returns 0 outside the supported range", () => {
    expect(daysInBsMonth(1999, 1)).toBe(0);
    expect(daysInBsMonth(2091, 1)).toBe(0);
    expect(daysInBsMonth(2083, 0)).toBe(0);
  });
});

describe("no time zone drift", () => {
  it.each(["America/Los_Angeles", "Pacific/Kiritimati", "UTC", "Asia/Kathmandu"])(
    "gives the same answers in %s",
    (zone) => {
      process.env.TZ = zone;
      for (const [ad, year, month, day] of PAIRS) {
        expect(adToBs(ad)).toMatchObject({ year, month, day });
        expect(bsToAd(year, month, day)).toBe(ad);
        expect(formatAdDate(ad)).toBe(formatAdDate(ad));
      }
      expect(formatAdDate("2026-12-01")).toBe("01 Dec 2026");
      expect(kathmanduDateOf("2026-12-11T18:20:00Z")).toBe("2026-12-12");
    },
  );
});

describe("formatting", () => {
  it("formats AD dates as day, short month, year", () => {
    expect(formatAdDate("2026-12-12")).toBe("12 Dec 2026");
    expect(formatAdDate("2027-01-05")).toBe("05 Jan 2027");
  });

  it("adds the BS date", () => {
    expect(formatAdWithBs("2026-12-12")).toBe("12 Dec 2026 (26 Mangsir 2083 BS)");
  });

  it("parses only real calendar dates", () => {
    expect(parseIsoDate("2026-12-12")).toEqual({ year: 2026, month: 12, day: 12 });
    expect(parseIsoDate("2026-13-01")).toBeNull();
  });
});

describe("Asia/Kathmandu time", () => {
  it("gives today's Kathmandu date, which can be ahead of UTC", () => {
    expect(todayInKathmandu(new Date("2026-12-11T18:14:59Z"))).toBe("2026-12-11");
    expect(todayInKathmandu(new Date("2026-12-11T18:15:00Z"))).toBe("2026-12-12");
  });

  it("converts between ISO instants and Kathmandu input values", () => {
    expect(isoToKathmanduInput("2026-12-13T04:45:00.000Z")).toBe("2026-12-13T10:30");
    expect(kathmanduInputToIso("2026-12-13T10:30")).toBe(
      "2026-12-13T10:30:00+05:45",
    );
    expect(new Date(kathmanduInputToIso("2026-12-13T10:30")!).toISOString()).toBe(
      "2026-12-13T04:45:00.000Z",
    );
    expect(kathmanduInputToIso("2026-02-30T10:30")).toBeNull();
    expect(isoToKathmanduInput(null)).toBe("");
  });

  it("formats instants in Kathmandu time regardless of the browser zone", () => {
    process.env.TZ = "America/New_York";
    expect(formatKathmanduDateTime("2026-12-13T04:45:00.000Z")).toBe(
      "13 Dec 2026, 10:30 AM",
    );
    expect(formatKathmanduDateTime("2026-12-12T18:15:00.000Z")).toBe(
      "13 Dec 2026, 12:00 AM",
    );
  });
});
