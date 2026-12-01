# Web stranica – 3. Memorijal Đemal Kasumović

## Sadržaj mape
- `index.html`, `styles.css`, `app.js` – cijela stranica (statička, bez servera)
- `img/hero.jpg` – **dodajte** najbolju fotografiju sa staze (vodoravna, min. 1920 px širine)
- `img/og-image.jpg` – **dodajte** plakat 1200×630 px (pojavljuje se kad se link podijeli na Facebooku/WhatsAppu)
- `google-apps-script/Code.gs` – kod koji prijave sprema u Google Sheet

## Korak 1 – Google Sheet (5 minuta)
1. Prijavite se na Google račun **memorijal.djemalkasumovic@gmail.com**.
   (Ako Sheets ne radi: otvorite script.google.com → New project, zalijepite kod i nastavite od koraka 5. Skripta sama napravi tabelu „Prijave 2027“ u Google Driveu.)
2. Napravite novi Google Sheet, nazovite ga npr. „Prijave 2027“.
3. U Sheetu: **Extensions → Apps Script**.
4. Obrišite postojeći kod i zalijepite cijeli sadržaj datoteke `Code.gs`. Spremite (ikona diskete).
5. Gore odaberite funkciju **setup** i kliknite **Run**. Google traži dozvole: Review permissions → odaberite račun → Advanced → Go to … (unsafe) → Allow. Ovo je normalno za vlastite skripte.
6. U Sheetu se pojavi list „Prijave“ sa zaglavljem.

## Korak 2 – Objava skripte
1. U Apps Scriptu: **Deploy → New deployment**.
2. Kliknite zupčanik → **Web app**.
3. Execute as: **Me**. Who has access: **Anyone**.
4. **Deploy** → kopirajte **Web app URL** (završava na `/exec`).
5. U `app.js`, u prvim redovima, zalijepite URL: `const SCRIPT_URL = "https://script.google.com/macros/s/…/exec";`

Ako kasnije mijenjate kod skripte: Deploy → Manage deployments → olovka → Version: New version → Deploy (URL ostaje isti).

## Korak 3 – Objava na Vercelu (besplatno)
**Najlakše (GitHub):**
1. Napravite besplatan račun na github.com, novi repozitorij (npr. `memorijal-kasumovic`) i uploadajte sve datoteke iz ove mape (Add file → Upload files).
2. Na vercel.com se prijavite preko GitHuba → **Add New → Project** → odaberite repozitorij → **Deploy**.
3. Dobijete adresu npr. `memorijal-kasumovic.vercel.app`. Naziv možete promijeniti u Settings → Domains.

Svaka izmjena na GitHubu automatski se objavi za ~30 sekundi.

**Alternativa bez GitHuba:** app.netlify.com/drop – samo prevucite mapu u preglednik.

## Upravljanje prijavama
- Sve prijave su u Sheetu, kolona **Status**: `Prijavljen`, `Lista čekanja`, `Odjavljen`.
- **Odjava:** promijenite status u `Odjavljen`. Zatim prvoj osobi s liste čekanja promijenite status u `Prijavljen` i pošaljite joj e-mail.
- Javna lista na stranici prikazuje samo ime, grad, državu i klub – e-mail, telefon i godište ostaju privatni.
- Gmail limit: ~100 automatskih e-mailova dnevno (dovoljno za 100 mjesta).
- Ista e-mail adresa ne može se prijaviti dvaput.

## Grafike za mreže
- `promo/objava-prijave-otvorene.jpg` – Instagram/Facebook objava (1080×1350)
- `promo/story-prijave-otvorene.jpg` – Instagram/Facebook story (1080×1920)
- `img/og-image.jpg` – slika koja se prikaže kad se link podijeli (1200×630)

Ako Vercel adresa nije `memorijal-djemal-kasumovic.vercel.app`, promijenite je u `index.html` (redovi `og:url` i `og:image`).
