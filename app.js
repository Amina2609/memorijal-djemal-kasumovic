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
// Prijave (i lista čekanja) zatvorene: stavi false da se ponovo otvore
const REGISTRATION_CLOSED = false;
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
function renderCount(count, waitlist, full) {
  if (REGISTRATION_CLOSED) {
    registered = count;
    $$("[data-count]").forEach((el) => (el.textContent = pad(count, 3)));
    $$("[data-meter]").forEach((el) => (el.style.width = Math.min(100, (count / CAPACITY) * 100) + "%"));
    closeRegistration();
    return;
  }
  registered = count;
  const left = full ? 0 : Math.max(0, CAPACITY - count);
  $$("[data-left]").forEach((el) => (el.textContent = left));
  $$("[data-count]").forEach((el) => (el.textContent = pad(count, 3)));
  $$("[data-meter]").forEach((el) => (el.style.width = Math.min(100, (count / CAPACITY) * 100) + "%"));
  if (left === 0) { stopShuffle(); $$("[data-bib-num]").forEach((el) => (el.textContent = "–––")); }
  const spots = $(".hero-spots");
  if (left === 0) {
    document.body.classList.add("is-full");
    $$(".hero-bib .bib-name").forEach((el) => (el.textContent = "Lista čekanja je otvorena"));
    spots.innerHTML = "<b>Popunjeno!</b> Prijavi se na listu čekanja.";
    $(".hero-cta .btn").textContent = "Lista čekanja";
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

// ---------- odakle dolaze trkači + pretraga ----------
const fold = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().trim();
const titleCase = (s) => s.trim().toLowerCase().replace(/(^|[\s-])\S/g, (m) => m.toUpperCase());
function topNames(values) {
  // grupiše "Citluk" i "Čitluk", prikazuje najčešći oblik imena
  const groups = new Map();
  values.filter((v) => String(v || "").trim()).forEach((v) => {
    const k = fold(v);
    if (!groups.has(k)) groups.set(k, new Map());
    const g = groups.get(k); const name = titleCase(String(v));
    g.set(name, (g.get(name) || 0) + 1);
  });
  return [...groups.values()].map((g) => {
    const names = [...g.entries()].sort((a, b) => b[1] - a[1] || (b[0].length - a[0].length));
    return { name: names[0][0], count: names.reduce((s, x) => s + x[1], 0) };
  }).sort((a, b) => b.count - a.count);
}
function renderOrigin(list) {
  const box = $("#origin");
  if (!list || list.length < 3) { box.hidden = true; return; }
  const cities = topNames(list.map((r) => r.grad));
  const countries = topNames(list.map((r) => r.drzava));
  const clubs = topNames(list.map((r) => r.klub));
  // bosanski oblici: 1 grad, 2–4 grada, 5+ gradova
  const form = (n, one, few, many) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many; };
  const setNum = (id, n, words) => { $(id).textContent = n; $(id).nextElementSibling.textContent = form(n, ...words); };
  setNum("#o-runners", list.length, ["trkač", "trkača", "trkača"]);
  setNum("#o-cities", cities.length, ["grad", "grada", "gradova"]);
  setNum("#o-countries", countries.length, ["država", "države", "država"]);
  setNum("#o-clubs", clubs.length, ["klub", "kluba", "klubova"]);
  const max = cities[0].count;
  const top = cities.slice(0, 6);
  const rest = cities.slice(6).reduce((s, c) => s + c.count, 0);
  if (rest) top.push({ name: "Ostali gradovi", count: rest, other: true });
  $("#o-bars").innerHTML = top.map((c) =>
    `<li${c.other ? ' class="other"' : ""}><span class="o-name">${esc(c.name)}</span><span class="o-bar"><i style="width:${Math.max(4, (c.count / max) * 100)}%"></i></span><b>${c.count}</b></li>`
  ).join("");
  box.hidden = false;
}
let allRows = [];
function filterList() {
  const q = fold($("#list-search").value);
  let shown = 0;
  allRows.forEach(({ tr, text }) => { const hit = !q || text.includes(q); tr.hidden = !hit; if (hit) shown++; });
  let none = $("#list-none");
  if (!shown && q) {
    if (!none) { none = document.createElement("tr"); none.id = "list-none"; none.innerHTML = '<td colspan="4" class="empty"></td>'; $("#list-body").appendChild(none); }
    none.firstChild.textContent = "Nema trkača koji odgovara pretrazi.";
    none.hidden = false;
  } else if (none) none.hidden = true;
}
$("#list-search").addEventListener("input", filterList);

function renderList(list) {
  const body = $("#list-body");
  if (!list || !list.length) {
    body.innerHTML = `<tr><td colspan="4" class="empty">Još nema prijava. Prvi prijavljeni dobija startni broj 001.</td></tr>`;
    return;
  }
  $("#list-count").textContent = `${list.length} od ${CAPACITY} prijavljenih`;
  takenNumbers = new Set(list.map((r) => Number(r.broj)).filter(Boolean));
  // najnovija prijava na vrhu; redni broj ostaje broj prijave
  const shown = list.map((r, i) => ({ ...r, n: i + 1 })).reverse();
  body.innerHTML = shown.map((r) => {
    const place = esc(r.grad) + (r.drzava && r.drzava !== "Bosna i Hercegovina" ? ", " + esc(r.drzava) : "");
    return `<tr><td>${esc(r.broj) || pad(r.n, 3)}</td><td>${esc(r.ime)}</td><td>${place}</td><td>${esc(r.klub) || "–"}</td></tr>`;
  }).join("");
  allRows = [...body.querySelectorAll("tr")].map((tr, i) => ({ tr, text: fold([shown[i].ime, shown[i].grad, shown[i].drzava, shown[i].klub].join(" ")) }));
  renderOrigin(list);
  filterList();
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

// ---------- prijave zatvorene ----------
function closeRegistration() {
  document.body.classList.add("is-full");
  stopShuffle();
  $$("[data-bib-num]").forEach((el) => (el.textContent = "–––"));
  $$(".hero-bib .bib-name").forEach((el) => (el.textContent = "Vidimo se 6. februara"));
  const spots = $(".hero-spots");
  if (spots) spots.innerHTML = "<b>Prijave su zatvorene.</b> Svih 100 mjesta je popunjeno.";
  const heroBtn = $(".hero-cta .btn");
  if (heroBtn) { heroBtn.textContent = "Startna lista"; heroBtn.href = "#lista"; }
  const navBtn = $(".nav-links a.btn");
  if (navBtn) { navBtn.textContent = "Startna lista"; navBtn.href = "#lista"; }
  const lead = $(".signup-lead");
  if (lead) lead.textContent = "Vidimo se u subotu, 6. februara, u 10:00.";
  const h = $("#prijava .h2");
  if (h) h.innerHTML = "Vidimo se<br>na startu";
  $$(".bib-live").forEach((el) => (el.hidden = true));
  const f = $("#form");
  if (f && !f.dataset.closed) {
    f.dataset.closed = "1";
    f.innerHTML = `
      <div class="success">
        <p class="big">Prijave su zatvorene</p>
        <span class="num">100 / 100</span>
        <p>Svih 100 mjesta je popunjeno, a prijave i lista čekanja su zatvorene. Hvala svima na odzivu!</p>
        <p>Pogledaj <a href="#lista">startnu listu</a> i prati novosti na
          <a href="https://www.instagram.com/memorijal_djemal_kasumovic/" target="_blank" rel="noopener">Instagramu</a>.</p>
      </div>`;
  }
}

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

// zatvaranje prijava na kraju, nakon što su svi događaji postavljeni
if (REGISTRATION_CLOSED) closeRegistration();
