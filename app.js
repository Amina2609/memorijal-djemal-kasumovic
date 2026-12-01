// =====================================================================
//  POSTAVKE: ovdje zalijepi URL Google Apps Script web aplikacije
//  (vidi UPUTE.md, korak 2). Dok je prazno, obrazac radi u probnom načinu.
// =====================================================================
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycby0-pdbvMyQhGeZ5VButpjBtMpapt7P5cVmad78Y3b4wVQlddFq-Qx_DJlfbtK98Jm-4A/exec";
// Privremeno: dok SCRIPT_URL nije postavljen, prijave stižu e-mailom preko FormSubmit.co.
// Prva prijava pošalje mail za aktivaciju na ovu adresu; nakon klika na "Activate" sve prijave stižu kao e-mail.
const EMAIL_MODE_TO = ""; // rezerva: upiši mail memorijala da prijave idu e-mailom (bez brojača i liste)
const EMAIL_MODE = !SCRIPT_URL && !!EMAIL_MODE_TO;
const CAPACITY = 100;
const RESERVED = 10; // brojevi 001–010 su organizatorovi, online se izvlače 011–100
const RACE_START = new Date("2027-02-06T10:00:00+01:00");

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const pad = (n, l = 2) => String(n).padStart(l, "0");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- meni na mobitelu ----------
const toggle = $("#nav-toggle");
const links = $("#nav-links");
function setMenu(open) {
  links.classList.toggle("open", open);
  toggle.setAttribute("aria-expanded", open);
  toggle.setAttribute("aria-label", open ? "Zatvori meni" : "Otvori meni");
}
toggle.addEventListener("click", () => setMenu(!links.classList.contains("open")));
links.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });

// ---------- odbrojavanje (LED semafor) ----------
const cd = Object.fromEntries($$("[data-cd]").map((el) => [el.dataset.cd, el]));
function tick() {
  let t = Math.max(0, Math.floor((RACE_START - Date.now()) / 1000));
  const d = Math.floor(t / 86400); t %= 86400;
  const h = Math.floor(t / 3600); t %= 3600;
  const m = Math.floor(t / 60); const s = t % 60;
  cd.d.textContent = pad(d); cd.h.textContent = pad(h); cd.m.textContent = pad(m); cd.s.textContent = pad(s);
}
tick(); setInterval(tick, 1000);

// ---------- foto traka ----------
const strip = $("#strip");
function slide(dir) {
  const fig = strip.querySelector("figure");
  const step = fig ? fig.getBoundingClientRect().width + 14 : 280;
  strip.scrollBy({ left: dir * step * 2, behavior: "smooth" });
}
$$("[data-scroll]").forEach((b) => b.addEventListener("click", () => slide(+b.dataset.scroll)));
strip.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") { e.preventDefault(); slide(1); }
  if (e.key === "ArrowLeft") { e.preventDefault(); slide(-1); }
});

// ---------- brojač mjesta, startni broj, lista ----------
let registered = 0;
// Zaštita: stara skripta (bez polja "full") ne zna za 10 rezervisanih brojeva,
// pa stranica sama zatvara online prijave na CAPACITY - RESERVED (90).
let onlineClosed = false;
function renderCount(count, waitlist, full) {
  if (full === undefined && count >= CAPACITY - RESERVED) { full = true; onlineClosed = true; }
  registered = count;
  const left = full ? 0 : Math.max(0, CAPACITY - count);
  $$("[data-left]").forEach((el) => (el.textContent = left));
  $$("[data-count]").forEach((el) => (el.textContent = pad(count, 3)));
  $$("[data-meter]").forEach((el) => (el.style.width = Math.min(100, (count / CAPACITY) * 100) + "%"));
  if (left === 0) { stopShuffle(); $$("[data-bib-num]").forEach((el) => (el.textContent = "–––")); }
  const spots = $(".hero-spots");
  if (onlineClosed) {
    spots.innerHTML = "<b>Online mjesta su popunjena.</b> Lista čekanja otvara se uskoro.";
    $("#submit").textContent = "Online prijave su zatvorene";
    $("#submit").disabled = true;
  } else if (left === 0) {
    spots.innerHTML = "<b>Popunjeno.</b> Prijave idu na listu čekanja.";
    $("#submit").textContent = "Prijavi se na listu čekanja";
  }
}

// ---------- nasumični startni broj: na brojevima se vrte slobodni brojevi ----------
let takenNumbers = new Set();
let shuffleTimer = null;
function randomFree() {
  const free = [];
  for (let n = RESERVED + 1; n <= CAPACITY; n++) if (!takenNumbers.has(n)) free.push(n);
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}
function shuffleOnce() {
  $$("[data-bib-num]:not([data-fixed])").forEach((el) => { const n = randomFree(); if (n) el.textContent = pad(n, 3); });
}
function stopShuffle() { clearInterval(shuffleTimer); shuffleTimer = null; }
function startShuffle() {
  shuffleOnce();
  if (!shuffleTimer && !matchMedia("(prefers-reduced-motion: reduce)").matches) shuffleTimer = setInterval(shuffleOnce, 1600);
}
startShuffle();

