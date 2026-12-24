/* Customer photo by gender (LOS_APP.photo, js/pages/app-data.js): male → ahmad.jpg,
 * female → user1.jpg, companies and unknown gender → none. The summary bar
 * (shellConfig) shows the primary applicant's photo — PROGRESS §148.
 * Run: node --test --test-reporter=dot "tests/**\/*.test.js" */
const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers/browser");

const APP = ["js/pages/lead-data.js", "js/pages/income-data.js", "js/pages/id-data.js", "js/pages/address-data.js", "js/pages/app-data.js"];
const app = () => load(APP, { document: { body: null } });
const DIR = "../assets/images/users/";

test("photo follows the applicant's gender; companies and unknown gender get none", () => {
  const A = app().LOS_APP;
  assert.equal(A.photo({ category: "individual", gender: "male" }), DIR + "ahmad.jpg");
  assert.equal(A.photo({ category: "individual", gender: "female" }), DIR + "user1.jpg");
  assert.equal(A.photo({ category: "individual", gender: "" }), "");
  assert.equal(A.photo({ category: "corporate", gender: "" }), "");
  assert.equal(A.photo(null), "");
});

test("summary bar config carries the primary applicant's photo", () => {
  const A = app().LOS_APP;
  const all = A.all().map((v) => A.get(v.appId));
  let men = 0, women = 0, companies = 0;
  all.forEach((v) => {
    const p = A.summary(v).applicants[0], photo = A.shellConfig(v).photo;
    assert.equal(photo, A.photo(p), v.appId);
    if (p.category !== "individual") { assert.equal(photo, "", v.appId); companies++; }
    else if (p.gender === "male") { assert.ok(photo.endsWith("ahmad.jpg"), v.appId); men++; }
    else if (p.gender === "female") { assert.ok(photo.endsWith("user1.jpg"), v.appId); women++; }
  });
  assert.ok(men && women, "seed has both male and female applicants");
});
