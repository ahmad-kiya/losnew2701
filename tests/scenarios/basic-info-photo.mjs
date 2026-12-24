/* Customer photo (PROGRESS §70, §147, §148): individuals show a sample photo by gender (LOS_APP.photo:
 * male → ahmad.jpg, female → user1.jpg) on Basic Details, Personal Details and in the summary bar avatar;
 * companies keep the initials and the person icon. The page starts with initials (nothing in the HTML flashes
 * and vanishes); the photo replaces them once loaded. Clicking the photo opens it large in a viewer with zoom.
 * Run: node tests/screens.mjs tests/scenarios/basic-info-photo.mjs [--quick] */

// file: expected photo file name, or a JS expression giving it (in quotes for a fixed name)
const photo = (id, initials, file) => `(() => {
        const want = ${file};
        const imgs = document.querySelectorAll("#${id} img");
        if (imgs.length !== 1) return imgs.length + " photos";
        const img = imgs[0];
        if (!img.getAttribute("src").endsWith(want)) return "wrong photo (" + img.getAttribute("src") + ", want " + want + ")";
        if (!img.complete || !img.naturalWidth || img.hidden) return "photo not loaded / hidden";
        if (!document.getElementById("${initials}").hidden) return "initials shown with the photo";
        return true; })()`;
const summaryPhoto = (file) => `(() => {
        const want = ${file}, av = document.querySelector(".los-app-summary__avatar");
        if (!av) return "no summary bar";
        const img = av.querySelector("img");
        if (!want) return img ? "summary shows a photo for a company" : (av.querySelector(".los-icon") ? true : "no person icon");
        if (!img || img.hidden || !img.complete || !img.naturalWidth) return "summary photo not shown";
        if (!img.getAttribute("src").endsWith(want)) return "summary shows " + img.getAttribute("src") + ", want " + want;
        if (av.querySelector(".los-icon")) return "icon left next to the photo";
        return true; })()`;
const loaded = (id) => `!!document.querySelector("#${id} img:not([hidden])") && !!document.querySelector(".los-app-summary__avatar img:not([hidden])")`;
// Expected file for the open application's primary applicant, worked out on the page
const primaryFile = `(LOS_APP.photo(LOS_APP.summary(LOS_APP.get(LOS_APP.currentId())).applicants[0]).split("/").pop())`;

// Circular photo on a blurred copy (PROGRESS §147): backdrop set, circle round and inside the box,
// box top on the first field border and bottom on the last field border beside it (any density)
const circle = (id, withPhoto = true) => `(() => {
        const box = document.getElementById("${id}").closest(".los-photo");
        const bg = /url\\(/.test(box.style.getPropertyValue("--los-photo-bg"));
        if (bg !== ${withPhoto}) return ${withPhoto} ? "no backdrop image" : "backdrop left behind without a photo";
        const b = box.getBoundingClientRect(), a = document.getElementById("${id}").getBoundingClientRect();
        if (Math.abs(a.width - a.height) > 1) return "photo not round (" + a.width + "x" + a.height + ")";
        if (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1) return "circle outside the box";
        if (a.width < b.width * .6 && a.height < b.height * .75) return "circle too small (" + Math.round(a.width) + "px)";
        if (innerWidth < 768) return true; // stacked: no field column beside it
        const ctl = [...box.parentElement.nextElementSibling.querySelectorAll(".los-field__control")].map((c) => c.getBoundingClientRect());
        const top = Math.min(...ctl.map((r) => r.top)), bottom = Math.max(...ctl.map((r) => r.bottom));
        if (Math.abs(b.top - top) > 1.5) return "box top " + Math.round(b.top - top) + "px off the first field";
        if (Math.abs(b.bottom - bottom) > 1.5) return "box bottom " + Math.round(b.bottom - bottom) + "px off the last field";
        // Large screens: the box is as wide as the field below it (Resident Status), so the columns line up
        const below = box.parentElement.nextElementSibling.nextElementSibling?.querySelector(".los-field__control");
        if (innerWidth >= 1200 && below) {
          const f = below.getBoundingClientRect();
          if (Math.abs(b.left - f.left) > 1.5 || Math.abs(b.right - f.right) > 1.5) return "box " + Math.round(b.left) + "–" + Math.round(b.right) + " not the width of the field below (" + Math.round(f.left) + "–" + Math.round(f.right) + ")";
        }
        return true; })()`;

// Bootstrap ignores a close while the open animation runs: wait for its shown / hidden events
const watch = (ev) => `window.__pv = 0, document.addEventListener("${ev}.bs.modal", () => { window.__pv = 1; }, { once: true }),`;
const viewerOpen = `window.__pv === 1 && !!document.querySelector("#losPhotoViewer.show")`;
const viewerClosed = `window.__pv === 1 && !document.querySelector("#losPhotoViewer.show") && !document.querySelector(".modal-backdrop")`;

