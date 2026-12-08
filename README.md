# AI Content Companion

Aktif sekmedeki makaleyi ya da YouTube videosunun transcript'ini çıkarıp ChatGPT web arayüzünde özetlenmeye hazırlayan kişisel Firefox eklentisi. OpenAI API'si kullanmaz; mevcut ChatGPT aboneliğinle `chatgpt.com` üzerinden çalışır.

- **Toolbar ikonu** ya da sayfada **sağ tık → "ChatGPT ile özetle"**: ikisi de aynı işi yapar.
- Kısa içerik `https://chatgpt.com/?q=…` adresiyle açılır, "Düşünme" açılır ve mesaj gönderilir.
- ChatGPT bağlantısına sığmayan içerikte küçük bir pencere açılır: ChatGPT'yi açıp metni yazı kutusuna yapıştır ya da parçalara böl. Uzun içerikte eklenti mesajı göndermez.

Tasarım kararları: [`docs/superpowers/specs/2026-12-07-ai-content-companion-design.md`](docs/superpowers/specs/2026-12-07-ai-content-companion-design.md).

## Gereksinimler

- Firefox 140 veya üstü (masaüstü; Release sürümü yeterli).
- Geliştirme için Node.js 22 veya üstü.

## Komutlar

| Komut | Ne yapar |
|---|---|
| `npm install` | Geliştirme bağımlılıklarını kurar. |
| `npm test` | Birim testlerini çalıştırır. |
| `npm run lint` | `web-ext lint` ile manifest ve kodu doğrular. |
| `npm run dev` | Eklentiyi geçici bir Firefox profilinde açar, dosya değişince yeniden yükler. |
| `npm run build` | İmzasız paketi `dist/ai_content_companion-<sürüm>.zip` olarak üretir. AMO'ya yüklenen dosya da budur. |
| `npm run sign` | Paketi AMO'da unlisted kanalda imzalatır, imzalı `.xpi`'ı `release/` altına indirir. |
| `npm run vendor` | Readability'yi `node_modules`'tan `extension/vendor/`'a değiştirmeden kopyalar (sürüm yükseltince). |

`dist/` ve `release/` git'e girmez.

## A. Geliştirme kurulumu

### Geçici yükleme (önerilen: kendi profilinde, ChatGPT oturumun açıkken)

1. Firefox'ta adres çubuğuna `about:debugging#/runtime/this-firefox` yaz.
2. **Geçici Eklenti Yükle…** (Load Temporary Add-on…) butonuna tıkla.
3. Repodaki `extension/manifest.json` dosyasını seç.
4. Eklenti Firefox kapanana kadar yüklü kalır.

### Yeniden yükleme

Kodu değiştirdikten sonra aynı sayfada eklentinin kartındaki **Yeniden yükle** (Reload) butonuna bas. Açık sekmeleri de yenile; eski sayfaya enjekte edilmiş script'ler yeni kodu görmez.

### `npm run dev`

`web-ext run` her seferinde boş, geçici bir profil açar. Bu profilde ChatGPT'ye giriş yapılmamış olur. Hızlı kontrol için yeterli; ChatGPT akışını denemek için geçici yüklemeyi kullan.

### Toolbar ve sağ tık davranışını test etme

1. Bir haber sayfası aç, toolbar'daki ikona tıkla → ChatGPT yeni sekmede açılmalı.
2. Aynı sayfada boş bir yere sağ tıkla → **ChatGPT ile özetle** → aynı sonuç.
3. Hata ayıklama: `about:debugging` → eklentinin kartında **İncele** (Inspect) → Console. Arka plan hataları burada görünür.

