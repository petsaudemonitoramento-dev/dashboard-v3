import { describe, expect, it } from "vitest";
import { competencyError, currentCompetency, isHistoricalCompetency, resolvePrivateNotesPeriod, validReportPeriod } from "@/lib/siaps/competency-dates";
const now = new Date("2026-12-01T12:00:00Z");
describe("limites de competência", () => {
  it("rejeita meses anteriores a 2016, futuros e inválidos", () => {
    for (const value of ["2006-01-01", "2015-12-01", "2027-01-01", "2026-13-01", "2026-02-30", ""]) expect(competencyError(value, now)).not.toBeNull();
    for (const value of ["2016-01-01", "2023-03-01", "2026-12-01"]) expect(competencyError(value, now)).toBeNull();
  });
  it("exige confirmação apenas depois de 24 meses", () => {
    expect(isHistoricalCompetency("2024-12-01", now)).toBe(false);
    expect(isHistoricalCompetency("2024-11-01", now)).toBe(true);
  });
  it("verifica intervalo e virada de mês no fuso de Brasília", () => {
    expect(validReportPeriod("2026-12", "2026-11", now)).toBe(false);
    expect(validReportPeriod("2006-01", "2026-11", now)).toBe(false);
    expect(validReportPeriod("2023-01", "2026-12", now)).toBe(true);
    expect(currentCompetency(new Date("2026-12-01T01:00:00Z"))).toBe("2026-11-01");
  });
});

describe("período das anotações privadas", () => {
  it("permite anotar sem importações, usando o mês civil atual", () => {
    expect(resolvePrivateNotesPeriod("", "", now)).toEqual({ start: "2026-12", end: "2026-12", isFallback: true });
    expect(resolvePrivateNotesPeriod("", "", new Date("2026-12-01T01:00:00Z"))).toEqual({ start: "2026-11", end: "2026-11", isFallback: true });
  });
  it("mantém o período válido selecionado e não altera a regra do relatório", () => {
    expect(resolvePrivateNotesPeriod("2026-01", "2026-07", now)).toEqual({ start: "2026-01", end: "2026-07", isFallback: false });
    expect(validReportPeriod("", "", now)).toBe(false);
  });
});
