import { expect, test } from "@playwright/test";

test("motion intensity applies visibly distinct letter and ambient effects", async ({
  page,
}) => {
  await page.goto("/");
  const animation = page.getByLabel("Animation");

  await animation.selectOption("low");
  await page.getByRole("button", { name: "Start game" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "low");
  await expect(page.locator("aside strong")).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(page.locator('[class*="canvas"]')).toHaveCSS("display", "none");

  await page.getByRole("button", { name: "Settings" }).click();
  await animation.selectOption("balanced");
  await page.getByRole("button", { name: "Start game" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "balanced");
  await expect
    .poll(() =>
      page
        .locator("aside strong")
        .evaluate((element) => getComputedStyle(element).animationName),
    )
    .toContain("letter-enter");

  await page.getByRole("button", { name: "Settings" }).click();
  await animation.selectOption("high");
  await page.getByRole("button", { name: "Start game" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "high");
  await expect
    .poll(() =>
      page
        .locator("aside strong")
        .evaluate((element) => getComputedStyle(element).animationName),
    )
    .toContain("letter-spotlight");
  await expect
    .poll(() =>
      page
        .locator('[class*="canvas"]')
        .evaluate((element) => getComputedStyle(element).animationName),
    )
    .toContain("ambient-drift");
});

test("starting a game shows the first board letter before it enters history", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start game" }).click();

  await expect(page.locator("aside strong")).toHaveText(/[A-Z]/);
  await expect(page.getByText("Drawn").locator("..").locator("div")).toHaveText(
    "-",
  );
  await expect(page.getByText("Remaining")).toHaveCount(0);
});

test("the next draw moves the previous current letter into history", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start game" }).click();
  const first = await page.locator("aside strong").innerText();
  await page.getByRole("button", { name: "Draw next" }).click();

  await expect(page.getByText("Drawn").locator("..").locator("div")).toHaveText(
    first,
  );
  await expect(page.locator("aside strong")).not.toHaveText(first);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Draw next" })).toBeDisabled();
  await expect(page.getByText("Drawn").locator("..").locator("div")).toHaveText(
    first,
  );
});

test("automatic mode starts its countdown after the first draw", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Auto draw").check();
  await page.getByLabel("Interval").selectOption("4");
  await page.getByRole("button", { name: "Start game" }).click();

  await expect(page.locator("aside strong")).toHaveText(/[A-Z]/);
  await expect(page.locator("em")).toHaveText("4s");
  await expect(page.locator("em")).toHaveText("3s");
  await expect(page.getByText("Drawn").locator("..").locator("div")).toHaveText(
    /^[A-Z]$/,
  );
});

test("pausing automatic mode preserves the current letter until it is resumed", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Auto draw").check();
  await page.getByLabel("Interval").selectOption("4");
  await page.getByRole("button", { name: "Start game" }).click();
  const first = await page.locator("aside strong").innerText();

  await page.getByRole("button", { name: "Pause" }).click();
  await page.waitForTimeout(4500);
  await expect(page.locator("aside strong")).toHaveText(first);
  await expect(page.getByText("Drawn").locator("..").locator("div")).toHaveText(
    "-",
  );

  await page.getByRole("button", { name: "Resume" }).click();
  await expect(page.getByText("Drawn").locator("..").locator("div")).toHaveText(
    first,
    { timeout: 5500 },
  );
});

test("rapid consecutive draw requests coalesce into one draw", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Start game" }).click();

  await page.getByRole("button", { name: "Draw next" }).evaluate((button) => {
    for (let index = 0; index < 10; index += 1)
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  const drawn = (
    await page.getByText("Drawn").locator("..").locator("div").innerText()
  ).split(" / ");
  expect(drawn).toHaveLength(1);
  expect(new Set(drawn).size).toBe(drawn.length);
});

test("every drawn letter remains selectable until Bingo", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Board size").selectOption("3");
  await page.getByRole("button", { name: "Start game" }).click();
  const board = page.locator('[aria-label="Bingo board"] button');

  for (let step = 0; step < 9; step += 1) {
    const current = await page.locator("aside strong").innerText();
    const matchingIndex = await board.evaluateAll(
      (cells, letter) =>
        cells.findIndex(
          (cell) =>
            cell.getAttribute("aria-pressed") === "false" &&
            cell.textContent?.toUpperCase() === letter.toUpperCase(),
        ),
      current,
    );
    expect(matchingIndex).toBeGreaterThanOrEqual(0);
    await board.nth(matchingIndex).click();
    const cinematic = page.locator("[data-bingo-cinematic]");
    if (await cinematic.count()) {
      await expect(cinematic).toHaveAttribute("data-phase", "reveal");
      await cinematic.click();
      return;
    }
    await expect(page.getByRole("button", { name: "Draw next" })).toBeEnabled();
    await page.getByRole("button", { name: "Draw next" }).click();
  }

  throw new Error(
    "Bingo should complete before selectable board candidates run out",
  );
});

test("5x5 settings persist and voice can change", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Board size").selectOption("5");
  await page.getByLabel("Voice").selectOption("male");
  await page.reload();
  await expect(page.getByLabel("Board size")).toHaveValue("5");
  await expect(page.getByLabel("Voice")).toHaveValue("male");
  await page.getByRole("button", { name: "Start game" }).click();
  await expect(page.locator('[aria-label="Bingo board"] button')).toHaveCount(
    25,
  );
  await page.getByRole("button", { name: "Draw next" }).click();
  await expect(page.getByText("Drawn").locator("..")).toContainText(/[A-Z]/);
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
});

