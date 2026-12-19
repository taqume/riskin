# P0 devir notu

[Kurulum ve demo](../README.md) · [Teknik kararlar](decisions/001-p0.md)

* Önceki geliştirme geçmişi yerel yedekte korunuyor. Bu depo mevcut P0 dosyalarının yeniden gruplandırılmış aktarımıdır. Güncel tek ürün kaynağı `RISKIN.md`. Ekonomi v2, v1 fabrikasına uygulanamaz. Eski demo ve manifesti kendi ortamında saklayın. `.coordination/`, `.runtime/`, derleme ve test çıktıları yereldir.
* Sözleşme yüzeyi `contracts/src`, ortak hesaplar `packages/shared`, ağ ve cüzdan `packages/chain`, süreçler `apps/api`, `apps/worker`, `apps/web`, kalıcılık `database/store.ts`, doğrulama `contracts/test`, `tests/e2e` ve modül testlerinde. ABI değişince `pnpm contracts` çalıştırın.
* Anvil sıfırlanırsa eski manifest başka bir dağıtıma uygulanmaz. v2 için ayrı temiz çalışma kopyası ve yeni yerel Anvil kullanın. Her demo raporu `.runtime/demo-<fabrika>.json` dosyasında, alındılar ilgili Anvil oturumundadır. Uygulama ve worker aynı yerel veritabanını kullanır.
* Dış kabul için web yayını, ikinci cihaz ve kullanıcı işlemlerinin testnet makbuzları bekleniyor. P1/P2 başlamadı.
* Arayüz Türkçe açılır. TR / EN anahtarı bağlantıyı ve formu korur. Agent oluşturma, yayın ve katılım için güncel kaynak `apps/web/src`, kararlar [tasarım belgesinde](../apps/web/DESIGN.md). Eski frontend çalışma kopyasını bunun üzerine kopyalamayın.
* Monad Testnet 10143 üzerinde [Factory v2](https://testnet.monadscan.com/address/0x5a42eBD3022d5F70fefB7379D956f20fDE52ff05) [89472552 numaralı blokta oluşturuldu](https://testnet.monadscan.com/tx/0xd9368e63ec472c4865c51ed1d56752bff3cb911566b62a4254380dae3f81aa50). [Testnet adımlarını](../README.md#monad-testnet-hazırlığı) mevcut manifestle izleyin.

* Sonraki adım Studio üzerinden kişisel kasa oluşturmak. Worker manuel imza bekler. [Kabul kaydı](P0-ACCEPTANCE.md).

## Model karşılaştırması sonrası

Varsayılan Apple. Studio’da açık izin verilen sürümler Gemini 3.5 Flash-Lite kullanabilir. [Karşılaştırma komutu](../README.md#isteğe-bağlı-model-karşılaştırması) ayrı sabit örnekler kullanır. Ücretsiz proje onayıyla 3.5 Flash-Lite canlı denemede üç örneği geçti. 3.8 Flash düşük düşünme ayarında 25 saniyeyi aştı. Sürüm oluşturulduktan sonra sağlayıcı değişmez. Bu kontrol testnetin ön koşulu değildir.

## 19 Aralık 2026 · P0 arayüzü

Kaynak güncellendi. Aktif 4175 önizlemesinin dist dizini ve testnet servisleri korunuyor. Yeni yerel derlemeyi ayrı açmak için repo kökünde `mkdir -p .coordination/monad-ui && CHAIN_ID=10143 pnpm exec vite preview .coordination/monad-ui --config apps/web/vite.config.ts --outDir "$PWD/.coordination/refined-preview" --host 127.0.0.1 --port 4187 --strictPort` çalıştırılabilir. Testnet API 8789 üzerinde açık olmalı. Yerel çıktı yoksa önce `pnpm exec vite build apps/web --outDir "$PWD/.coordination/refined-preview"` çalıştırın. 4186 izole Anvil testidir.

- Durum kontrolü 89499973 numaralı testnet bloğunda yapıldı. Kişisel kasanın süre sınırı geçmişti. ACTIVE kaydı tek başına işlem izni vermez. Yeni süre için yeni koşullar ve imza gerekir. Eski kasada yetki kaldırma ve varlıkları çekme ayrı işlemlerdir.
- Model kararı yerel kayıttır. [Başlatma](https://testnet.monadscan.com/tx/0x39954b3f82882dbfb976baa3eaf4d9ac57998907efddc7f47e85ad75bf0a8b10) doğrulandı. BEKLE kararı takas oluşturmadı. Kontrollü fiyatlar Market.sol içinde. Ana sayfadaki karşılaştırma ve performans örneği simülasyondur.
- Arayüz testleri izole Anvil üzerinde geçti. Testnette gerçek ikinci katılım, kapsam dışı emir reddi, kâr ve zarar kapanışlarıyla hak ediş makbuzlarını ayrıca doğrulayın. Yeni arayüz yayımlanmadı.

## 19 Aralık 2026 · P0.5 son durum

Önceki açık port bilgileri geçersiz. Yerel API, worker, imza arayüzü, Anvil ve Vite kapatıldı. Aynı anda tek önizleme kullanın. Yerel test için README içindeki izole AMM komutları çıkışta süreçleri kapatır.

FactoryV3, harici agent API'si, Python örneği, worker ve iki dilli arayüz yerelde entegre edildi. [Kanıtlar](submission.md) yerel ve testnet kayıtlarını ayırır. Temiz kopyada kilitli çevrimdışı kurulum, derleme, tip, lint, 53 Node, 24 Foundry ve 17 Playwright testi geçti. Ardından ana çalışma alanında tarayıcı kapatma ve makbuz eşleme testi de geçti. Modelin işlem açacağı garanti edilemez.

İlk açık iş ayrı testnet yürütücüsü ve özel imza servisini doğrulamak. V2 kaydını koruyun. V3 için yeniden tahmin, MetaMask dağıtım onayı, yeni kasa ve dönem gerekir. Başka cihazdan erişim, testnet takas ve ödeme kanıtları, kayıt ve yayın henüz tamamlanmadı.

## V4 · DEX ve çekim hazırlığı

Bir sonraki hedef V4. Önceki V3 dağıtım önerisini [V4 yayın adımları](submission.md#v4-release) günceller. Uniswap V2 Core çiftinde yerel Apple, Python, teminatlı dönem, ödeme, tarayıcı ve rezerv kontrolleri geçti. Herkese açık çiftte fiyat manipülasyonu ve kapanış riski var. Yürütücü imza servisi ve kullanıcı imzaları bekleniyor. Monad üzerinde yeni dağıtım yapılmadı. [89 saniyelik kurgu](../video/README.md) taslak. Ses ve render onay bekliyor.

## Teslim · 19 Aralık

GitHub açık kaynak paylaşımı ile çalışma ortamı ayrı. Vercel veya dış API tüneli yok. /api/mon-usd yalnız referans fiyatı döndürür. 54 Node testi, tip, lint ve production derlemesi geçti. Video ekranları Anvil çalıştırmalarına aittir. Testnet V4 dağıtımı ve kapanış riskleri halen açık.