export default {
  name: "Customer photo",
  steps: [
    // Basic Details: photo by gender, summary bar avatar shows the same photo
    { label: "male applicant (11273): ahmad photo", go: "views/basic-info.html?app=11273", wait: loaded("biAvatar"), expect: photo("biAvatar", "biInitials", `"ahmad.jpg"`) },
    { label: "male applicant: summary avatar", expect: summaryPhoto(`"ahmad.jpg"`) },
    { label: "female applicant (11281): user1 photo", go: "views/basic-info.html?app=11281", wait: loaded("biAvatar"), expect: photo("biAvatar", "biInitials", `"user1.jpg"`) },
    { label: "female applicant: summary avatar", expect: summaryPhoto(`"user1.jpg"`) },
    { label: "circular photo lines up with the fields", expect: circle("biAvatar") },

    // Viewer: keyboard-reachable, opens large, zoom toggles, closes
    { label: "photo is a button", expect: `(() => { const a = document.getElementById("biAvatar");
        return a.getAttribute("role") === "button" && a.tabIndex === 0 && !!a.getAttribute("aria-label") || "photo not a labelled button"; })()` },
    { label: "click opens the viewer", do: `(${watch("shown")} document.getElementById("biAvatar").click(), true)`, wait: viewerOpen, expect: `(() => {
        const v = document.getElementById("losPhotoViewer"), img = v.querySelector(".los-photo-viewer__img");
        if (!img.getAttribute("src").endsWith("user1.jpg")) return "viewer shows " + img.getAttribute("src");
        if (!v.querySelector(".modal-title").textContent.trim()) return "no title";
        const box = document.getElementById("biAvatar").getBoundingClientRect(), big = img.getBoundingClientRect();
        if (big.height <= box.height) return "viewer photo not larger (" + Math.round(big.height) + "px)";
        return true; })()` },
    { label: "zoom doubles the photo", do: `(window.__h = document.querySelector(".los-photo-viewer__img").getBoundingClientRect().height, document.querySelector(".los-photo-viewer__zoom").click(), true)`, expect: `(() => {
        const v = document.getElementById("losPhotoViewer"), body = v.querySelector(".los-photo-viewer__body");
        const h = v.querySelector(".los-photo-viewer__img").getBoundingClientRect().height;
        if (!v.classList.contains("is-zoomed")) return "not zoomed";
        if (v.querySelector(".los-photo-viewer__zoom").getAttribute("aria-pressed") !== "true") return "zoom button not pressed";
        if (Math.abs(h - 2 * window.__h) > 2) return "height " + Math.round(window.__h) + " → " + Math.round(h) + ", not doubled";
        return body.scrollWidth > body.clientWidth || body.scrollHeight > body.clientHeight || "no room to pan"; })()` },
    { label: "close resets the zoom", do: `(${watch("hidden")} document.querySelector("#losPhotoViewer .btn-close").click(), true)`,
      wait: viewerClosed,
      expect: `!document.getElementById("losPhotoViewer").classList.contains("is-zoomed") || "still zoomed"` },
    { label: "Enter opens the viewer", do: `(${watch("shown")} document.getElementById("biAvatar").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })), true)`,
      wait: viewerOpen, expect: `true` },
    { label: "Escape closes it", do: `(${watch("hidden")} document.getElementById("losPhotoViewer").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })), true)`,
      wait: viewerClosed, expect: `true` },

    // Upload: the new photo shows in the box and the summary bar
    { label: "upload a photo", do: `(() => { const c = document.createElement("canvas"); c.width = c.height = 40;
        c.getContext("2d").fillRect(0, 0, 40, 40);
        c.toBlob((b) => { const dt = new DataTransfer(); dt.items.add(new File([b], "me.png", { type: "image/png" }));
          const i = document.querySelector("[data-bi-photo]"); i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true })); });
        return true; })()`,
      wait: `/^data:/.test(document.querySelector(".los-app-summary__avatar img")?.getAttribute("src") || "")`,
      expect: `(() => { const box = document.querySelector("#biAvatar img").getAttribute("src"), bar = document.querySelector(".los-app-summary__avatar img").getAttribute("src");
        return box.startsWith("data:") && box === bar || "upload not in both places"; })()` },

    // Company: initials, no backdrop, person icon in the summary bar
    { label: "company (11264): initials, no photo", go: "views/basic-info.html?app=11264", wait: `!!document.querySelector(".los-app-summary__avatar .los-icon")`,
      expect: `(() => { if (document.querySelector("#biAvatar img")) return "photo for a company";
        if (document.getElementById("biInitials").hidden) return "initials hidden";
        if (document.getElementById("biAvatar").getAttribute("role")) return "initials open a viewer";
        return true; })()` },
    { label: "company: summary person icon", expect: summaryPhoto(`""`) },

    // Personal Details: each applicant by gender; the summary bar keeps the primary applicant
    { label: "customer detail, female primary (11281)", go: "views/personal-info-detail.html?app=11281", wait: loaded("pidAvatar"), expect: photo("pidAvatar", "pidInitials", `"user1.jpg"`) },
    { label: "customer detail: photo lines up", expect: circle("pidAvatar") },
    { label: "customer detail, male co-applicant (11281 c=1)", go: "views/personal-info-detail.html?app=11281&c=1", wait: loaded("pidAvatar"), expect: photo("pidAvatar", "pidInitials", `"ahmad.jpg"`) },
    { label: "co-applicant: summary keeps the primary photo", expect: summaryPhoto(`"user1.jpg"`) },
    { label: "customer detail, company (11264): initials, no backdrop", go: "views/personal-info-detail.html?app=11264", wait: `!!document.querySelector(".los-app-summary__avatar .los-icon")`, expect: circle("pidAvatar", false) },

    // A newly converted application follows its lead's gender
    { label: "convert a lead → new application", go: "views/lead-list.html", do: `(() => {
        const S = LOS_LEAD.store, lead = S.all().find((l) => l.status !== "converted" && l.status !== "rejected" && l.category === "individual" && l.gender);
        sessionStorage.setItem("t.photoApp", S.convert([lead.id])[0].appId);
        return true; })()` },
    { label: "converted application: photo by gender", go: "views/basic-info.html",
      do: `(location.search = "?app=" + sessionStorage.getItem("t.photoApp"), true)`,
      wait: `/[?&]app=\\d+/.test(location.search) && ${loaded("biAvatar")}`, expect: photo("biAvatar", "biInitials", primaryFile) },
    { label: "converted application: summary avatar", expect: summaryPhoto(primaryFile) }
  ]
};
