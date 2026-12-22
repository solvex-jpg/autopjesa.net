# AUTOPJESA.NET

Marketplace për pjesë veturash dhe pajisje servisi. Faqja është ndërtuar me HTML, CSS dhe JavaScript pa framework, me një server Node.js për llogaritë, njoftimet, porositë dhe integrimin opsional të Paysera.

## Kërkesat

- Node.js 18 ose më i ri
- npm (vjen bashkë me Node.js)

## Nisja lokalisht

```sh
npm start
```

Hap `http://127.0.0.1:8787` në shfletues. Për port ose host tjetër vendos `PORT` dhe `HOST` si variabla mjedisi.

Për konfigurim lokal, kopjo shembullin dhe plotëso vlerat vetëm në `.env`:

```sh
cp .env.example .env
```

Mos e dërgo `.env` në GitHub. `.env.example` përmban vetëm vlera shembull.

## Të dhënat dhe llogaritë

Backend-i lokal ruan llogaritë, sesionet, porositë dhe njoftimet te `data/`. Kjo dosje përjashtohet nga Git. Të dhënat ruhen lokalisht në server dhe nuk sinkronizohen mes serverëve. Para përdorimit publik, zëvendëso ruajtjen me skedarë me databazë të qëndrueshme dhe vendose serverin pas HTTPS.

## Verifikimi me dy hapa gjatë hyrjes

Përdoruesi mund ta aktivizojë te **Llogaria → Profili dhe siguria → Verifikimi me dy hapa**. Për ta aktivizuar ose çaktivizuar, konfirmon fjalëkalimin dhe kodin që merr në emailin e regjistruar. Ky ndryshim i mbyll sesionet e tjera. Kur verifikimi është aktiv, ndryshimi i emailit kërkon çaktivizimin paraprak të tij.

Pas fjalëkalimit të saktë, vetëm llogaritë me këtë opsion aktiv marrin një kod 6-shifror nga `noreply@autopjesa.net`. Kodi vlen 5 minuta dhe përdoret vetëm një herë. Ridërgimi lejohet pas 60 sekondash dhe e zëvendëson kodin e mëparshëm. Brenda 15 minutash lejohen deri në 5 dërgime për adresë. Pas 5 gabimeve radhazi duhet të pritet. Rifillimi i procesit Node i skadon kodet në pritje. Për disa procese nevojitet ruajtje e përbashkët me përditësime atomike, si te funksioni i Netlify.

### Para publikimit

