# Fast Tournament

🇬🇧 [English](README.md) · 🇹🇷 **Türkçe**

**Sahne için açık kaynak eleme (bracket) oylama sistemi.** Filmler, oyunlar, şarkılar, yemekler, projeler… ne isterseniz
ikili eşleşmelerle yarıştırın: projeksiyonda büyük maç ekranı, kontrol paneli, telefondan kumanda ve isteğe bağlı
online seyirci oylaması.

- **İstediğiniz sayıda aday** (2–256). Sayı 2'nin kuvveti değilse eksik yerler otomatik **bay** olur.
- **Düzenleme sayfası:** aday ekleme, sürükleyerek sıralama, **görsel / video / logo yükleme**, medya kütüphanesi.
- Maç ekranı, kazanan animasyonu, eleme ağacı, şampiyon ekranı (konfeti).
- Kontrol paneli ve telefon kumandası; hepsi anında senkron.
- Seyirci % + jüri oyu ile puanlama, sonuçları JSON/CSV dışa aktarma.
- **Türkçe ve İngilizce arayüz:** **TR / EN** düğmeleriyle (ya da **L** tuşuyla) değişir; sahne kontrol panelini izler.
- Derleme ve ek paket gerektirmez: HTML, CSS, sade JavaScript ve Node.js. İnternetsiz çalışır.

## Hızlı başlangıç

