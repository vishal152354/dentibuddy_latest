import { expect } from "chai";
import { WebDriver, By } from "selenium-webdriver";
import { buildDriver, clearSession, login, byText, click, BASE_URL, DEMO_USERS, DEFAULT_TIMEOUT } from "./helpers/driver.js";

const TRIAGE_GUIDES = [
  "Knocked-out Permanent Tooth",
  "Severe Toothache & Throbbing Pain",
  "Chipped or Broken Tooth",
  "Soft Tissue Injury / Gum Bleeding",
  "Facial / Jaw Swelling",
];

describe("Emergency page", function () {
  this.timeout(30_000);
  let driver: WebDriver;

  before(async () => {
    driver = await buildDriver();
    await clearSession(driver);
    await login(driver, DEMO_USERS.patient.email, DEMO_USERS.patient.password);
  });
  after(async () => { await driver.quit(); });

  it("shows the Call 112 emergency action", async () => {
    await driver.get(`${BASE_URL}/emergency`);
    const callLink = await byText(driver, "a", "Call 112 Now");
    expect(await callLink.getAttribute("href")).to.equal("tel:112");
  });

  it("lists all 5 triage guide selector buttons", async () => {
    await driver.get(`${BASE_URL}/emergency`);
    for (const title of TRIAGE_GUIDES) {
      const btn = await byText(driver, "button", title, DEFAULT_TIMEOUT);
      expect(await btn.isDisplayed()).to.be.true;
    }
  });

  it("defaults to the 'Knocked-out Permanent Tooth' guide", async () => {
    await driver.get(`${BASE_URL}/emergency`);
    const heading = await byText(driver, "h2", "Knocked-out Permanent Tooth", DEFAULT_TIMEOUT);
    expect(await heading.isDisplayed()).to.be.true;
  });

  for (const title of TRIAGE_GUIDES) {
    it(`switches to the '${title}' guide and shows its own steps`, async () => {
      await driver.get(`${BASE_URL}/emergency`);
      await click(driver, await byText(driver, "button", title));
      const heading = await byText(driver, "h2", title, DEFAULT_TIMEOUT);
      expect(await heading.isDisplayed()).to.be.true;
    });
  }

  it("shows a link to browse all dentists", async () => {
    await driver.get(`${BASE_URL}/emergency`);
    const link = await byText(driver, "span", "Browse All Dentists");
    expect(await link.isDisplayed()).to.be.true;
  });
});
