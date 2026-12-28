# My Budget

Mobil öncelikli (Samsung Galaxy S25 Ultra ve Xiaomi Redmi Note 13 Pro 5G uyumlu), tamamen çevrimdışı çalışan kişisel gelir-gider, bütçe ve kredi kartı takip uygulaması.

## Android APK İndirme

En güncel imzalı APK dosyalarını doğrudan telefonunuza tek dokunuşla indirebilirsiniz:
- **[My-Budget-v1.0.0-Simge1.apk İndir (Erkek Karakter)](https://github.com/mdemiral173-cmyk/my-budget/raw/v1.0.0/releases/My-Budget-v1.0.0-Simge1.apk)**
- **[My-Budget-v1.0.0-Simge2.apk İndir (Kadın Karakter)](https://github.com/mdemiral173-cmyk/my-budget/raw/v1.0.0/releases/My-Budget-v1.0.0-Simge2.apk)**
- Tüm sürümler: [GitHub Releases](https://github.com/mdemiral173-cmyk/my-budget/releases)

## Özellikler
- **Özet & Yığılmalı Nakit Akışı Grafiği:** Aylık gelir bazlı yığılmalı gider sütunları, net tasarruf katmanı, gelir aşımı uyarısı, yaklaşan ödeme uyarıları (≤7 gün), acil durum fonu ve kategori bütçe limitleri.
- **Veri Girişi & Geliştirici Modu:** Varsayılan olarak sade manuel giriş formu + filtrelenebilir/düzenlenebilir kayıt listesi. **Ayarlar > Geliştirici Modu** açıldığında yapay zeka/PDF ekstre çıktıları için toplu metin girişi ve dinamik JSON parser şema editörü aktif olur.
- **Kartlar & Ödemeler:** Kredi kartı ekstreleri, sabit/vadeli giderler, kalan gün rozetleri, tek dokunuşla Ödendi/Bekliyor takibi ve gelir kaynakları özeti.
- **Çift Katmanlı Yedekleme & AI Analizi:** Doğrudan telefonun *İndirilenler* klasörüne `.json`/`.txt` kaydetme, panoya kopyalama ve dosya/metin ile içe aktarma.
- **Simge Seçici:** İlk açılışta ve Ayarlar sekmesinde 2 hazır simge + galeriden 256×256 kare kırpmalı özel simge desteği.
- **AI Kılavuzu:** Aktif dinamik şemayla canlı senkronize olan yapay zeka asistan yönergesi.

## Yerel Geliştirme

```bash
npm install
npm run dev
```

## Android APK Derleme

```bash
npm run build
npx cap sync android
python3 scripts/generate-android-icons.py public/icons/icon-1.png
cd android && ./gradlew assembleRelease
```