Gerekli olan tek şey [Node.js](https://nodejs.org) (sürüm 18 ya da üstü).

```bash
git clone https://github.com/Quill006/fast-tournament.git
cd fast-tournament
node server.js
```

Windows'ta `baslat.bat`, macOS/Linux'ta `./baslat.sh` dosyasını çalıştırmanız da yeterli: sunucu başlar ve
düzenleme sayfası açılır.

| Sayfa | Adres | Ne işe yarar |
| --- | --- | --- |
| Düzenleme | <http://localhost:3000/duzenle.html> | Adaylar, görseller, videolar, eşleşmeler |
| Sahne | <http://localhost:3000/> | Projeksiyona yansıtılan ekran |
| Kontrol paneli | <http://localhost:3000/control.html> | Operatör ekranı (sahnede **C**) |
| Telefon kumandası | sunucu penceresinde yazan adres, ör. `http://192.168.1.20:3000/kumanda.html` | Aynı Wi-Fi'den kumanda |

İlk açılışta depoyla gelen **örnek turnuva** ("En iyi meyve", 6 aday) yüklenir. Düzenleme sayfasında
kendi adaylarınızı ekleyip **Kaydet**'e bastığınızda turnuvanız `data/tournament.json` olarak kaydedilir; örnek dosyaya
dokunulmaz ve kendi turnuvanız git'e girmez.

## Turnuvayı kurmak (düzenleme sayfası)

1. **Etkinlik adını** yazın.
2. **+ Aday ekle** ile aday ekleyin ya da görselleri/videoları sayfanın üstüne **sürükleyip bırakın**: her dosya yeni
   bir aday olur, aday adı dosya adından gelir. Aynı adlı bir görsel ve video (`elma.jpg` + `elma.mp4`) tek adayda birleşir.
3. Her adayın kartında:
   - **Görsel** — sahnede ekranın yarısını kaplayan geniş görsel (en iyisi yatay, en az 1920 px, yazısız).
     Dikey görseller için **Görseli kırpmadan göster**'i işaretleyin. **Odak** ile görselin hangi kısmının görüneceğini seçin.
   - **Video** — varsa görselin üstünde sessiz döngüde oynar (mp4/H.264 ya da webm, 20–40 sn önerilir).
   - **Logo** — şeffaf PNG; varsa sahnede adın yerine görünür. Koyu logolar için **Logoya beyaz kontur**.
   - Her alanda **Yükle** (bilgisayardan), **Kütüphane** (daha önce yüklenenler), **Adres** (`https://...` ya da `media/...`),
     **✕** (kaldır) düğmeleri var. Dosyayı doğrudan karta da bırakabilirsiniz.
4. Kartları **sürükleyerek** ya da ↑ ↓ ile sıralayın. **Karıştır** rastgele sıra verir.
   Eşleşmeler sıraya göre kurulur: 1. ile 2., 3. ile 4. aday karşılaşır. Sağdaki **Eşleşmeler** kutusu ilk turu,
   bayları ve maç sayısını gösterir; her maça isteğe bağlı bir "ortak nokta" yazısı ekleyebilirsiniz.
5. **Sahne görünümü** bölümünde etkinlik logosu, VS görseli, oylama QR kodu, özel tur adları ve etkinlik dili ayarlanır.
6. **Kaydet.** Açık olan sahne, panel ve kumanda sayfaları kendiliğinden yenilenir.
   Devam eden bir turnuvada adaylar değiştiyse sonuçların sıfırlanıp sıfırlanmayacağı sorulur.

Yüklenen dosyalar `media/` klasörüne kaydedilir. Sunucu yalnızca bu bilgisayardan (ya da kumanda PIN'iyle) dosya ve
turnuva kaydına izin verir.

### Baylar

Aday sayısı 2'nin kuvveti değilse (ör. 6, 10, 20) ağaç bir üst kuvvete tamamlanır ve bazı adaylar ilk turu
**bay** geçer: rakipleri yoktur, doğrudan ikinci tura çıkarlar. Baylar ağaca eşit dağıtılır, sahnede gösterilmez ve
gezinmede atlanır. Maç numaraları yalnızca oynanan maçları sayar; N aday her zaman N−1 maçta biter.

| Aday | Maç | Bay | Tur |
| --- | --- | --- | --- |
| 6 | 5 | 2 | 3 |
| 12 | 11 | 4 | 4 |
| 20 | 19 | 12 | 5 |
| 64 | 63 | 0 | 6 |
| 100 | 99 | 28 | 7 |

## Sahne günü

1. Bilgisayarı projeksiyona bağlayıp ekranı **genişlet** modunda kullanın.
2. `baslat.bat` (ya da `node server.js`) ile sunucuyu başlatın. Sahneyi projeksiyon ekranına taşıyıp **F** ile tam ekran yapın.
3. **C** ile kontrol panelini açıp bilgisayar ekranında tutun. Panelin üstünde "Sahne bağlı", telefon adresi ve PIN görünür.
4. Telefonda o adresi açıp PIN'i girin. Üstteki nokta yeşilse bağlantı tamam.
5. Kontrol panelinden **Sonuçları dışa aktar** ile ara ara yedek alın.

Sunucu kapanıp açılırsa turnuva kaldığı yerden devam eder (`data/.canli-durum.json`). PIN her açılışta değişir;
sabit PIN için `PIN=1234 node server.js` (Windows: `set PIN=1234` sonra `node server.js`). Port için `PORT=8080`.

**Telefon bağlanamıyorsa:** Windows Güvenlik Duvarı sorusunda **Özel ağlar**'a izin verin ve Wi-Fi ağını "Özel" yapın.
Misafir Wi-Fi'leri cihazların birbirini görmesini engelleyebilir; o zaman telefonun erişim noktasını açıp bilgisayarı
ona bağlayın.

### Klavye (sahne ya da panel penceresi seçiliyken)

| Tuş | İşlem |
| --- | --- |
| ← / → | A'yı / B'yi kazanan olarak işaretle |
| Boşluk / Enter | Sonraki maç (ağaç ekranındaysa maça dön) |
| Backspace | Önceki maç |
| U | Son işaretlemeyi geri al |
| B | Eleme ağacı |
| Q | Seyirci oylaması QR ekranı |
| V | Oy sonucu girişi (Enter kaydet, Ctrl+Enter kaydet ve kazananı onayla, L canlı oyları al) |
| M | Video sesi |
| F | Tam ekran |
| C | Kontrol panelini aç |
| L | Dili değiştir (Türkçe / English) |
| H | Kısayol yardımı |

### Akış

Maç ekranı → oylama → operatör kazananı işaretler → kazanan anı (kaybeden kararır, kazanan ekranı kaplar,
"Tura çıktı") → **Boşluk** ile sonraki maç. Bir tur bitince eleme ağacı kendiliğinden açılır; final işaretlenince
şampiyon ekranı gelir. Oynanmış bir maçın sonucu değişirse, sonraki turlarda etkilenen maçlar listelenip onay sorulur
(**U** ile geri alınabilir).

### Puanlama

Puan = (seyirci % + jüri %) / 2. Jüri yüzdesi = taraf oyu / toplam jüri oyu.
Beraberlikte jüri çoğunluğu kazanır; tam beraberlikte operatör seçer. Yalnızca seyirci ya da yalnızca jüri girilirse
o tek başına belirler. Oy girmek zorunlu değil: oklarla doğrudan kazanan işaretlenebilir.

### Görsel kadrajı

Kontrol panelinde her adayın kartında **Yatay / Dikey / Yakınlaştır** ayarları vardır; değişiklik sahnede anında görünür.
**Görsel ayarlarını kaydet** bunları turnuva dosyasına kalıcı olarak yazar (`focus`, `focusY`, `zoom`).

## Online seyirci oylaması (isteğe bağlı)

Seyirciler sahnedeki QR kodu okutup telefonlarından oy verir. Sahnede yeni maç açılınca o maçın oylaması
kendiliğinden açılır, kazanan seçilince kapanır; panelde ve telefonda **Canlı oyları al** ile sonuç oy alanlarına dolar.
Altyapı olarak ücretsiz bir [Supabase](https://supabase.com) projesi kullanılır.

1. **Veritabanı:** Supabase'de proje açın → SQL Editor → [`supabase/schema.sql`](supabase/schema.sql) dosyasının en
   altındaki `GİZLİ_ANAHTAR` ve `JÜRİ_KODU` değerlerini kendi rastgele değerlerinizle değiştirip tamamını çalıştırın.
2. **Seyirci sayfası:** [`oylama-sayfasi/config.js`](oylama-sayfasi/config.example.js) dosyasına Supabase adresinizi ve
   **publishable** anahtarınızı yazın (Project Settings → API). Bu anahtar herkese açıktır; gizli anahtarı buraya yazmayın.
3. **Yayınlama:** Depoyu GitHub'a gönderin, **Settings → Pages → Source: GitHub Actions** seçin, sonra
   **Actions → Oylama sayfası (GitHub Pages) → Run workflow** ile çalıştırın (`config.js`'i her değiştirdiğinizde tekrar).
   `oylama-sayfasi/` klasörü `https://KULLANICI.github.io/fast-tournament/` adresinde yayınlanır.
   Başka bir statik barındırma da olur: klasörü olduğu gibi yükleyin.
4. **Sahne bilgisayarı:** [`data/oylama.example.json`](data/oylama.example.json) dosyasını `data/.oylama.json` adıyla
   kopyalayıp doldurun (`url`, publishable `key`, `secret`, `juryCode`, sayfa adresi `page`). Bu dosya gizlidir,
   git'e girmez ve sunucu onu dışarıya vermez.
5. **QR kodu:** Seyirci sayfasının adresi için bir QR görseli üretin (herhangi bir QR üreticisi) ve düzenleme
   sayfasında **Sahne görünümü → Oylama QR kodu** alanına yükleyin. Adresi aynı yerdeki "Seyirci oylama sayfasının adresi"
   alanına da yazın.
6. **Jüri:** Jüri üyeleri sayfayı `…/?juri=JÜRİ_KODU` bağlantısıyla bir kez açar; o cihaz jüri olarak oy verir.
   Sunucu penceresi jüri bağlantısını yazar.

Her cihaz her maçta bir oy verir ve oylama açıkken fikrini değiştirebilir. İnternet koparsa sahne çalışmaya devam eder;
sonucu elle girersiniz. **Turnuvayı sıfırla** online oyları da siler. Seyirci sayfasında aday görselleri yalnızca
tam adresle (`https://…`) verilmişse görünür; yerel dosyalar oradan açılamaz.

## Turnuva dosyası

Düzenleme sayfası her şeyi sizin yerinize yazar; elle düzenlemek isterseniz biçim şöyle:

```json
{
  "title": "En iyi meyve",
  "items": [
    { "id": "elma", "name": "Elma", "image": "media/elma.jpg", "video": "media/elma.mp4", "logo": "media/elma-logo.png", "focus": 40 },
    { "id": "muz", "name": "Muz", "image": "https://ornek.com/muz.jpg", "fit": "contain" }
  ],
  "themes": { "1": "İlk maçın ortak noktası" },
  "roundNames": ["Grup", "Yarı final", "Final"],
  "ui": { "logo": "media/logo.png", "vs": "media/vs.png", "qr": "media/qr.png", "votingUrl": "https://..." }
}
```

| Alan | Açıklama |
| --- | --- |
| `items[].id` | Benzersiz kimlik (sonuçlar buna bağlıdır; değiştirmeyin) |
| `items[].image` / `video` / `logo` | Göreli yol ya da tam adres |
| `items[].fit` | `"contain"`: görsel kırpılmadan, bulanık arka planla |
| `items[].focus` / `focusY` / `zoom` | Kadraj: 0–100 yatay/dikey odak, 100+ yakınlaştırma |
| `items[].logoOutline` | Koyu logolara beyaz kontur |
| `matches` | İsteğe bağlı elle ilk tur: `[{ "a": "elma", "b": "muz" }, { "a": "kiraz", "b": null }]` (sayısı 2'nin kuvveti, `b: null` = bay) |
| `themes` | Maç numarasına göre (ağaçtaki sıra, baylar dahil) "ortak nokta" yazısı |
| `lang` | Etkinlik dili (`"tr"` / `"en"`): dil seçilmemiş ekranların varsayılanı ve seyirci oylama başlıklarının dili |

Kayıtlı bir turnuva varken dosya değişirse artık tutmayan sonuçlar kendiliğinden düşer.

## Sunucusuz kullanım

Site herhangi bir statik sunucuyla da açılır (`npx serve`, VS Code Live Server, GitHub Pages…). Bu durumda sahne ve
panel aynı bilgisayarda senkron çalışır; telefon kumandası, dosya yükleme ve doğrudan kaydetme çalışmaz. Düzenleme
sayfasındaki **JSON indir** ile dosyayı alıp `data/tournament.json` olarak kaydedin.

## Proje yapısı

```
index.html, control.html, kumanda.html, duzenle.html   sahne, kontrol paneli, telefon kumandası, düzenleme
server.js              yerel sunucu: statik dosyalar, senkron (SSE), yükleme, online oylama köprüsü
js/bracket.js          turnuva mantığı (arayüzden bağımsız, testli): eşleşme, bay, kazanan, geri alma, puanlama
js/store.js            durum: localStorage + BroadcastChannel + sunucu senkronu
js/actions.js          sahne / panel / kumandanın ortak işlemleri
js/media.js            görsel, video, logo yükleme ve önbellek
js/bracket-view.js     eleme ağacı çizimi (aday sayısına göre ölçeklenir)
js/stage.js            sahne ekranı ve klavye
js/control.js          kontrol paneli
js/remote.js           telefon kumandası
js/editor.js           düzenleme sayfası
js/i18n.js             arayüz dili (Türkçe / English sözlüğü)
data/ornek-turnuva.json örnek turnuva (kendi turnuvanız: data/tournament.json)
media/                 yüklenen dosyalar (media/ornek/ hariç git'e girmez)
oylama-sayfasi/        seyirci oylama sayfası (statik, GitHub Pages)
supabase/schema.sql    online oylama veritabanı
tests/                 node --test
```

## Geliştirme

```bash
npm test
```

Testler turnuva mantığını doğrular: 2–130 arası her aday sayısında turnuvanın N−1 maçla bitmesi, baylar, gezinme,
geri alma, sonuç değiştirme, puanlama ve dışa aktarma.

## Diller

Her sayfada **TR / EN** düğmeleri vardır (sahnede **L** tuşu). Seçim tarayıcıda saklanır; aynı bilgisayardaki sahne ve
kontrol paneli birlikte değişir. Telefon kumandası ve seyirci sayfasının kendi ayarı vardır (seyirci sayfası telefonun
dilini ya da `oylama-sayfasi/config.js` içindeki `lang` değerini kullanır). Seçim yapılmamışsa turnuvanın **etkinlik dili**,
o da yoksa tarayıcı dili kullanılır.

Yeni bir dil eklemek için [`js/i18n.js`](js/i18n.js) içindeki `DICT`'e ve [`js/bracket.js`](js/bracket.js) içindeki
`TEXT`'e (tur adları, uyarılar, CSV başlıkları), ayrıca `oylama-sayfasi/index.html` içindeki `TEXT`'e bir blok ekleyin.
Eksik anahtarlar Türkçeye düşer.

Katkılar memnuniyetle karşılanır: hata bildirimi ve pull request açabilirsiniz.

## Lisans

[MIT](LICENSE). Örnek görseller (`media/ornek/`) bu proje için üretilmiştir ve aynı lisansla kullanılabilir.
Kendi etkinliğinizde kullandığınız görsel ve videoların kullanım haklarından siz sorumlusunuz.
