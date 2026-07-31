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
    if (await page.getByRole("dialog").count()) return;
    await page.getByRole("button", { name: "Draw next" }).click();
  }

  throw new Error("Could not complete the first Bingo row");
};

test("Bingo celebration plays once per round and is ready for the next round", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  const failedResponses: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("response", (response) => {
    if (response.status() >= 400) failedResponses.push(response.url());
  });
  await page.addInitScript(() => {
    let calls = 0;
    const originalPlay = HTMLMediaElement.prototype.play;
    Object.defineProperty(window, "__bingoCelebrationPlayCalls", {
      get: () => calls,
    });
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes("bingo_mixed_adults")) calls += 1;
      return Promise.resolve();
    };
    window.addEventListener("beforeunload", () => {
      HTMLMediaElement.prototype.play = originalPlay;
    });
  });

  await page.goto("/");
  await page.getByLabel("Board size").selectOption("3");
  await page.getByRole("button", { name: "Start game" }).click();
  await completeFirstRow(page);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__bingoCelebrationPlayCalls))
    .toBe(1);

  await page.getByRole("button", { name: "Continue game" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Resume" }).click();
  await expect
    .poll(() => page.evaluate(() => window.__bingoCelebrationPlayCalls))
    .toBe(1);

  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Start game" }).click();
  await completeFirstRow(page);
  await expect
    .poll(() => page.evaluate(() => window.__bingoCelebrationPlayCalls))
    .toBe(2);

  expect(consoleErrors).not.toContainEqual(
    expect.stringMatching(/NotSupportedError|NotAllowedError|Unhandled/),
  );
  expect(failedResponses.filter((url) => url.includes("/audio/"))).toEqual([]);
});

test("disabled sound never starts the Bingo celebration", async ({ page }) => {
  await page.addInitScript(() => {
    let calls = 0;
    Object.defineProperty(window, "__bingoCelebrationPlayCalls", {
      get: () => calls,
    });
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes("bingo_mixed_adults")) calls += 1;
      return Promise.resolve();
    };
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Sound: ON" }).click();
  await page.getByLabel("Board size").selectOption("3");
  await page.getByRole("button", { name: "Start game" }).click();
  await completeFirstRow(page);
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.__bingoCelebrationPlayCalls))
    .toBe(0);
});

declare global {
  interface Window {
    __bingoCelebrationPlayCalls: number;
  }
}
