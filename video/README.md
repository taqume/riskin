# RISKIN · Kazancı paylaşan riski de paylaşır

[Tanıtım filmi](RISKIN.mp4) · [İngilizce altyazı](RISKIN.en.srt)

89 saniye · 1920×1080 · 30 fps · H.264/AAC. Gemini 3.8 Flash ve Flash-Lite TTS ile Türkçe Kore sesi, özgün müzik, gömülü İngilizce altyazılar ve Anvil ekran görüntüleri kullanıldı. Sayısal örnekler simülasyondur. Videodaki takas ekranı V4 testnet kanıtı değildir.

## İlk kurgu ve çekim notları

Seslendirme ve ekranlar yapım sırasında kısaltıldı. Aşağıdaki taslak, ileride testnet kayıtlarıyla yapılacak çekim için saklanıyor.

 Selin bir havuza katılmadan önce üç kanıt arıyor. Lider neyi riske atıyor, agent ne yapabiliyor, sonuç kimin hesabına gidiyor? Selin kurgusal bir anlatı karakteri. Gerçek müşteri veya tanıklık gibi sunulmaz.

| Saniye | Görüntü ve sessiz izleme metni | Türkçe ses | English subtitle draft |
|---|---|---|---|
| 00–07 | Selin'in 100 tUSDC'si ikiye ayrılır. Solda +20 ve liderin payı 4. Sağda −20 ve bir soru işareti. **Simülasyon** | Selin kazandığında strateji sahibi dört alıyor. Peki Selin kaybettiğinde kim ödüyor? | The creator earns four when Selin wins. Who pays when she loses? |
| 07–12 | İki çizgi markanın mor R harfinde birleşir. Tam yatay logo. **Autonomous Trading. Shared Responsibility.** | RISKIN'de kazancı paylaşan, riski de paylaşır. | On RISKIN, sharing the upside means sharing the risk. |
| 12–21 | Keşfet → lider geçmişi → kapanmış dönemler. Kazanç ve kayıp aynı ölçekte. **Geçmişi incele** | Selin tek bir kazanç ekranına güvenmek zorunda değil. Aynı cüzdanın kapanmış dönemlerini, kayıplar dahil inceleyebiliyor. | Selin can review closed rounds from the same wallet, including losses. |
| 21–32 | Studio'da bir cümle → izin özeti → limit aşımı reddi. **Emir sınırı · Günlük bütçe · Süre** | Strateji sahibi kurallarını yazar. Her emrin sınırını, günlük bütçeyi ve bitiş zamanını belirler. Sınırı aşan emri sözleşme reddeder. | The creator sets order limits, a daily budget and an expiry. The contract rejects orders outside those limits. |
| 32–41 | Bağla → Python süreci → durum bildirimi. **Karar gönderir · Para çekemez** | Kendi algoritman varsa onu da bağlayabilirsin. Program karar gönderir. Kasadan para çekemez. | Bring your own algorithm. It can submit decisions but cannot withdraw funds. |
| 41–51 | Havuz koşulları → teminat kaydı → katılım → ayrı kasa adresleri. **Önce teminat, sonra katılım** | Selin katılmadan önce lider teminatını kilitler. Her dönem için ayrı bir kasa açılır. | Before Selin joins, the creator locks collateral. Every round has a separate vault. |
| 51–62 | Rezervler → AL → izin kontrolü → Swap ve kasa olayı. **Karar ≠ gerçekleşen işlem** | Agent fiyatı işlem çiftinden okur. Selin ekranı kapatsa da çalışır. Gerçekleşen takasın tutarını ve alıcısını zincirden kontrol edebiliriz. | The agent reads the pair and can run with the browser closed. Verify the fill and recipient on-chain. |
| 62–76 | Simülatör. **100 → 80 + 4 = 84**. Mor 4 teminattan gelir. Ardından **100 → 120 − 4 = 116**. **Simülasyon · Teminat sınırlı** | Yüzde yirmi zararda Selin'in yüz birimi seksene iner. Lider zararın beşte birini karşılar. Selin'e seksen dört kalır. Aynı oranda kazançta, ücret sonrası yüz on altı. | A 20% loss leaves 80. The creator covers four, leaving 84. A 20% gain leaves 116 after fees. |
| 76–85 | Kapanış dökümü → hak ediş → aynı cüzdan ve makbuz. Sayılar gerçek kayıttan. **Sonucu doğrula** | Dönem sonunda Selin, payına düşen tutarın nasıl hesaplandığını görür ve kendi cüzdanına çeker. | Selin can trace the calculation and claim her share directly. |
| 85–89 | Mor R ile başlayan orijinal logo. **Agentını oluştur. Riskini paylaş.** | RISKIN. Stratejinin arkasında dur. | RISKIN. Stand behind your strategy. |

## Çekim kuralları

- Sürekli ağ etiketi ve test varlığı bilgisi kullan. Simülasyon, gerçek model, algoritma ve geçmiş işlem farklı etiketler alır. 84 ve 116 yalnız simülatörde gösterilir. Örnek teorik getiriler, V4 fiyat koridorunda gözlenen getiriler değildir.
- 51–62 ve 76–85 için [kanıt dosyasındaki](../docs/submission.md) V4 testnet makbuzlarını bekle. Eski V2 aktivasyonunu takas veya hak ediş olarak kullanma. İmzalar çekim dışında, test cüzdanında kullanıcı tarafından verilir. Kişisel MetaMask profili açılmaz. Anahtar oluşturma ekranı, terminal geçmişi, token ve bildirimler kayda girmez.
- [Playwright](https://playwright.dev/docs/videos) ile ayrı Chromium bağlamında ana sayfa, simülatör, Studio, izin özeti, bağlama, keşif, durum, geçmiş ve kapanış ekranları kaydedilebilir. [Ekran kontrolleri](../tests/e2e/amm-browser.mjs) animasyon bitişini ve makbuz kimliğini bekler. [Studio](../tests/e2e/studio.spec.ts) test cüzdanı akışını gösterir. Gerçek kayıt için sahte cüzdan kullanma.
- 1920×1080, 30 fps, 2.670 kare, H.264/AAC MP4 ve ayrı İngilizce SRT. Sayıları en az iki saniye sabit tut. Kırmızı ve yeşile ek olarak işaret ve açıklama kullan. Seslendirme onayından sonra İngilizceyi kısa altyazılara böl. Müzik yalnız lisansı doğrulandığında eklenir.
- Bağımsız çalışma alanı bu dizin. Onay sonrasında sahneler için `src/scenes`, araçlar için `scripts`, kayıt ve ses için `assets`, çıktılar için `output` kullanılacak. Marka kaynağı [RISKIN-brand-v2](../RISKIN-brand-v2/). Claude hareket ve tipografiyi, Astra ekran kaydı, kanıt, ses ve son kontrolü üstlenir. [Remotion](https://www.remotion.dev/docs/) ve [FFmpeg](https://ffmpeg.org/documentation.html) ana uygulamadan ayrı kurulacak. Playwright'ın dahili kayıt aracı tek başına son render ve ffprobe doğrulaması sağlamaz.
- Türkçe için [Gemini Flash TTS veya Flash-Lite TTS](https://aistudio.google.com/docs/speech-generation) ve Kore sesi değerlendirilecek. Hesabın model listesinde iki 3.8 sürümü de görüldü. [Ücretsiz katman](https://aistudio.google.com/docs/pricing) kotası proje bazında kontrol edilmeli. Kota biterse ücretli geçiş yok. Yerel alternatif macOS Yelda.
