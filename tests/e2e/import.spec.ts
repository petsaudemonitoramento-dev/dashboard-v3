import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";
import { invalidWorkbook, validWorkbook } from "./support/workbook";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

test.beforeEach(async ({ page }) => {
  await signIn(page, "gestao");
  await page.goto("/sistema/importar");
});

test("recusa planilha sem cabeçalho inequívoco", async ({ page }) => {
  await page.locator('input[type="file"]').setInputFiles({
    name: "e2e-invalid-import.xlsx",
    mimeType: XLSX_MIME,
    buffer: invalidWorkbook(),
  });
  await expect(page.getByText("Erros que impedem a importação", { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Cabeçalho C3 com CNES e INE não encontrado em nenhuma aba.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Analisar duplicidades e permissões" })).toBeDisabled();
});

test("exibe prévia e só publica novas equipes depois de autorização", async ({ page }) => {
  await page.route("**/api/importacoes", async route => {
    const body = route.request().postDataJSON() as { mode: string };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body.mode === "check"
        ? { preview: { previewId: "11111111-1111-4111-8111-111111111111",
            new: 1, identical: 0, conflicts: 0, unauthorized: 0, details: [] } }
        : { status: "publicado", added: 1, unchanged: 0 }),
    });
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "e2e-valid-import.xlsx", mimeType: XLSX_MIME, buffer: validWorkbook(),
  });

  await expect(page.getByText("E2E UBS Importada", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Analisar duplicidades e permissões" }).click();
  await expect(page.getByText("Prévia antes da publicação")).toBeVisible();
  await page.getByRole("button", { name: "Confirmar inclusão segura" }).click();
  await expect(page.getByText(/Conciliação publicada: 1 novas equipes/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Importação finalizada" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Analisar duplicidades e permissões" })).toHaveCount(0);
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Realizar nova importação" }).click();
  await expect(page.locator('input[type="file"]')).toBeAttached();
  await expect(page.getByText("Importação finalizada")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Confirmar inclusão segura" })).toHaveCount(0);
  // The same file can be selected again for a fresh analysis; no stale token.
  await page.locator('input[type="file"]').setInputFiles({
    name: "e2e-valid-import.xlsx", mimeType: XLSX_MIME, buffer: validWorkbook(),
  });
  await expect(page.getByRole("button", { name: "Analisar duplicidades e permissões" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Confirmar inclusão segura" })).toHaveCount(0);
});

test("bloqueia publicação de equipes com conflito e fora do escopo", async ({ page }) => {
  await page.route("**/api/importacoes", async route => {
    await route.fulfill({
      status: 200, contentType: "application/json",
      body: JSON.stringify({ preview: { previewId: "22222222-2222-4222-8222-222222222222",
        new: 1, identical: 1, conflicts: 1, unauthorized: 1,
        details: [{ fileRow: 3, ine: "1234567890", cnes: "1234567", status: "conflito" }] } }),
    });
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "e2e-conflict-import.xlsx", mimeType: XLSX_MIME, buffer: validWorkbook(),
  });
  await page.getByRole("button", { name: "Analisar duplicidades e permissões" }).click();
  await expect(page.getByText("Publicação bloqueada por segurança.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Confirmar inclusão segura" })).toBeDisabled();
});


test("bloqueia competência anterior ao limite e competência futura", async ({ page }) => {
  for (const [competency, message] of [
    ["01/2006", "A competência mínima suportada é janeiro de 2016."],
    ["12/2098", "Não é possível utilizar competências futuras."],
  ]) {
    await page.locator('input[type="file"]').setInputFiles({
      name: "e2e-invalid-competency.xlsx", mimeType: XLSX_MIME, buffer: validWorkbook(competency),
    });
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Analisar duplicidades e permissões" })).toBeDisabled();
  }
});

test("permite competência histórica somente após confirmação explícita", async ({ page }) => {
  await page.route("**/api/importacoes", async route => {
    const body = route.request().postDataJSON() as { mode: string; historicalConfirmed?: boolean };
    if (body.mode === "publish") expect(body.historicalConfirmed).toBe(true);
    await route.fulfill({ status: 200, contentType: "application/json",
      body: JSON.stringify(body.mode === "check"
        ? { preview: { previewId: "11111111-1111-4111-8111-111111111111", new: 1, identical: 0, conflicts: 0, unauthorized: 0, details: [] } }
        : { status: "publicado", added: 1, unchanged: 0 }) });
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "e2e-historical.xlsx", mimeType: XLSX_MIME, buffer: validWorkbook("03/2023"),
  });
  await expect(page.getByText("Importação de dados históricos", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Analisar duplicidades e permissões" }).click();
  const publish = page.getByRole("button", { name: "Confirmar inclusão segura" });
  await expect(publish).toBeDisabled();
  await page.getByRole("checkbox", { name: "Confirmo a competência histórica." }).check();
  await expect(publish).toBeEnabled();
  await publish.click();
  await expect(page.getByRole("heading", { name: "Importação finalizada" })).toBeVisible();
});