1. Në Brevo, [autentiko domenin](https://help.brevo.com/hc/en-us/articles/12163873383186) `autopjesa.net`. Te Namecheap → Advanced DNS → Host Records vendos vlerat e sakta që jep Brevo për kodin e verifikimit dhe DKIM. Kontrollo DMARC. Nëse ka një rekord `_dmarc`, ruaj politikën ekzistuese dhe shmang një rekord të dytë. Lëri të paprekura MX, SPF dhe Email Forwarding në Namecheap.
2. Shto dhe verifiko dërguesin `Autopjesa.net <noreply@autopjesa.net>` në Brevo. Kontrollo që llogaria të lejojë email transaksional dhe të ketë kuotë të mjaftueshme.
3. Ruaj çelësin API të Brevo si `BREVO_API_KEY` vetëm në server. Shërbimi systemd i këtij projekti lexon `/etc/autopjesa.env`. Për zhvillim lokal përdor `.env`, ndërsa në Netlify kufizoje te Functions në mjedisin përkatës. Mos vendos çelësa në GitHub, në shfletues ose në konfigurim publik.
   Në një server Linux mund ta ruash çelësin në skedar privat jashtë dosjes së faqes, me leje leximi vetëm për llogarinë e shërbimit. Vendose shtegun e plotë te `BREVO_API_KEY_FILE`. Kur ky opsion ka vlerë, ai ka përparësi. Nëse skedari mungon ose nuk lexohet, dërgimi ndalet. Për të ndërruar çelësin, zëvendëso skedarin në mënyrë atomike.
4. Ekzekuto `npm test` për skenarët me email të simuluar. Në një mjedis prove me HTTPS dhe me adresën tënde, provo aktivizimin, daljen, hyrjen nga një dritare private dhe çaktivizimin. Kontrollo dërguesin, kohën e mbërritjes dhe dosjen Spam. Pastaj provo edhe një llogari pa këtë opsion.
5. Publiko së bashku faqen dhe API-në vetëm pasi të funksionojë dërgimi. Kontrollo paraprakisht llogaritë që kanë tashmë `twoFactor` aktiv. Kur shërbimi i emailit mungon, ato nuk mund ta përfundojnë hyrjen. Mos e çaktivizo kontrollin automatikisht në rast gabimi.

Ky opsion vlen për hyrjen në llogari. Regjistrimi i ri ka procesin e vet të veçantë, të përshkruar më poshtë.

## Paysera

Pagesat e promovimeve kërkojnë këto variabla private:

- `PAYSERA_PROJECT_ID`
- `PAYSERA_PROJECT_PASSWORD`
- `PAYMENT_PUBLIC_URL`
- `PAYMENT_TEST=1` për ambientin testues

Konfiguroji në `.env` lokalisht ose në panelin e hosting-ut. Mos i vendos në JavaScript, HTML, `netlify.toml`, apo në GitHub.

## GitHub dhe hosting

Projekti mund të ngarkohet në GitHub si repo private ose publike. Mos përfshi `.env`, `data/`, apo të dhëna reale të përdoruesve.

Faqja statike mund të publikohet veçmas, por `server.js` është server Node.js i vazhdueshëm. Netlify nuk e nis këtë server si proces të zakonshëm: API-ja duhet përshtatur në Netlify Functions dhe ruajtja në skedarë duhet kaluar në databazë para se llogaritë dhe porositë të punojnë në hosting.

## Gjendja e verifikimit

- Regjistrimi me email aktualisht përdor kod demonstrues; nuk dërgohet email verifikimi.
- Pagesat Paysera nuk punojnë derisa të vendosen kredencialet e projektit dhe URL-ja publike HTTPS.
- Moderimi i kërkesave për verifikim biznesi dhe raportimeve të njoftimeve ose shitësve hapet në panelin e llogarisë së administratorit. Cakto adresat e administratorëve me variablën private `AUTOPJESA_ADMIN_EMAILS` (adresat ndahen me presje), p.sh. `admin@example.com`.
- Bizneset e miratuara marrin shenjën publike “Biznes i verifikuar”. Kjo shenjë vlen për verifikimin e biznesit dhe nuk zëvendëson verifikimin e emailit.

## Veçoritë e faqes

- Pamja e përditësuar përfshihet në `modern.css` dhe `website.css`; sjellja plotësuese është në `website.js`. Fotot dhe videot që ngarkohen si njoftime mbeten në format katror 1:1.
- Shitësit mund të publikojnë story me foto. Story-t shfaqen për 24 orë; biseda e nisur prej story-t mbetet te bisedat edhe pas skadimit. Ruajtja në backend funksionon vetëm kur faqja shërbehet nga `server.js`.
- Paketa aktive e promovimit përcaktohet nga porositë e konfirmuara me pagesë. Kufijtë e story-ve janë 5 për llogaritë pa pagesë, 10 Highlights për Premium dhe pa kufi Highlights për Elite. Promovimi i një njoftimi aktivizohet nga administratori pas verifikimit manual të pagesës; nuk kryhet pagesë automatike nga ky panel.
- Ditari privat i servisit (`servicebook.js`) ruan veturat, kilometrat dhe shënimet e servisit për llogarinë e kyçur. Vetura e zgjedhur mund të përdoret si filtër kërkimi.
- Ndjekja e shitësit dhe njoftimet për ndryshimet e një njoftimi (`notifications.js`) ruhen në backend dhe shfaqen brenda faqes. Nuk dërgohen email ose njoftime push.
- **Ruaj kërkimin** merr filtrat nga faqja. Blerësi mund të caktojë çmimet, qytetin dhe stokun. Te **Kërkimet e mia** mund të shikojë përputhjet, të ndryshojë kriteret, t'i ndalojë njoftimet ose ta fshijë kërkimin. Njoftimi dërgohet kur një pjesë përputhet për herë të parë ose rikthehet brenda kritereve.
- **Historiku i çmimit** tregon deri në 365 çmime të regjistruara për postim. Te një pjesë pa stok ose te produktet e shitura në profil mund të kërkosh njoftim një herë kur pjesa të rikthehet në stok.
- **Bëj ofertë** hap negocimin për një copë. Te **Ofertat e mia** secila palë mund të përgjigjet kur është radha e saj. Blerësi konfirmon porosinë me çmimin e pranuar, pa postë e montim. Oferta përdoret vetëm një herë.
- **Statistikat e mia** numërojnë shikuesit, ruajtjet dhe vizitorët e profilit. Një llogari ose shfletues pa llogari numërohet vetëm një herë për pjesë ose profil. **Shitësi i muajit** rendit sipas porosive të përfunduara gjatë muajit, pastaj mesatares dhe numrit të vlerësimeve. Për porositë e vjetra pa datë përfundimi përdoret data e krijimit.
- **Krahaso** llogarit totalin për një copë me mënyrën e marrjes dhe montimin që zgjedh për secilin shitës. Ky është krahasim i kostove; dorëzimi dhe montimi konfirmohen me shitësin.
- `AUTOPJESA_ADMIN_EMAILS` kufizon moderimin te administratorët. Paneli mundëson shqyrtimin e raportimeve/verifikimeve dhe aktivizimin e promovimit 7, 14, 21 ose 30 ditë pasi administratori të ketë konfirmuar pagesën.
- Këto shtesa ruajnë backend-in ekzistues Node.js. Ato nuk e kthejnë vetë shërbimin në një backend të përshtatshëm për Netlify; për hosting duhet përshtatur API-ja dhe databaza siç shpjegohet më sipër.

## Funksionet e tregut

Nis serverin me `node server.js` dhe hap adresën që ai shfaq. Për një port tjetër përdor p.sh. `PORT=8790 node server.js`. Hapja e HTML-së si skedar nuk lidh funksionet që kërkojnë llogari me serverin.

- Te kamera në kërkim, fotografia krahasohet në shfletues me pamjet e katalogut. Renditja përdor formën, skajet dhe ngjyrat. Përputhjen teknike kontrolloje me kodin OEM dhe me shitësin.
- Te **Kërkesat → Gjeje pjesën për mua** njoftohen shitësit e përputhur me stok. Shitësi zgjedh produktin dhe çmimin e ofertës. Pas zgjedhjes së ofertës, blerësi duhet ta konfirmojë porosinë.
- Te **Llogaria → Rezervime dhe përputhje** shfaqen kërkesat dhe vendimet. Pas miratimit rezervohet një copë për 24 orë. Porosia e zbrit stokun dhe refuzimi nga shitësi e rikthen atë një herë.
- Te **Llogaria → Dyqani im** cakto adresën publike, kufirin e stokut, kuponët dhe zbritjet sipas sasisë. Çmimi llogaritet në server sipas zbritjes më të madhe. Ofertat e pranuara përdorin çmimin e negociuar. Posta dhe montimi janë veçmas.
- Importi lexon fletën e parë të XLSX ose CSV sipas shembullit të shkarkueshëm. Kufiri është 300 rreshta dhe 4 MB për skedar. Publikimi bëhet pas kontrollit të të dhënave.
- Për pamjen 360° ngarko 4–16 foto katrore të numërtuara në rend këndor. Bisedat mbështesin foto, video deri në 15 sekonda dhe audio. Skedarët e bisedave ruhen në dosjen private të serverit.
- Njoftimet Web Push aktivizohen nga zilja për secilën pajisje. Për përdorim publik kërkohet HTTPS dhe shërbimi i faqes, API-së dhe punëtorit `sw.js` në të njëjtën origjinë. Vendos `PUSH_CONTACT` me adresën e kontaktit të administratorit në formatin `mailto:`. Dalja nga llogaria çaktivizon abonimin e atij sesioni.
- Ruaje dosjen private `data/` në hapësirë të qëndrueshme me kopje rezervë. Përfshin skedarët e përdoruesve, sesionet dhe çelësin privat të njoftimeve. Mos e publiko si përmbajtje statike. Ky version përdor një proces Node dhe skedarë JSON.

Ekzekuto `node --test market.test.js` për provën me tri llogari të përkohshme. Testi përdor dosje të izoluar dhe simulon dërgimin Web Push.

### Qendra ime

Modulet e tregut kërkojnë serverin Node me ruajtje të përhershme. Publikimi i vetëm i skedarëve statikë ose funksionet e llogarive në Netlify nuk e zëvendësojnë atë.

- Te `AUTOPJESA_ADMIN_IDS` në konfigurimin privat të serverit shëno vetëm ID-të e llogarive ekzistuese të pronarëve, të ndara me presje. Kontrollo identitetin përpara caktimit. Rinis shërbimin dhe hap **Llogaria ime → Qendra ime → Administrimi**. Për të parë vetëm emrin publik dhe ID-në në server përdor `node -e "for(const a of require('./data/accounts.json')) console.log(a.username,a.id)"` nga dosja e projektit. Mos publiko të dhënat e llogarive ose skedarin .env.
- Vlerësimet lidhen me porositë e përfunduara. Lejohet një koment për blerës, produkt e shitës me një foto opsionale katrore. Pikët e blerjes janë veçmas nga Collect dhe nuk kanë vlerë monetare.
- Te **Stafi** cakto qasje për stok ose termine. Skanimi me kamerë kërkon BarcodeDetector dhe lidhje të sigurt. Mund të përdoret edhe lexues USB ose tastiera.
- Reklamat 7-ditore përdorin Paysera dhe shfaqen pas miratimit dhe konfirmimit të pagesës. Testo me mjedisin provues përpara aktivizimit. Kërkimi me foto përdor MobileNet në pajisje. Përshkrimi përdor LanguageModel kur shfletuesi ka modelin gati, me draft bazë nga formulari në pajisjet e tjera.