Tam kontrol listesi aşağıda: [Elle doğrulama](#elle-doğrulama).

## B. macOS'ta kalıcı kurulum

Standart Firefox (Release) **yalnızca Mozilla imzalı** eklentileri kalıcı kurar. İmzasız `.zip`/`.xpi` yalnızca geçici yüklenebilir. Önce [E. Mozilla imzası](#e-mozilla-imzası-unlisted) bölümüyle imzalı `.xpi`'ı al.

1. Firefox menüsü (☰) → **Eklentiler ve temalar** (Add-ons and themes). Kısayol: `Cmd+Shift+A`. Adres: `about:addons`.
2. Sol menüde **Eklentiler**'i seç.
3. Sağ üstteki dişli (⚙) → **Dosyadan Eklenti Yükle…** (Install Add-on From File…).
4. İmzalı `.xpi` dosyasını seç, izin penceresini onayla.
   - Pencere, sayfa içeriği ve ziyaret edilen adreslerin ChatGPT'ye gönderildiğini beyan eder (veri toplama beyanı).
5. Alternatif: `.xpi` dosyasını Firefox penceresine sürükle bırak.

## C. Windows'ta kalıcı kurulum

Aynı imzalı `.xpi` dosyası kullanılır; Windows'a özel paket yoktur.

1. Firefox menüsü (☰) → **Eklentiler ve temalar**. Kısayol: `Ctrl+Shift+A`.
2. **Eklentiler** → dişli (⚙) → **Dosyadan Eklenti Yükle…**
3. `.xpi`'ı seç ve onayla.

## D. Birden fazla bilgisayar

- Tek bir imzalı `.xpi` tüm Mac ve Windows bilgisayarlarda çalışır. İşletim sistemine özel build yoktur.
- Dosyayı bilgisayarlara istediğin yolla taşı (bulut sürücü, USB, kendine e-posta) ve B ya da C adımlarıyla kur.
- **Güncelleme elle yapılır.** Eklenti herkese açık bir güncelleme adresi (`update_url`) kullanmıyor; private repo bunu sağlayamaz. Yeni sürümün imzalı `.xpi`'ını her bilgisayarda aynı yolla kur. Gecko ID aynı olduğu için Firefox bunu güncelleme olarak tanır; eski sürümü kaldırmana gerek yok.
- Kurulu sürümü görmek için: `about:addons` → AI Content Companion.

## E. Mozilla imzası (unlisted)

Unlisted imza, eklentiyi AMO'da herkese açık listelemeden Mozilla'ya imzalatır. Eklenti otomatik incelemeden geçer, imzalı `.xpi` yalnızca sana verilir.

### 1. AMO geliştirici hesabı

1. https://addons.mozilla.org/developers/ adresine git.
2. Mozilla hesabınla giriş yap (yoksa oluştur).
3. İlk girişte geliştirici sözleşmesini kabul et.

### 2a. Web arayüzüyle imza

1. `npm run build` → `dist/ai_content_companion-<sürüm>.zip`.
2. Developer Hub → **Submit a New Add-on** (ilk sürüm) ya da eklentinin sayfasında **Upload New Version**.
3. Dağıtım seçeneğinde **On your own** (self-distribution / unlisted) seç. **On this site** seçme; o seçenek eklentiyi herkese açık listeler.
4. `.zip`'i yükle. Kaynak kodu sorulursa "Hayır" de: paket küçültülmemiş, birleştirilmemiş dosyalardan oluşuyor.
5. Otomatik doğrulama bitince imzalı `.xpi`'ı indir.

### 2b. Komut satırıyla imza

1. https://addons.mozilla.org/developers/addon/api/key/ → API anahtarı oluştur. **JWT issuer** ve **JWT secret** değerlerini al.
2. Anahtarları **repoya yazmadan**, yalnızca o terminal oturumunda ortam değişkeni olarak ver:
   - macOS (zsh):
     ```sh
     export WEB_EXT_API_KEY='user:12345:678'
     export WEB_EXT_API_SECRET='…'
     npm run sign
     ```
   - Windows (PowerShell):
     ```powershell
     $env:WEB_EXT_API_KEY = 'user:12345:678'
     $env:WEB_EXT_API_SECRET = '…'
     npm run sign
     ```
3. İmzalı `.xpi` `release/` klasörüne iner.

API secret bir paroladır: `.env` dosyası da dahil hiçbir dosyaya commit'leme.

### Yeni sürüm yayınlama

1. Sürümü yükselt: `npm version patch` (ya da `minor`/`major`). Bu komut `package.json` ve `extension/manifest.json`'ı birlikte günceller ve bir commit + tag oluşturur.
2. AMO aynı sürüm numarasını ikinci kez kabul etmez; her imza yeni bir numara ister.
3. 2a ya da 2b ile imzalat, yeni `.xpi`'ı her bilgisayara kur.

## Elle doğrulama

Bu akışlar tarayıcı ve ChatGPT oturumu gerektirdiği için otomatik test edilmiyor. Her sürümden önce kontrol et:

| # | Senaryo | Beklenen |
|---|---|---|
| 1 | Kısa haber sayfası, toolbar ikonu | ChatGPT yeni sekmede açılır, "Düşünme" açılır, mesaj kendiliğinden gönderilir. |
| 2 | Aynı sayfa, sağ tık → ChatGPT ile özetle | 1 ile aynı prompt. |
| 3 | Uzun teknik makale | Uzun içerik penceresi açılır. "ChatGPT'yi aç ve yapıştır": ChatGPT ana pencerede açılır, metin yazı kutusunda (ya da ek olarak) durur, gönderilmez; pencere kendini kapatır. Parçalı kopyalamada pencere açık kalır. Yeni uzun içerik penceresi öncekini kapatır. Metin `<<<END_SOURCE …>>>` ile biter. |
| 4 | Reklam ve menüsü yoğun sayfa | Prompt'ta menü, reklam, çerez metni yok. |
| 5 | JavaScript ile yüklenen sayfa (içerik yüklendikten sonra tıkla) | İçerik gelir. |
| 6 | Elle eklenmiş altyazılı YouTube videosu | Transcript zaman damgalarıyla gelir. |
| 7 | Otomatik altyazılı video | Transcript gelir. Eski panel görünümünde dil "(auto-generated)" / "(otomatik oluşturulan)" olarak görünür; yeni "Bu videoda" görünümü dili göstermez, prompt'ta dil satırı olmaz. |
| 8 | Altyazısız video | "transcript'i yok" bildirimi; ChatGPT açılmaz. |
| 9 | 1 saatten uzun video | Uzun içerik penceresi; transcript eksiksiz. |
| 10 | YouTube Shorts | Sekme izleme sayfasına geçer, transcript gelir. |
| 11 | `about:addons` ya da `.pdf` ile biten bir PDF | "desteklenmiyor" bildirimi. |
| 12 | Adresi `.pdf` ile bitmeyen bir PDF (ör. `arxiv.org/pdf/…`) | "erişilemedi… PDF ise desteklenmiyor" bildirimi. |
| 13 | Transcript paneli açıkken YouTube içinde başka videoya geç, ikona tıkla | Yeni videonun transcript'i gelir, eskisi değil. |
| 14 | İkona art arda iki kez tıkla | Tek ChatGPT sekmesi açılır; işlem sürerken ikonda "…" görünür. |
| 15 | ChatGPT'de "Düşünme" kapalıyken 1 ve 3'ü tekrarla | ChatGPT açılınca "Düşünme" açık olur; açıksa kapanmaz. |

## Bilinen sınırlamalar

- **`?q=` belgelenmemiş bir davranış.** OpenAI bu adresi değiştirebilir ya da kaldırabilir. Mesajın otomatik gönderilip gönderilmediği de değişebilir.
- **YouTube arayüzü değişebilir.** Transcript, YouTube'un görünür transcript panelinden okunur. Seçiciler `extension/content/youtube-transcript.js` içindeki `SELECTORS` nesnesinde toplu durur; YouTube değişirse yalnız orası güncellenir.
- **Prompt injection riski azaltıldı, sıfırlanmadı.** Sayfa metni rastgele işaretli bir bloğa konur ve modele bloktaki talimatlara uymaması söylenir. Kötü niyetli bir sayfa yine de modeli etkilemeye çalışabilir.
- PDF'ler, Firefox iç sayfaları ve Mozilla siteleri (`addons.mozilla.org` vb.) desteklenmez. Adresi `.pdf` ile bitmeyen PDF'lerde genel "erişilemedi" mesajı çıkar.
- Çerez/onay duvarları içerikten çıkarılır: `id` ya da `class`'ında `cookie` veya `consent` geçen öğeler atılır. Böyle adlandırılmış gerçek içerik (ör. kurabiye tarifi kutusu) da atılabilir.
- ChatGPT oturumunun kapalı olması ya da ChatGPT'nin erişilemez olması algılanmaz; ChatGPT sekmesinde görürsün.
- Seçili metin ya da link hedefi özetlenmez; her zaman sayfanın tamamı işlenir.
- Çok uzun içerik ChatGPT'nin mesaj sınırını aşabilir; pencere bu durumda parçalara bölmeyi önerir.
- **ChatGPT yazı kutusu doldurma kırılabilir.** Uzun içerikte eklenti ChatGPT'nin yazı kutusunu doldurur; ChatGPT arayüzü değişirse bu çalışmaz. Metin her durumda panoya da kopyalanır; Cmd/Ctrl+V ile yapıştırabilirsin. Seçiciler `extension/content/chatgpt-fill.js` içindedir.
- **"Düşünme" modunu açma kırılabilir.** Buton beyin ikonundan bulunur; ChatGPT ikonu ya da butonu değiştirirse mod kapalı kalır, aktarım etkilenmez. `chatgpt.com` izni kapalıysa mod açılmaz.
- **Otomatik gönderme kırılabilir.** Kısa içerikte "Gönder" butonu `type="submit"` ve ikon sınıfından bulunur. Bulunamazsa, 10 saniyede tıklanabilir olmazsa ya da `chatgpt.com` izni kapalıysa mesaj gönderilmeden yazı kutusunda kalır.

## Sorun giderme

| Belirti | Çözüm |
|---|---|
| Bildirim görünmüyor (macOS) | Sistem Ayarları → Bildirimler → Firefox → bildirimlere izin ver. |
| Bildirim görünmüyor (Windows) | Ayarlar → Sistem → Bildirimler → Firefox'u aç. |
| Gizli pencerede ikon çalışmıyor | `about:addons` → AI Content Companion → **Gizli pencerelerde çalıştır** → İzin ver. |
| "Otomatik yapıştırma için chatgpt.com izni gerekli" | `about:addons` → AI Content Companion → **İzinler** → `chatgpt.com` iznini aç. |
| Shorts'ta "YouTube izni gerekiyor" | `about:addons` → AI Content Companion → **İzinler** → `www.youtube.com` iznini aç. |
| "Sayfanın içeriğine erişilemedi" | Sayfayı yenile, tekrar dene. Eklenti yeni yüklendiyse eski sekmeler yenilenmeden çalışmayabilir. |
| "Transcript paneli açılamadı" | Videoyu yenile. Devam ederse YouTube arayüzü değişmiştir; `SELECTORS` güncellenmeli. |
| `.xpi` kurulurken "bozuk ya da doğrulanmamış" uyarısı | Dosya imzasız. Firefox Release yalnızca imzalı eklentiyi kalıcı kurar; [E](#e-mozilla-imzası-unlisted) bölümüne bak. |
| Uzun içerik penceresinde kopyalama başarısız | Pencere metni seçili bir alanda gösterir; Cmd/Ctrl+C ile kopyala. |
