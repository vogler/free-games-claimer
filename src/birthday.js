// Date of birth for the age check on epic-games, see EG_BIRTHDAY. Don't log it.

export const AGE_GATE = '[role="combobox"][aria-label="Year"]';

// 'YYYY-MM-DD' -> values of the form, null if missing or invalid
export const parseBirthday = (text, now = new Date()) => {
  const m = (/^(\d{4})-(\d{2})-(\d{2})$/).exec((text ?? '').trim());
  if (!m) return null;
  const [year, month, day] = m.slice(1).map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || d > now || d.getUTCMonth() != month - 1 || d.getUTCDate() != day) return null;
  return { Year: m[1], Month: m[2], Day: m[3] };
};

// Fills and sends the form, returns true if it is gone afterwards.
export const passAgeGate = async (page, birthday) => {
  for (const label of ['Month', 'Day', 'Year']) {
    await page.locator(`[role="combobox"][aria-label="${label}"]`).click({ timeout: 10000 });
    await page.getByRole('option', { name: birthday[label], exact: true }).click({ timeout: 10000 });
  }
  // may already be sent by the click on 'Continue' for the privacy policy, which waits in the background -> only check below if the form is gone
  await page.locator('button:has-text("Continue"):not([disabled])').click({ delay: 111, timeout: 5000 }).catch(_ => { });
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(500);
    if (!await page.locator(AGE_GATE).count()) return true;
  }
  return false;
};