function renderList(list) {
  const body = $("#list-body");
  if (!list || !list.length) {
    body.innerHTML = `<tr><td colspan="4" class="empty">Još nema prijava. Prvi prijavljeni dobija startni broj 001.</td></tr>`;
    return;
  }
  $("#list-count").textContent = `${list.length} od ${CAPACITY} prijavljenih`;
  takenNumbers = new Set(list.map((r) => Number(r.broj)).filter(Boolean));
  body.innerHTML = list.map((r, i) => {
    const place = esc(r.grad) + (r.drzava && r.drzava !== "Bosna i Hercegovina" ? ", " + esc(r.drzava) : "");
    return `<tr><td>${esc(r.broj) || pad(i + 1, 3)}</td><td>${esc(r.ime)}</td><td>${place}</td><td>${esc(r.klub) || "–"}</td></tr>`;
  }).join("");
}

async function loadStats() {
  if (EMAIL_MODE) {
    // bez baze nema brojača ni javne liste: prikaži samo ukupan broj mjesta
    $("#count-label").textContent = "Ukupno mjesta";
    $$("[data-count]").forEach((el) => (el.textContent = "100"));
    $$("[data-meter]").forEach((el) => (el.parentElement.hidden = true));
    $$(".led-sm i, .led-sm b:last-child").forEach((el) => (el.hidden = true));
    $(".hero-spots").innerHTML = "<b>100</b> mjesta · prijava besplatna";
    $("#lista").hidden = true; $("#nav-lista").hidden = true;
    return;
  }
  if (!SCRIPT_URL) {
    renderCount(0, 0);
    $("#list-body").innerHTML = `<tr><td colspan="4" class="empty">Startna lista će se pojaviti kad stignu prve prijave.</td></tr>`;
    return;
  }
  try {
    const res = await fetch(SCRIPT_URL + "?t=" + Date.now());
    const data = await res.json();
    renderCount(data.count, data.waitlist, data.full);
    renderList(data.list);
  } catch (e) {
    $("#list-body").innerHTML = `<tr><td colspan="4" class="empty">Lista se trenutno ne može učitati. Osvježi stranicu za minutu.</td></tr>`;
  }
}
loadStats();

// ---------- obrazac ----------
const form = $("#form");
const msg = $("#form-msg");
const btn = $("#submit");
const setMsg = (text, type) => { msg.textContent = text; msg.className = "form-msg " + (type || ""); };

// startni broj uživo: ime i klub se pišu na broj dok korisnik tipka
const bibName = $("#bib-name");
const bibClub = $("#bib-club");
form.ime.addEventListener("input", () => { bibName.textContent = form.ime.value.trim() || "Tvoje ime"; });
form.klub.addEventListener("input", () => { bibClub.textContent = form.klub.value.trim() || form.grad.value.trim() || "Mostar"; });
form.grad.addEventListener("input", () => { if (!form.klub.value.trim()) bibClub.textContent = form.grad.value.trim() || "Mostar"; });

function validate() {
  let ok = true;
  $$(".invalid", form).forEach((el) => el.classList.remove("invalid"));
  ["ime", "grad", "drzava", "email", "telefon"].forEach((id) => {
    const el = form[id];
    if (!el.value.trim() || !el.checkValidity()) { el.classList.add("invalid"); ok = false; }
  });
  const y = parseInt(form.godiste.value, 10);
  if (!(y >= 1920 && y <= new Date().getFullYear())) { form.godiste.classList.add("invalid"); ok = false; }
  if (!form.spol.value) { $(".seg", form).classList.add("invalid"); ok = false; }
  if (!form.saglasnost.checked) { form.saglasnost.closest(".check").classList.add("invalid"); ok = false; }
  return ok;
}

