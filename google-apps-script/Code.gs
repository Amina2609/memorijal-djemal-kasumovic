/**
 * Prijave za 3. Memorijal Đemal Kasumović
 * Google Apps Script backend: sprema prijave u Google Sheet,
 * broji mjesta, vodi listu čekanja i šalje potvrdu e-mailom.
 *
 * Postavljanje: vidi UPUTE.md
 */

const CAPACITY = 100;
const SHEET_NAME = "Prijave";
const ORGANIZER_EMAIL = "memorijal.djemalkasumovic@gmail.com";
const HEADERS = ["Vrijeme prijave", "Status", "Ime i prezime", "Spol", "Godina rođenja",
                 "Grad", "Država", "Klub", "E-mail", "Telefon", "Startni broj", "Broj poslan mailom"];
const COL_BROJ = 11; // kolona K: startni broj
const COL_MAIL = 12; // kolona L: "da" kad je trkač dobio mail sa svojim brojem
// Ukupno CAPACITY (100) mjesta. Brojevi 1–RESERVED (001–010) su organizatorovi:
// nikad se ne izvlače, organizator ih ručno upisuje u tabelu (npr. trkačima s liste čekanja).
// Online prijave izvlače nasumičan slobodan broj od RESERVED+1 do CAPACITY (011–100),
// pa online ima CAPACITY - RESERVED (90) mjesta; nakon toga prijave idu na listu čekanja.
const RESERVED = 10;
const ONLINE_CAP = CAPACITY - RESERVED;
const isReserved_ = (r) => { const n = Number(r[COL_BROJ - 1]); return n >= 1 && n <= RESERVED; };
// Statusi: "Prijavljen", "Lista čekanja", "Odjavljen" (Odjavljen upisujete ručno u Sheetu)

// Radi i kad je skripta otvorena iz Sheeta (Extensions → Apps Script)
// i kad je napravljena direktno na script.google.com: tada sama napravi tabelu.
function getSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id);
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    ss = SpreadsheetApp.create("Prijave 2027 – Memorijal Đemal Kasumović");
    ss.getSheets()[0].setName(SHEET_NAME);
  }
  props.setProperty("SHEET_ID", ss.getId());
  return ss;
}

function getSheet_() {
  const ss = getSpreadsheet_();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) sh = ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  HEADERS.forEach((h, i) => { if (sh.getRange(1, i + 1).getValue() === "") sh.getRange(1, i + 1).setValue(h); });
  sh.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold").setBackground("#0a1a4a").setFontColor("#ffffff");
  return sh;
}

function rows_() {
  const sh = getSheet_();
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, HEADERS.length).getValues() : [];
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Sprječava da neko upiše formulu u Sheet (npr. "=IMPORTXML(...)")
function clean_(v, max) {
  let s = String(v == null ? "" : v).trim().slice(0, max || 100);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s;
}

const pad3_ = (n) => ("00" + n).slice(-3);

// Svaki "Prijavljen" bez važećeg broja (nova prijava, prebačen s liste čekanja,
// ili broj koji već ima neko drugi) dobije nasumičan slobodan broj.
// Brojevi odjavljenih se oslobađaju.
function assignNumbers_(sh, all) {
  const taken = new Set();
  const need = [];
  all.forEach((r, i) => {
    if (r[1] !== "Prijavljen") return;
    const n = Number(r[COL_BROJ - 1]);
    if (n >= 1 && n <= CAPACITY && !taken.has(n)) taken.add(n);
    else need.push(i);
  });
  need.forEach((i) => {
    const free = [];
    for (let n = RESERVED + 1; n <= CAPACITY; n++) if (!taken.has(n)) free.push(n);
    if (!free.length) return;
    const n = free[Math.floor(Math.random() * free.length)];
    taken.add(n);
    all[i][COL_BROJ - 1] = n;
    sh.getRange(i + 2, COL_BROJ).setValue(n);
  });
  return all;
}

function summary_(all) {
  const registered = all.filter(r => r[1] === "Prijavljen");
  const waiting = all.filter(r => r[1] === "Lista čekanja");
  return {
    count: registered.length,
    full: registered.filter(r => !isReserved_(r)).length >= ONLINE_CAP,
    waitlist: waiting.length,
    capacity: CAPACITY,
    // javna lista: startni broj, ime, grad, država i klub (bez e-maila, telefona i godine)
    list: registered
      .map(r => ({ broj: Number(r[COL_BROJ - 1]) || 0, ime: r[2], grad: r[5], drzava: r[6], klub: r[7] }))
      .sort((a, b) => a.broj - b.broj)
      .map(x => Object.assign(x, { broj: x.broj ? pad3_(x.broj) : "" }))
  };
}

