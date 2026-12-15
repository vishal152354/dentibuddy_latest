import { Builder, By, until, WebDriver, WebElement } from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

export const BASE_URL = process.env.E2E_BASE_URL || "http://localhost:8080";
export const DEFAULT_TIMEOUT = 15_000;
// Logging in triggers an extra /auth/me round-trip before the role-based redirect fires,
// which is occasionally slow enough under headless Chrome to need a longer budget.
export const LOGIN_TIMEOUT = 20_000;

export async function buildDriver(): Promise<WebDriver> {
  const options = new chrome.Options();
  if (process.env.CI || process.env.HEADLESS !== "false") {
    options.addArguments("--headless", "--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--window-size=1280,900");
  } else {
    options.addArguments("--window-size=1280,900");
  }
  const driver = await new Builder().forBrowser("chrome").setChromeOptions(options).build();
  await driver.manage().setTimeouts({ implicit: 0 });
  return driver;
}

export async function clearSession(driver: WebDriver) {
  await driver.get(`${BASE_URL}/`);
  await driver.executeScript("window.localStorage.clear(); window.sessionStorage.clear();");
}

export async function byText(driver: WebDriver, tag: string, text: string, timeout = DEFAULT_TIMEOUT): Promise<WebElement> {
  const xpath = `//${tag}[contains(normalize-space(.), ${xpathLiteral(text)})]`;
  const el = await driver.wait(until.elementLocated(By.xpath(xpath)), timeout);
  await driver.wait(until.elementIsVisible(el), timeout);
  return el;
}

export async function byPlaceholder(driver: WebDriver, placeholder: string, timeout = DEFAULT_TIMEOUT): Promise<WebElement> {
  const el = await driver.wait(until.elementLocated(By.css(`[placeholder="${placeholder}"]`)), timeout);
  await driver.wait(until.elementIsVisible(el), timeout);
  return el;
}

/**
 * Root cause, confirmed by direct screenshot/DOM comparison: WebDriver's native element.click()
 * on this chromedriver/Chrome build does not reliably reach this app's Radix-based dialog
 * triggers (0 dialogs opened over repeated attempts), while a JS-dispatched click on the same
 * element opens it every time. Use this instead of WebElement#click() everywhere in this suite.
 */
export async function click(driver: WebDriver, el: WebElement): Promise<void> {
  await driver.executeScript("arguments[0].click();", el);
}

/** click() + wait for `check` to succeed, retrying a couple of times as a safety net against
 *  unrelated transient timing (not the dialog-open bug above, which `click()` already fixes). */
export async function clickUntil(
  driver: WebDriver,
  el: WebElement,
  check: () => Promise<WebElement>,
  attempts = 3
): Promise<WebElement> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      await click(driver, el);
      return await check();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

/** XPath string literal that's safe even when `text` itself contains a single quote. */
function xpathLiteral(text: string): string {
  if (!text.includes("'")) return `'${text}'`;
  const parts = text.split("'").map((p) => `'${p}'`);
  return `concat(${parts.join(`, "'", `)})`;
}

export async function login(driver: WebDriver, email: string, password: string) {
  await driver.get(`${BASE_URL}/auth`);
  const emailInput = await byPlaceholder(driver, "parent@email.com");
  await emailInput.clear();
  await emailInput.sendKeys(email);
  const passwordInput = await byPlaceholder(driver, "••••••••");
  await passwordInput.clear();
  await passwordInput.sendKeys(password);
  const submit = await byText(driver, "button", "Log in as");
  await click(driver, submit);
  await driver.wait(async () => (await driver.getCurrentUrl()) !== `${BASE_URL}/auth`, LOGIN_TIMEOUT);
}

export const DEMO_USERS = {
  admin: { email: "admin@dentibuddy.com", password: "admin123" },
  doctor: { email: "doctor@dentibuddy.com", password: "doctor123" },
  patient: { email: "patient@dentibuddy.com", password: "patient123" },
};

export async function seedDemoData(driver: WebDriver) {
  await driver.get(`${BASE_URL}/`);
  await driver.executeScript(`return fetch('/api/seed', { method: 'POST' }).then(r => r.json());`);
}