form.addEventListener("input", (e) => {
  e.target.classList?.remove("invalid");
  e.target.closest(".seg, .check")?.classList.remove("invalid");
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validate()) {
    setMsg("Popuni označena polja.", "err");
    $(".invalid", form)?.focus?.();
    return;
  }

  const data = {
    ime: form.ime.value.trim(), spol: form.spol.value, godiste: form.godiste.value.trim(),
    grad: form.grad.value.trim(), drzava: form.drzava.value.trim(), klub: form.klub.value.trim(),
    email: form.email.value.trim(), telefon: form.telefon.value.trim(), website: form.website.value,
  };

  if (onlineClosed) {
    setMsg("Sva online mjesta su popunjena. Lista čekanja otvara se uskoro, prati nas na Instagramu.", "warn");
    return;
  }
  if (EMAIL_MODE) { await submitByEmail(data); return; }
  if (!SCRIPT_URL) { setMsg("Prijave se otvaraju danas, 1. decembra. Pokušaj ponovo za nekoliko sati.", "warn"); return; }

  btn.disabled = true; btn.textContent = "Šaljem prijavu…"; setMsg("");
  try {
    // text/plain izbjegava CORS preflight koji Apps Script ne podržava
    const res = await fetch(SCRIPT_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(data) });
    const out = await res.json();
    if (out.ok) {
      const wait = out.status === "Lista čekanja";
      form.innerHTML = `
        <div class="success">
          <p class="big">${wait ? "Na listi si čekanja" : "Vidimo se na startu"}</p>
          <span class="num">${wait ? "Lista čekanja " + out.position : out.broj ? "Tvoj startni broj: " + esc(out.broj) : "Prijava " + pad(out.position, 3)}</span>
          <p>${wait
            ? "Svih 100 mjesta je popunjeno. Javit ćemo ti se e-mailom ako se oslobodi mjesto."
            : "Prijava je zaprimljena. Potvrdu smo poslali na <b>" + esc(data.email) + "</b>. Ako je ne vidiš, pogledaj u spam."}</p>
          <p>Podijeli utrku s ekipom i prati novosti na
            <a href="https://www.instagram.com/memorijal_djemal_kasumovic/" target="_blank" rel="noopener">Instagramu</a>.</p>
        </div>`;
      if (out.broj) $$(".bib-live [data-bib-num]").forEach((el) => { el.dataset.fixed = "1"; el.textContent = out.broj; });
      loadStats();
    } else if (out.error === "duplicate") {
      setMsg("S ovom e-mail adresom već postoji prijava.", "warn");
    } else {
      setMsg(out.message || "Prijava nije prošla. Pokušaj ponovo.", "err");
    }
  } catch (err) {
    setMsg("Prijava nije poslana zbog problema s vezom. Pokušaj ponovo ili piši na memorijal.djemalkasumovic@gmail.com.", "err");
  } finally {
    if (document.body.contains(btn)) { btn.disabled = false; btn.textContent = "Pošalji prijavu"; }
  }
});

// ---------- privremene prijave e-mailom (FormSubmit.co) ----------
async function submitByEmail(data) {
  if (data.website) return;
  btn.disabled = true; btn.textContent = "Šaljem prijavu…"; setMsg("");
  try {
    const res = await fetch("https://formsubmit.co/ajax/" + EMAIL_MODE_TO, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: "Nova prijava: " + data.ime + " (" + data.grad + ")",
        _template: "table",
        _captcha: "false",
        _replyto: data.email,
        _autoresponse: "Pozdrav " + data.ime + ", tvoja prijava za 3. Memorijal Đemal Kasumović (ultramaraton 6 sati, subota 6. 2. 2027., start u 10:00, atletska staza Univerziteta „Džemal Bijedić“, Mostar) je zaprimljena. Startni broj s čipom preuzimaš na dan utrke od 09:00. Ako se ne možeš pojaviti, odgovori na ovaj e-mail. Vidimo se na stazi!",
        "Ime i prezime": data.ime, "Spol": data.spol, "Godina rođenja": data.godiste,
        "Grad": data.grad, "Država": data.drzava, "Klub": data.klub || "–",
        email: data.email, "Telefon": data.telefon,
      }),
    });
    const out = await res.json().catch(() => ({}));
    if (res.ok && String(out.success) === "true") {
      form.innerHTML = `
        <div class="success">
          <p class="big">Vidimo se na startu</p>
          <span class="num">Prijava zaprimljena</span>
          <p>Hvala, ${esc(data.ime)}! Potvrdu smo poslali na <b>${esc(data.email)}</b>. Ako je ne vidiš, pogledaj u spam.</p>
          <p>Podijeli utrku s ekipom i prati novosti na
            <a href="https://www.instagram.com/memorijal_djemal_kasumovic/" target="_blank" rel="noopener">Instagramu</a>.</p>
        </div>`;
    } else {
      setMsg("Prijava nije poslana. Pokušaj ponovo za par minuta ili piši na " + EMAIL_MODE_TO + ".", "err");
    }
  } catch (err) {
    setMsg("Prijava nije poslana zbog problema s vezom. Pokušaj ponovo ili piši na " + EMAIL_MODE_TO + ".", "err");
  } finally {
    if (document.body.contains(btn)) { btn.disabled = false; btn.textContent = "Pošalji prijavu"; }
  }
}
