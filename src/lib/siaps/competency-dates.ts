// Competências mensais no calendário civil de Brasília, não no fuso do servidor.
export const MIN_COMPETENCY = "2016-01-01";
export function currentCompetency(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" }).formatToParts(now);
  return `${parts.find(p => p.type === "year")?.value}-${parts.find(p => p.type === "month")?.value}-01`;
}
export function competencyError(value: string, now = new Date()): string | null {
  if (!/^20\d{2}-(0[1-9]|1[0-2])-01$/.test(value)) return "Informe uma competência válida.";
  if (value < MIN_COMPETENCY) return "A competência mínima suportada é janeiro de 2016.";
  if (value > currentCompetency(now)) return "Não é possível utilizar competências futuras.";
  return null;
}
export function isHistoricalCompetency(value: string, now = new Date()): boolean {
  if (competencyError(value, now)) return false;
  const ordinal = (v: string) => Number(v.slice(0, 4)) * 12 + Number(v.slice(5, 7));
  return ordinal(currentCompetency(now)) - ordinal(value) > 24;
}
export function validReportPeriod(start: string, end: string, now = new Date()): boolean {
  return !competencyError(`${start}-01`, now) && !competencyError(`${end}-01`, now) && start <= end;
}

// O diário continua disponível mesmo antes da primeira importação.
export function resolvePrivateNotesPeriod(start: string, end: string, now = new Date()) {
  if (validReportPeriod(start, end, now)) return { start, end, isFallback: false };
  const month = currentCompetency(now).slice(0, 7);
  return { start: month, end: month, isFallback: true };
}
