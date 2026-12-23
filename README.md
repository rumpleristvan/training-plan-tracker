# Training Plan Tracker

Edzésterv és tényleges edzések összevetése hetente és összesen, FIT-fájlok alapján. A jelenlegi terv: **Hal Higdon – Novice 1** (maraton, 18 hét). A felépítés más tervekkel is bővíthető.

**App:** https://rumpleristvan.github.io/training-plan-tracker/

Minden a böngészőben történik, a fájlok nem kerülnek fel sehova. Telepíthető (PWA), és offline is működik. Az app nem áll kapcsolatban Hal Higdonnal; az eredeti terv: [halhigdon.com](https://www.halhigdon.com/training-programs/marathon-training/novice-1-marathon/).

## Használat

1. **Beállítások:** add meg a terv kezdetét vagy a verseny napját.
2. **Edzés feltöltése (FIT):** egyszerre több fájl is választható. Strava weben (iPhone-on Safari → aA → Asztali webhely kérése): az aktivitás → ⋯ → **Export Original**.
3. **Hét, Terv, Összesítés:** itt látszik, hogyan állsz a tervhez képest. Egy napra koppintva a terv módosítható; az eredeti megmarad.
4. **Beállítások → Mentés fájlba:** az adatok csak az adott eszközön vannak meg, ezért időnként érdemes menteni. Másik eszközre is így vihetők át.

## Telepítés

Az alkalmazás telepítés nélkül is használható a fenti címen, böngészőből. Telepítve saját ikonnal indul, és az első megnyitás után internet nélkül is működik. Minden a készüléken történik, semmi nem kerül fel sehova.

iPhone-on, iPaden és a Mac Dockjában a telepített app a Safaritól külön tárolja az adatokat, ezért előbb telepítsd, és utána tölts fel edzést. Ha már van feltöltött edzésed a böngészőben, a **Beállítások → Mentés fájlba**, majd a telepített appban a **Visszatöltés** gombbal viheted át.

### iPhone / iPad

1. Nyisd meg a címet **Safariban** (iPhone-on csak Safariból lehet a kezdőképernyőre tenni).
2. Koppints a **Megosztás** gombra (négyzet felfelé mutató nyíllal).
3. Válaszd a **Főképernyőhöz adás** pontot, majd a **Hozzáadás** gombot.
4. Nyisd meg egyszer az ikonról internetkapcsolattal; utána offline is indul.

Használat: az **Edzés feltöltése (FIT)** gombbal a **Fájlok** appból választod ki a Strava-exportot. A mentésfájlt a megosztás menüből a **Mentés a Fájlokba** ponttal teheted el.

### Android

1. Nyisd meg a címet **Chrome-ban**.
2. Ha alul megjelenik az **Alkalmazás telepítése** sáv, koppints rá. Ha nem, a jobb felső **⋮** menüben válaszd az **Alkalmazás telepítése** pontot (régebbi Chrome-ban: **Hozzáadás a kezdőképernyőhöz**).
3. Erősítsd meg a **Telepítés** gombbal. Az app az alkalmazások közé és a kezdőképernyőre kerül.

Samsung Internet böngészőben: menü (☰) → **Oldal hozzáadása** → **Kezdőképernyő**.

Használat: a FIT-fájlt a **Letöltések** mappából választhatod ki; a mentésfájl is oda kerül.

### Mac / Windows

- **Chrome vagy Edge:** a címsor jobb szélén megjelenő telepítés ikon (monitor lefelé mutató nyíllal), vagy menü → **Mentés és megosztás** / **Alkalmazások** → **Telepítés**.
- **Safari (macOS Sonoma vagy újabb):** **Fájl** menü → **Hozzáadás a Dockhoz**.

A telepített app saját ablakban indul, böngészősáv nélkül. A FIT-fájlt a gombbal vagy fogd-és-vidd módszerrel adhatod meg.

### Frissítés

Új verzió a `main` ágra feltöltés után néhány perccel kikerül; a telepített app a következő, internettel történő megnyitáskor magától frissül.

## Hogyan hasonlít össze?

- A hét futásait a hét tervezett futásaihoz rendeli. Az aznapi futások összeadódnak, és azt a párosítást választja, amelyben a legkisebb az eltérés: egy nap csúszás annyit ér, mint 15% távkülönbség. A párosítás az **Edzések** fülön átírható.
- **Km:** a hét minden futása számít, a terven felüli is.
- **Edzések:** 90%-tól teljesült, 50%-tól részben, 110% felett túlteljesítve. A határok állíthatók.
- **Hosszú futások:** külön szám, mindegyik legfeljebb a tervezett távjáig számít, így sok rövid futás nem takarja el a kimaradt hosszút.
- **Keresztedzés:** a hét bármelyik nem futó edzése teljesíti, vagy kézzel jelölhető.
- Az állás csak az eddig esedékes edzésekhez mér; a mai edzés akkor számít bele, ha már megvolt.
- A verseny külön szerepel, a kilométere nincs az összesítésben.
- Ugyanarról az edzésről két felvétel (például óra és pulzuspánt) csak egyszer számít; az marad meg, amelyikben van táv.

## Projekt

```
src/plan/plans.ts     edzéstervek (új terv: egy elem a PLANS listában)
src/plan/compare.ts   terv és tény összevetése
src/plan/state.ts     tárolt adatok, mentés és visszatöltés
src/plan/dates.ts     naptári napok
src/fit/fit.ts        FIT-olvasó (a swim-fit-merger repóból)
src/fit/workouts.ts   edzés adatai egy FIT-fájlból (triatlonból sportonként)
src/ui/               felület (magyar), grafikonok
public/               manifest, service worker, ikonok (scripts/make_icons.py)
tests/                tesztek szintetikus FIT-fájlokkal
```

```
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

A `main` ágra feltöltés után a GitHub Actions lefuttatja a típusellenőrzést, a teszteket és a fordítást, majd kirakja az oldalt GitHub Pagesre. Saját FIT- vagy mentésfájl soha ne kerüljön a repóba.
