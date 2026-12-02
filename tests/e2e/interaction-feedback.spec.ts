import { expect, test } from "@playwright/test";
import { signIn } from "./support/auth";

test("feedback global não intercepta ativação e respeita controles desativados", async ({ page }) => {
  await signIn(page, "gestao");
  await page.goto("/sistema/gestao");
  const more = page.getByRole("button", { name: /^(Mais|Menos) filtros$/ });
  await expect(more).toBeVisible();
  const ack = await more.evaluate(button => {
    (button as HTMLButtonElement).click();
    return button.dataset.pressFeedback;
  });
  expect(ack).toBe("true");
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('select[name="ubs"]')).toBeVisible();
  await expect(more).not.toHaveAttribute("data-press-feedback", "true");
  await more.focus();
  await expect(more).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator('select[name="ubs"]')).not.toBeVisible();
  await expect(more).not.toHaveAttribute("data-press-feedback", "true");
  const disabled = await more.evaluate(button => {
    const control = button as HTMLButtonElement;
    control.disabled = true;
    try {
      control.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      return control.dataset.pressFeedback;
    } finally {
      control.disabled = false;
    }
  });
  expect(disabled).toBeUndefined();
});

test("links recebem feedback sem bloquear navegação", async ({ page }) => {
  await signIn(page, "gestao");
  await page.goto("/sistema/gestao");
  const link = page.getByRole("link", { name: "Importar SIAPS", exact: true });
  await expect(link).toBeVisible();
  const ack = await link.evaluate(element => {
    (element as HTMLAnchorElement).click();
    return element.dataset.pressFeedback;
  });
  expect(ack).toBe("true");
  await expect(page).toHaveURL(/\/sistema\/importar/);
});