test("mixed-case board matches the same letter regardless of case and visibly marks it", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Letter style").selectOption("mixed");
  await page.getByLabel("Board size").selectOption("5");
  await page.getByRole("button", { name: "Start game" }).click();

  const board = page.locator('[aria-label="Bingo board"] button');
  for (let attempt = 0; attempt < 52; attempt += 1) {
    await page.getByRole("button", { name: "Draw next" }).click();
    const current = await page.locator("aside strong").innerText();
    const matchingIndex = await board.evaluateAll(
      (cells, letter) =>
        cells.findIndex(
          (cell) =>
            cell.textContent !== letter &&
            cell.textContent?.toUpperCase() === letter.toUpperCase(),
        ),
      current,
    );
    if (matchingIndex < 0) continue;

    const nonMatchingIndex = await board.evaluateAll(
      (cells, letter) =>
        cells.findIndex(
          (cell) => cell.textContent?.toUpperCase() !== letter.toUpperCase(),
        ),
      current,
    );
    await board.nth(nonMatchingIndex).click();
    await expect(board.nth(nonMatchingIndex)).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    const background = await board
      .nth(matchingIndex)
      .evaluate((cell) => getComputedStyle(cell).backgroundColor);
    await board.nth(matchingIndex).click();
    await expect(board.nth(matchingIndex)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(board.nth(matchingIndex)).toHaveCSS("border-top-width", "3px");
    await expect
      .poll(() =>
        board
          .nth(matchingIndex)
          .evaluate((cell) => getComputedStyle(cell).backgroundColor),
      )
      .not.toBe(background);
    return;
  }

  throw new Error("No opposite-case board cell matched a drawn letter");
});

test("marked cells keep the accent background and border in every theme", async ({
  page,
}) => {
  for (const theme of ["orbital", "mecha", "crystal", "dream"]) {
    await page.goto("/");
    await page.getByLabel("Theme").selectOption(theme);
    await page.getByRole("button", { name: "Start game" }).click();
    const board = page.locator('[aria-label="Bingo board"] button');
    for (let attempt = 0; attempt < 26; attempt += 1) {
      await page.getByRole("button", { name: "Draw next" }).click();
      const current = await page.locator("aside strong").innerText();
      const matchingIndex = await board.evaluateAll(
        (cells, letter) =>
          cells.findIndex((cell) => cell.textContent === letter),
        current,
      );
      if (matchingIndex < 0) continue;
      const background = await board
        .nth(matchingIndex)
        .evaluate((cell) => getComputedStyle(cell).backgroundColor);
      await board.nth(matchingIndex).click();
      await expect(board.nth(matchingIndex)).toHaveCSS(
        "border-top-width",
        "3px",
      );
      await expect
        .poll(() =>
          board
            .nth(matchingIndex)
            .evaluate((cell) => getComputedStyle(cell).backgroundColor),
        )
        .not.toBe(background);
      break;
    }
  }
});

test("pause blocks marking, bingo stops drawing, and continue resumes the game", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByLabel("Background music")).toBeEnabled();
  await expect(page.getByRole("status")).toContainText(
    "Local ambient music is generated",
  );
  await page.getByLabel("Animation").selectOption("high");
  await page.reload();
  await expect(page.getByLabel("Animation")).toHaveValue("high");
  await page.getByLabel("Board size").selectOption("3");
  await page.getByRole("button", { name: "Start game" }).click();

  const board = page.locator("button[aria-pressed]");
  let markedWhilePaused = false;
  for (let attempt = 0; attempt < 26; attempt += 1) {
    await page.getByRole("button", { name: "Draw next" }).click();
    const current = await page.locator("aside strong").innerText();
    const matching = board.filter({ hasText: new RegExp(`^${current}$`) });
    if (!markedWhilePaused && (await matching.count())) {
      await page.getByRole("button", { name: "Pause" }).click();
      await matching.first().click();
      await expect(matching.first()).toHaveAttribute("aria-pressed", "false");
      await page.getByRole("button", { name: "Resume" }).click();
      await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
      await matching.first().click();
      await expect(
        page.getByRole("button", { name: "Draw next" }),
      ).toBeEnabled();
      markedWhilePaused = true;
    } else if (await matching.count()) {
      await matching.first().click();
    }
    const cinematic = page.locator("[data-bingo-cinematic]");
    if (await cinematic.count()) {
      await expect(cinematic).toHaveAttribute("data-phase", "reveal");
      await expect(
        page.getByRole("button", { name: "Draw next" }),
      ).toBeDisabled();
      await cinematic.click();
      break;
    }
  }

  expect(markedWhilePaused).toBe(true);
  if (await page.getByRole("dialog").count())
    await page.getByRole("button", { name: "Continue game" }).click();
});

test("background music preference persists after a successful user toggle", async ({
  page,
}) => {
  await page.goto("/");
  const music = page.getByLabel("Background music");
  await expect(music).toBeEnabled();
  await music.check();
  await expect(music).toBeChecked();
  await page.reload();
  await expect(page.getByLabel("Background music")).toBeChecked();
});