function doGet() {
  const lock = LockService.getScriptLock();
  const locked = lock.tryLock(5000);
  try {
    const all = rows_();
    if (locked) assignNumbers_(getSheet_(), all);
    return json_(summary_(all));
  } finally {
    if (locked) lock.releaseLock();
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const d = JSON.parse(e.postData.contents || "{}");

    // zamka za botove
    if (d.website) return json_({ ok: true, status: "Prijavljen", position: 0 });

    const required = ["ime", "spol", "godiste", "grad", "drzava", "email", "telefon"];
    for (const k of required) {
      if (!String(d[k] || "").trim()) return json_({ ok: false, error: "missing", message: "Popuni sva obavezna polja." });
    }
    const email = String(d.email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json_({ ok: false, error: "email", message: "E-mail adresa nije ispravna." });
    if (["M", "Ž"].indexOf(d.spol) === -1) return json_({ ok: false, error: "spol", message: "Odaberi spol." });

    const sh = getSheet_();
    const all = assignNumbers_(sh, rows_());
    const dup = all.some(r => String(r[8]).toLowerCase() === email && r[1] !== "Odjavljen");
    if (dup) return json_({ ok: false, error: "duplicate" });

    const registered = all.filter(r => r[1] === "Prijavljen" && !isReserved_(r)).length;
    const waiting = all.filter(r => r[1] === "Lista čekanja").length;
    const status = registered < ONLINE_CAP ? "Prijavljen" : "Lista čekanja";
    const position = status === "Prijavljen" ? registered + 1 : waiting + 1;

    sh.appendRow([
      new Date(), status, clean_(d.ime, 80), d.spol, clean_(d.godiste, 4),
      clean_(d.grad, 60), clean_(d.drzava, 60), clean_(d.klub, 80), clean_(email, 100), clean_(d.telefon, 30), "", ""
    ]);
    let broj = "";
    if (status === "Prijavljen") {
      const after = assignNumbers_(sh, rows_());
      broj = pad3_(after[after.length - 1][COL_BROJ - 1]);
    }

    try {
      sendConfirmation_(email, String(d.ime).trim(), status, position, broj);
      if (broj) sh.getRange(sh.getLastRow(), COL_MAIL).setValue("da");
    } catch (err) { console.error(err); }

    return json_({ ok: true, status: status, position: position, broj: broj });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: "server", message: "Greška na serveru. Pokušaj ponovo." });
  } finally {
    lock.releaseLock();
  }
}

function sendConfirmation_(email, ime, status, position, broj) {
  const wait = status === "Lista čekanja";
  const subject = wait
    ? "Lista čekanja – 3. Memorijal Đemal Kasumović"
    : "Prijava potvrđena – 3. Memorijal Đemal Kasumović";
  const body = wait
    ? `Pozdrav ${ime},\n\nsva mjesta za online prijavu su popunjena, pa si na listi čekanja pod brojem ${position}.\n` +
      `Ako se oslobodi mjesto, javit ćemo ti se.\n\n`
    : `Pozdrav ${ime},\n\ntvoja prijava za 3. Memorijal Đemal Kasumović je zaprimljena. Tvoj startni broj je ${broj}.\n\n` +
      `ULTRAMARATON 6 SATI\nSubota, 6. 2. 2027. · start u 10:00\nAtletska staza Univerziteta „Džemal Bijedić“, Mostar\n\n` +
      `Startni broj s čipom preuzimaš na dan utrke od 09:00. Brifing je u 09:45, start u 10:00.\n` +
      `Ako se ne možeš pojaviti, javi organizatoru porukom ili na mail memorijal.djemalkasumovic@gmail.com.\n\n`;
  const html = (body + `Vidimo se na stazi!\nOrganizacioni odbor`).replace(/\n/g, "<br>");
  MailApp.sendEmail({
    to: email,
    subject: subject,
    htmlBody: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111729">${html}</div>`,
    name: "Memorijal Đemal Kasumović",
    replyTo: ORGANIZER_EMAIL
  });
}

/**
 * Pokreni ručno (Run → posaljiBrojeve):
 * svakom "Prijavljen" bez broja izvuče broj, pa pošalje mail sa startnim brojem
 * svima kojima još nije poslan (kolona L prazna). Sigurno za pokretanje više puta.
 * Koristi i nakon što nekoga prebaciš s liste čekanja u "Prijavljen".
 */
function posaljiBrojeve() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = getSheet_();
    const all = assignNumbers_(sh, rows_());
    let sent = 0;
    all.forEach((r, i) => {
      if (r[1] !== "Prijavljen" || !r[COL_BROJ - 1] || r[COL_MAIL - 1] === "da") return;
      const email = String(r[8]).trim();
      if (!email) return;
      sendConfirmation_(email, String(r[2]).trim(), "Prijavljen", 0, pad3_(r[COL_BROJ - 1]));
      sh.getRange(i + 2, COL_MAIL).setValue("da");
      sent++;
      console.log("Poslano: " + r[2] + " – broj " + pad3_(r[COL_BROJ - 1]));
    });
    console.log("Ukupno poslano mailova: " + sent);
  } finally {
    lock.releaseLock();
  }
}

/** Pokreni jednom ručno (Run → setup) da se napravi list i odobre dozvole. */
function setup() {
  getSheet_();
  MailApp.getRemainingDailyQuota();
  console.log("Tabela s prijavama: " + getSpreadsheet_().getUrl());
}
