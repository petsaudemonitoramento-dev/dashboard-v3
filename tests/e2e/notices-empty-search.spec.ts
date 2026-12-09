import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";

test("notificações: link do histórico navega e encerra o carregamento", async ({ page }) => {
  await signIn(page, "gestao");
  const bell = page.getByRole("button", { name: /Notificações:/ });
  await bell.click();
  const panel = page.getByRole("region", { name: "Notificações" });
  await expect(panel).toBeVisible();
  await panel.getByRole("link", { name: /Ver histórico de importações/ }).click();
  await expect(page).toHaveURL(/\/sistema\/importar(?:\?.*)?$/);
  await expect(bell).toHaveAttribute("aria-busy", "false");
  await expect(panel).toHaveCount(0);
  await expect(page.getByText("Carregando informações da notificação…")).toHaveCount(0);
});

test("UBS e equipes: informa buscas sem resultado", async ({ page }) => {
  await signIn(page, "gestao");
  await page.goto("/sistema/gestao/ubs-equipes?busca=__sem_resultados_e2e_39__");
  await expect(page.getByText("Nenhuma UBS encontrada para os filtros selecionados.", { exact: true })).toBeVisible();
  await expect(page.getByText("Nenhuma equipe encontrada para os filtros selecionados.", { exact: true })).toBeVisible();
});
