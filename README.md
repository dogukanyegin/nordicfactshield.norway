# Nordic FactShield — GitHub Pages

Statik, aranabilir ve filtrelenebilir OSINT arşivi. Çalışma zamanında veritabanı veya harici API kullanılmaz. İçerikler yeniden yazılmaz.

- Tam metin arama, Türkçe/Norveççe/İngilizce/Rusça dil filtresi.
- Alfabetik A–Z/Z–A, tarih ve dil sıralaması; 12 kayıtlık sayfalar.
- Masaüstü/mobil düzen ve okunabilir Markdown analiz görünümü.
- Yerel tasarım dosyaları, CSP, asgari dağıtım yetkileri ve kilitli bağımlılıklar.

Node.js 22.18+: `npm ci`, `npm test`, `npm run build`. Çıktı: `dist`.

Depoda Settings → Pages → Source: **GitHub Actions**. main gönderimi otomatik yayınlar. Dosyaları `.github` dâhil depo köküne koyun. Mevcut özel alan adı ayarlarını koruyun.

**Önceki mimarinin tarihsel güvenlik kaydı (10 Kasım 2026):** `anon` ve `authenticated` salt okunur. 468 kaydın içeriği değişmedi. Kanıt: `CANLI-KORUMA.json`. Auth sızdırılmış parola koruması uyarısı açık kalmıştır.

[Ayrıntılı kurulum, korumalar ve sınırlar](KURULUM-VE-KORUMA.md)

## Statik arşiv ve indeksleme
476 kayıt, orijinal public/data/factshield_rows.csv dosyasından doğrudan okunur. CSV'nin SHA-256 özeti ve alan bazında doğrulanmış kayıt özeti test edilir. npm test bütünlüğü kontrol eder; npm run build 476 bağımsız analiz sayfası, 10 dilde arşiv giriş sayfası, XML/HTML sitemap, gzip sitemap, robots.txt ve URL listesi üretir. JSON arşiv parçaları kullanılmaz. Analizler orijinal dilinde kalır. Geliştirme dalı yalnızca derleme/test çalıştırır; dağıtım sadece main gönderiminde yapılır. Önceki veritabanı belgeleri tarihsel kayıt olarak korunur.
