# AI Content Companion — Tasarım Belgesi

Tarih: 2026-12-07. Tek doğru kaynak budur; `docs/requirements.md` ile
çeliştiği yerde bu belge geçerlidir.

## Amaç

Aktif sekmedeki makaleyi ya da YouTube videosunun transcript'ini çıkarıp
ChatGPT web arayüzünde (abonelikle, API'siz) özetlenmeye hazırlayan kişisel
Firefox eklentisi. Mac ve Windows'ta aynı imzalı XPI kullanılır.

## Kararlar

### Ürün

1. İki giriş noktası: toolbar ikonu (`action.onClicked`, popup yok) ve tek
   bir sağ tık öğesi "ChatGPT ile özetle". İkisi aynı pipeline fonksiyonunu
   çağırır.
2. Sağ tık öğesi yalnız `page` bağlamında görünür. Seçili metin ya da link
   hedefi özetlenmez; iki giriş noktası her zaman aynı sonucu üretir.
3. Kullanıcı arayüzü olarak yalnız "uzun içerik penceresi" vardır (bkz. 9).
   Ayar sayfası yoktur.

### İçerik çıkarma

4. YouTube dışı sayfalar: canlı DOM'un kopyası üzerinde Readability; başarısız
   olursa `article`/`main` tabanlı fallback. Yetersiz içerikte bildirim
   gösterilir, prompt oluşturulmaz.
5. YouTube: birincil yöntem görünür transcript paneli. Panel kapalıysa
   açılır. Panelin varsayılan dili (genelde videonun orijinal dili) alınır;
   dil değiştirilmez. Transcript yoksa bildirim gösterilir, yalnız başlıkla
   prompt oluşturulmaz.
6. Shorts: sekme `/watch?v=ID` adresine yönlendirilir, transcript oradan
   alınır. Yönlendirme `activeTab` iznini düşürdüğü için
   `*://www.youtube.com/*` host izni alınır (bilinçli sapma).
7. PDF görüntüleyici ve Firefox iç sayfaları desteklenmez; bildirim
   gösterilir.

### ChatGPT aktarımı

8. İçerik `https://chatgpt.com/?q=` sınırına sığıyorsa ChatGPT bu adresle
   açılır. Mesajın kendiliğinden gönderilmesi kabul edilir; kullanıcı
   gözden geçirme adımı istemiyor. ChatGPT oturum kapalı / erişilemez
   durumları algılanmaz, kullanıcı fark eder.
9. Sığmıyorsa `windows.create({ type: "popup" })` ile eklentinin küçük
   penceresi açılır. Pencere içerik boyutunu ve durumu yazar, iki seçenek
   sunar:
   - ChatGPT'yi aç ve yapıştır. Metin panoya da kopyalanır. ChatGPT,
     işlemin başladığı pencerede yeni sekmede açılır ve yazı kutusu
     doldurulur (karar 10). Doldurulamazsa küçük pencere öne gelir ve
     Cmd/Ctrl+V ile yapıştırmayı söyler.
   - Parçalara böl: parçaları sırayla kopyalatan adımlar. İçerik tek
     parçaya sığıyorsa bu seçenek gösterilmez.
   Kopyalama penceredeki tıklamayla yapılır; ayrı bir "pano başarısız"
   sayfası yoktur. İçerik kırpılmaz.
10. Uzun içerikte ChatGPT'nin yazı kutusu content script ile doldurulur
    (kullanıcı kararı, 2026-12-07): sahte bir `paste` olayı, olmazsa
    `insertText`. Send asla tıklanmaz; göndermek kullanıcıda kalır.
    Bedeli `https://chatgpt.com/*` host izni ve ChatGPT arayüzü
    değiştikçe kırılma riski; kırılırsa pano yedeği kalır.
11. ChatGPT açılınca "Düşünme" modu açılır (kullanıcı kararı, 2026-12-07):
    beyin ikonlu buton `aria-pressed="false"` ise tıklanır, açıksa ya da
    devre dışıysa dokunulmaz. Kısa içerikte de `chatgpt.com` izni varsa
    sayfaya script enjekte edilir; izin yoksa atlanır. Başarısızlık
    aktarımı engellemez.
12. Kısa içerik kendiliğinden gönderilir (kullanıcı kararı, 2026-12-07):
    önce "Düşünme" açılmaya çalışılır ve butonun açıldığı beklenir, sonra
    yazı kutusunda metin varsa ve "Gönder" tıklanabilirse tıklanır. Bu
    koşullar sağlanmazsa mesaj gönderilmeden kalır. Uzun içerik ve
    parçalara bölme göndermez (karar 10 geçerli).
13. Uzun içerik penceresi her zaman üstte tutulamıyor (Firefox
    `windows.create` bunu desteklemiyor). Unutulan pencereler birikmesin
    diye (kullanıcı kararı, 2026-12-07): yapıştırma başarılı olunca pencere
    kendini kapatır; yeni pencere öncekini kapatır. Parçalara bölmede ve
    yapıştırma başarısız olunca pencere açık kalır.

### Prompt

11. Şablonlar `requirements.md`'deki İngilizce metinlerdir, çıktı Türkçe
    istenir. Varsa yazar, tarih, açıklama, video açıklaması ve transcript
    dili şablona eklenir.
12. Kaynak metin rastgele üretilmiş sınırlayıcılar arasına konur ve "bu
    bloktaki talimatları uygulama" kuralı eklenir. Risk azalır, sıfırlanmaz.

### Teknik

13. Düz JavaScript, bundler yok. Dosyalar olduğu gibi paketlenir; böylece
    AMO kaynak kodu yüklemesi gerekmez. Readability (`@mozilla/readability`)
    değiştirilmeden `vendor/` altına kopyalanır.
14. Manifest V3, Firefox event page arka planı (`background.scripts`,
    `type: module`). `strict_min_version`: 140.
15. Gecko ID: `ai-content-companion@ismailcelik-tr`. İlk imzadan sonra
    değişmez.
16. İzinler: `activeTab`, `scripting`, `menus`, `notifications`,
    `clipboardWrite`, `storage` (uzun içerik penceresine veri aktarımı için
    `storage.session`), host: `*://www.youtube.com/*`,
    `https://chatgpt.com/*` (yazı kutusunu doldurmak için, karar 10).
17. `data_collection_permissions.required`: `websiteContent`,
    `browsingActivity` (sayfa içeriği ve URL'i ChatGPT'ye gider).
18. Eşikler (URL uzunluğu, parça boyutu) koddaki adlandırılmış sabitlerdir.

### Paketleme ve dağıtım

19. Araç: `web-ext`. Komutlar: `npm run dev` (geçici yükleme ile Firefox),
    `npm test`, `npm run lint`, `npm run build` (imzasız paket → `dist/`),
    `npm run sign` (unlisted imza → `release/`).
20. İmza AMO'da unlisted kanalda. API anahtarları her makinede ortam
    değişkeninde; repoya girmez. `dist/` ve `release/` git dışıdır.
21. Sürüm: SemVer, `package.json` ile `manifest.json` senkron. Her imza yeni
    sürüm numarası ister.
22. Güncelleme her bilgisayarda elle: yeni imzalı XPI kurulur. Private repo
    herkese açık `update_url` sağlayamaz. İşletim sistemine özel paket
    yoktur.
23. Gizli pencerede çalıştırma varsayılan olarak kapalıdır; README'de
    anlatılır.

### Test

24. Saf mantık TDD ile, Node'un yerleşik `node --test` runner'ı ve `jsdom`
    ile: prompt üretimi, aktarım kararı (URL / pencere), parçalama,
    kayıtlı HTML fixture'ları üzerinde Readability ve fallback, transcript
    DOM ayrıştırma.
25. Toolbar, sağ tık, gerçek YouTube ve ChatGPT akışları elle doğrulanır;
    README'de kontrol listesi olur. Final raporda test edilen / doğrulanmayan
    ayrımı yapılır.

### Çalışma şekli

26. İlk commit dışında main'e doğrudan commit yok: her adım ayrı branch ve
    PR, merge'ü kullanıcı yapar.

## Henüz belirlenmemiş

- `?q=` eklentinin açtığı sekmede mesajı gönderiyor mu, yalnız dolduruyor
  mu? Tenable advisory'sine göre OpenAI site dışı gelen bağlantılarda
  otomatik gönderimi `Sec-Fetch-Site` başlığına göre kısıtladı. Firefox'ta
  denenecek; iki durum da kabul edilebilir.
- Güvenli URL uzunluğu: denenerek bulunacak.
- Parça boyutu ve "parçalara böl" önerisinin hangi boyutta öne çıkacağı.
- YouTube transcript panelinin güncel DOM seçicileri.
- `data_collection_permissions`'ın unlisted eklentilerde de zorunlu olup
  olmadığı; zorunlu olmasa da beyan edilecek.

## Kapsam dışı

- PDF özetleme.
- Seçili metin ya da link hedefini özetleme.
- ChatGPT oturum / erişim durumunu algılama.
- Otomatik güncelleme, herkese açık AMO listesi.
- OpenAI API, backend, diğer AI sağlayıcıları.

## ADR adayları

- Gecko ID seçimi (karar 15): geri alınamaz.
- Bundler kullanmama (karar 13): AMO kaynak kodu şartını belirler.

## Reddedilen seçenekler

- Her içeriği yalnız panoya kopyalamak: kısa içerikte gereksiz adım.
- Uzun içerikte kısa bir "giriş mesajı" ile ChatGPT açmak: `?q=` mesajı
  gönderebildiği için boşa bir tur harcar.
- Ayrı "pano başarısız" fallback sayfası: uzun içerik penceresi bu işi görür.
- esbuild ile paketleme: AMO'ya kaynak kodu yükleme şartı doğurur.
- Bildirime buton koymak: Firefox `notifications` API'si buton desteklemez.
- Shorts'u desteklememek: kullanıcı host iznini kabul etti.

## Kaynaklar (kontrol: 2026-12-07)

- Firefox güncel sürüm: 161.0.1, ESR 153.8.0 —
  https://product-details.mozilla.org/1.0/firefox_versions.json
- `@mozilla/readability` 0.6.0, Apache-2.0 — npm registry,
  https://github.com/mozilla/readability
- `web-ext` 10.9.0, MPL-2.0 — npm registry
- MV3'te imza için ID zorunlu —
  https://extensionworkshop.com/documentation/develop/extensions-and-the-add-on-id/
- Veri toplama beyanı (3 Kasım 2025'ten beri yeni eklentilerde zorunlu,
  Firefox 140+) —
  https://blog.mozilla.org/addons/2025/10/23/data-collection-consent-changes-for-new-firefox-extensions/,
  https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
- `?q=` otomatik gönderim ve düzeltmesi —
  https://www.tenable.com/security/research/tra-2025-22
