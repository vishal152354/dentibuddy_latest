import { expect } from "chai";
import { WebDriver, By } from "selenium-webdriver";
import { buildDriver, clearSession, login, byText, click, BASE_URL, DEMO_USERS, DEFAULT_TIMEOUT } from "./helpers/driver.js";

describe("Teeth Check", function () {
  this.timeout(30_000);
  let driver: WebDriver;

  before(async () => {
    driver = await buildDriver();
    await clearSession(driver);
    await login(driver, DEMO_USERS.patient.email, DEMO_USERS.patient.password);
  });
  after(async () => { await driver.quit(); });

  it("loads with the Teeth Check mode selected by default", async () => {
    await driver.get(`${BASE_URL}/teeth-check`);
    const heading = await byText(driver, "h1", "Teeth Check");
    expect(await heading.isDisplayed()).to.be.true;
  });

  it("shows both the Teeth Check and X-ray Check mode tabs", async () => {
    await driver.get(`${BASE_URL}/teeth-check`);
    const teethTab = await byText(driver, "button", "Teeth Check");
    const xrayTab = await byText(driver, "button", "X-ray Check");
    expect(await teethTab.isDisplayed()).to.be.true;
    expect(await xrayTab.isDisplayed()).to.be.true;
  });

  it("switches to X-ray Check mode and shows its upload prompt", async () => {
    await driver.get(`${BASE_URL}/teeth-check`);
    await click(driver, await byText(driver, "button", "X-ray Check"));
    const prompt = await byText(driver, "p", "Photograph the X-ray", DEFAULT_TIMEOUT);
    expect(await prompt.isDisplayed()).to.be.true;
  });

  it("disables the Check teeth button until a photo is attached", async () => {
    await driver.get(`${BASE_URL}/teeth-check`);
    const checkButton = await byText(driver, "button", "Check teeth");
    expect(await checkButton.getAttribute("disabled")).to.not.be.null;
  });

  it("lists all 7 red-flag symptom toggles", async () => {
    await driver.get(`${BASE_URL}/teeth-check`);
    const symptoms = await driver.executeScript(`return fetch('/api/teeth-check/symptoms').then(r => r.json());`) as any[];
    expect(symptoms.length).to.equal(7);
    for (const s of symptoms) {
      const toggle = await byText(driver, "button", s.short, DEFAULT_TIMEOUT);
      expect(await toggle.isDisplayed()).to.be.true;
    }
  });

  it("toggling a symptom button visually marks it selected (aria-pressed)", async () => {
    await driver.get(`${BASE_URL}/teeth-check`);
    const toggle = await byText(driver, "button", "Toothache");
    expect(await toggle.getAttribute("aria-pressed")).to.equal("false");
    await click(driver, toggle);
    await driver.wait(async () => (await toggle.getAttribute("aria-pressed")) === "true", DEFAULT_TIMEOUT);
  });

  it("rejects a teeth-check submission without a photo via the API", async () => {
    const status = await driver.executeScript(`
      const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('denti_token') };
      return fetch('/api/teeth-check', { method: 'POST', headers, body: JSON.stringify({ image: null, symptoms: [] }) }).then(r => r.status);
    `);
    expect(status).to.equal(400);
  });

  it("rejects a teeth-check submission with a malformed data URL via the API", async () => {
    const status = await driver.executeScript(`
      const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + localStorage.getItem('denti_token') };
      return fetch('/api/teeth-check', { method: 'POST', headers, body: JSON.stringify({ image: 'not-a-real-data-url', symptoms: [] }) }).then(r => r.status);
    `);
    expect(status).to.equal(400);
  });

  it("requires authentication to submit a teeth-check", async () => {
    const status = await driver.executeScript(`
      return fetch('/api/teeth-check', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: null }) }).then(r => r.status);
    `);
    expect(status).to.equal(401);
  });

  it("does not require authentication to list the symptom catalogue", async () => {
    const status = await driver.executeScript(`return fetch('/api/teeth-check/symptoms').then(r => r.status);`);
    expect(status).to.equal(200);
  });
});
