import { expect, test, type Page } from "@playwright/test";

const completeFirstRow = async (page: Page) => {
  const board = page.locator('[aria-label="Bingo board"] button');
  const targets = await board.evaluateAll((cells) =>
    cells.slice(0, 3).map((cell) => cell.textContent?.toUpperCase()),
  );

  for (let attempt = 0; attempt < 26; attempt += 1) {
    const current = (
      await page.locator("aside strong").innerText()
    ).toUpperCase();
    const index = targets.indexOf(current);
    if (index >= 0) await board.nth(index).click();
    const cinematic = page.locator("[data-bingo-cinematic]");
    if (await cinematic.count()) {
      await expect(cinematic).toHaveAttribute("data-phase", "reveal");
      await cinematic.click();
      return;
    }
    await page.getByRole("button", { name: "Draw next" }).click();
  }

  throw new Error("Could not complete the first Bingo row");
};

const startPerfectRound = async (page: Page) => {
  await page.getByRole("button", { name: "Start game" }).click();
  await completeFirstRow(page);
};

const completeRow = async (page: Page, row: number) => {
  const board = page.locator('[aria-label="Bingo board"] button');
  const targets = await board.evaluateAll((cells, targetRow) =>
    cells
      .slice(targetRow * 3, targetRow * 3 + 3)
      .map((cell) => cell.textContent),
    row,
  );

  for (let attempt = 0; attempt < 26; attempt += 1) {
    const current = await page.locator("aside strong").innerText();
    const index = targets.indexOf(current);
    if (index >= 0) await board.nth(row * 3 + index).click();
    const cinematic = page.locator("[data-bingo-cinematic]");
    if (await cinematic.count()) {
      await expect(cinematic).toHaveAttribute("data-phase", "reveal");
      await cinematic.click();
      return;
    }
    await page.getByRole("button", { name: "Draw next" }).click();
  }

  throw new Error(`Could not complete Bingo row ${row}`);
};

test("Bingo dialog returns to settings through the game settings cleanup", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Board size").selectOption("3");
  await startPerfectRound(page);

  await page.getByRole("button", { name: "Return to settings" }).click();

  await expect(page.getByLabel("Game setup")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator('[aria-label="Bingo board"]')).toHaveCount(0);
});

test("three flawless new games show one random Easter egg", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Board size").selectOption("3");

  await startPerfectRound(page);
  await expect(page.locator("[data-easter-egg]")).toHaveCount(0);
  await page.getByRole("button", { name: "Play again" }).click();

  await completeFirstRow(page);
  await expect(page.locator("[data-easter-egg]")).toHaveCount(0);
  await page.getByRole("button", { name: "Play again" }).click();

  await completeFirstRow(page);
  await expect(page.locator("[data-easter-egg]")).toHaveCount(1);
  await expect(page.locator("[data-easter-egg]")).toHaveAttribute(
    "data-easter-egg",
    /rocket|balloons|mole/,
  );
  await expect(page.locator("[data-easter-egg]")).toHaveAttribute(
    "data-locale",
    "en",
  );
  await page.waitForTimeout(5000);
  await expect(page.locator("[data-easter-egg]")).toBeVisible();
});

test("three flawless new lines after Continue show one random Easter egg", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Board size").selectOption("3");
  await page.getByRole("button", { name: "Start game" }).click();

  await completeRow(page, 0);
  await expect(page.locator("[data-easter-egg]")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue game" }).click();

  await completeRow(page, 1);
  await expect(page.locator("[data-easter-egg]")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue game" }).click();

  await completeRow(page, 2);
  await expect(page.locator("[data-easter-egg]")).toHaveCount(1);
});

test("a wrong click resets the streak before three later flawless Bingos", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Board size").selectOption("3");
  await page.getByRole("button", { name: "Start game" }).click();
  const board = page.locator('[aria-label="Bingo board"] button');
  const current = await page.locator("aside strong").innerText();
  const wrongIndex = await board.evaluateAll(
    (cells, letter) =>
      cells.findIndex(
        (cell) => cell.textContent?.toUpperCase() !== letter.toUpperCase(),
      ),
    current,
  );
  await board.nth(wrongIndex).click();
  await completeFirstRow(page);
  await page.getByRole("button", { name: "Play again" }).click();

  await completeFirstRow(page);
  await page.getByRole("button", { name: "Play again" }).click();

  await completeFirstRow(page);
  await expect(page.locator("[data-easter-egg]")).toHaveCount(0);

  await page.getByRole("button", { name: "Play again" }).click();
  await completeFirstRow(page);
  await expect(page.locator("[data-easter-egg]")).toHaveCount(1);
});
