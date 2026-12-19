# P0 kabul kaydı

Yerel kapsam Node 24, pnpm 11, Solidity 0.8.30, Foundry 1.7.1, Anvil 31337, Chromium ve Apple Foundation Models. Sözleşme ABI v2. Testnet bölümü dışındaki makbuzlar yereldir. Dış kabul açık.

19 Aralık 2026 yerel doğrulamasında 18 Foundry testi (üç fuzz testi 256’şar örnek, invariant 64 koşu ve 2.048 çağrı), 33 Node testi ve 11 Chromium testi geçti. Tip kontrolü, lint, sözleşme derlemesi ve üretim web derlemesi başarılı. v2 için eski oturumdan ayrı Anvil, API ve web önizlemesi kullanıldı. Son salt okunur testnet kontrolünde blok 89.445.273 ve `rolesConfigured=false` görüldü.

| Kimlik | Deney ve sonuç | Kanıt |
|---|---|---|
| T01 | Ziyaretçi okudu. 143 ağı ve ret yanıtı para hareketi yaratmadı. | Playwright studio, layout |
| T02 | Eksik alanlar soruldu. 20 tek alım ve 10 günlük bütçe engellendi. | API strategy, Playwright studio |
| T03 | Bağımsız model sorgularında WAIT, BUY 10 ve SELL 5 gözlendi. Ayrı worker deneyinde BUY 10 doğrulandı, ardından iki WAIT işlem üretmedi. | test:model, test:agent --flat |
| T04 | Bozuk çıktı, eski gözlem, yanlış parite, sıfır emir ve sıfır kota yolları sınandı. | worker/model, test:agent |
| T05–06 | Sahip dışı çekim, keyfî çağrı ve eski nonce reddedildi. İptal sonrası iki varlık çekilebildi. | VaultTest, studio |
| T07–08 | Geçersiz koşullar ve eksik onay kasa oluşturmadı. İptal ve yeniden giriş doğrulandı. | VaultTest, studio |
| T09 | İki cüzdan son 100 için eşzamanlı başvurdu. Biri 100 yatırdı. Diğeri CapacityExceeded ile döndü ve tUSDC bakiyesi aynı kaldı. | test:capacity, testFundingRulesAndTime |
| T10–11 | Minimum, geç aktivasyon, başlangıç ve bitiş sınırları, UTC bütçe yenilemesi sınandı. | VaultTest |
| T12 | Tek sabit rota ve alıcı. Yetkisiz adaptör çağrısı, keyfî transfer, 401 emir, düşük minOut ve süre reddi sınandı. | VaultTest, demo:seed |
| T13 | Hash kaydı kaybedildi. Yeni worker alındıyı karar özetiyle buldu. Nonce ikinci kez ilerlemedi. | test:agent |
| T14 | Yeni kişisel sürüm önceki topluluk kural özetini değiştirmedi. | testPersonalAndVersion |
| T15–16 | 1.200 kapanışında 1.160 katılımcı, 40 ücret, 200 teminat iadesi. 800 kapanışında 840 katılımcı, 160 iade, 100 yatırana 84. | demo:seed, EconomyTest, pool |
| T17 | 200 ve 0 kapanışlarında 360 ve 200 toplam hak. Bu iki uç durum muhasebe vektörüdür. | Ortak JSON, EconomyTest |
| T18–20 | İşlemsiz kapanış, katılımcıyla kapanış ve başarısız likidite benzetimi sonrası tekrar deneme geçti. | VaultTest, pool |
| T21–22 | Kısmi ve farklı sıra, çift talep, bağış, başarısız aktarım ve token geri çağrısında yeniden giriş sınandı. | VaultTest |
| T23 | Sayfa yenileme, yinelenen olay ve bellek içi imleç bozularak yeniden okuma geçti. Gerçek ağ çatallanması oluşturulmadı. | pool, test:indexer |
| T24 | Sekiz ortak kapanış satırı, üç katılımcı, UI simülatörü ve tek atomik birim kalıntı sınandı. | vectors.json, layout, EconomyTest |
| T25 | Chromium mobil boyutlarında katılım ve çekim geçti. Fiziksel ikinci cihaz, yayın URL’si ve testnet explorer alındısı bekliyor. | Playwright pool, studio |
| T25a | Zarar payı sıfır, ücretten düşük veya teminat bir atom eksik olduğunda yayın reddedildi. Fazla teminat işlem dışında kaldı. | VaultTest, EconomyTest, studio |
| T25b | İki kapanışta 2.000 anapara, 40 ücret, 40 teminat kullanımı, lider ve katılımcı neti sıfır. 200 olay yeniden okundu. Eksik geçmiş yeni lider sayılmadı. | history, test:indexer, language, pool |

## Kabul sınırı

* Tarayıcı cüzdan testleri EIP-1193 test sağlayıcısı aracılığıyla gerçek Anvil işlemleri imzalar. Harici cüzdan eklentisi veya fiziksel telefon kapsamı açık.
* İki sabit fiyat yolu ve otomatik model kararları ayrı deneylerdir. Model her çalışmada aynı yönü seçmek zorunda değildir. Kapanış satışı sözleşmenin işidir.
* Vade sözleşme zamanına bağlıdır. Foundry bu nedenle block-timestamp uyarıları verir. İnvariant testinde seçili hedefler için zorunlu olmayan keşif çağrılarında uyarı görülebilir. Ayrı güvenlik denetimi yapılmadı.
* İmzalanmış testnet takası ve web yayını gerçekleşmeden P0 geçmez. P1 ve P2 açık kaldı.


## Yerel model kanıtı

`pnpm test:agent --flat`, kişisel kasa `0x204dcAc30f564Cd319caDef84F8bfb944c1dFb28`, karar `0xe91b44c85a74fad051ba8f947e8c3029af50a9295c7a83de9e5c959cdc692065`. Gerçek Apple Foundation Models kararı, önceden belirlenmiş 1 tUSDC fiyatında 10 tUSDC → 10 tMON. Makbuz `0x3a810a61b6897301918e50578e3415fbe6496bbf207341e0b0e548fdaa235160`. İki WAIT ve sıfır kota kontrolünde yeni emir oluşmadı. Kayıp hash zincirden yeniden bulundu, yetki iptal edildi ve iki varlık çekildi. Çok koşullu ayrı hedef üç WAIT verdi. Test zamanı ilerletildi.

Önceki denemede 10 istenmesine rağmen model 40 seçti ve o sıradaki sözleşme tavanı 40 olduğu için yerel emir gerçekleşti. Desteklenen açık alım ve satış kalıpları artık hem hazırlamada hem worker aşamasında tavanı sınırlıyor. Metnin tüm anlamını doğrulama garantisi yok. Geçersiz çıktı ya da sağlayıcı yokluğu sahte WAIT üretmez. İmza sırasında bağlantı kaybı uzlaştırma bekler.

## Tarayıcı ve tutar denetimi

Üretim derlemesi yerel API ve Anvil ile Chromium'da sınandı. Ana sayfa, Discover, Studio, havuz, hareketler, hesap dökümü, Portfolio ve My Agents sayfaları 1440, 1280, 1024, 768, 390 ve 360 piksel genişliklerde açıldı. Taşma kontrolleri ve izlenen akışlarda tarayıcı hatası kontrolü geçti. Bu kontrol her ödeme ekranında tam klavye, ekran okuyucu veya fiziksel cihaz denetimi kapsamıyor.

Önceki sürümde virgül ayracı tutarı büyütebiliyor, tutar değişince onay işaretli kalıyor ve ek yatırım önizlemesi sadece son yatırımı gösteriyordu. Regresyon testleri artık 1,5 tUSDC için 1.500.000 atomik birim bekliyor. 1,000 gibi belirsiz girişler engelleniyor. Tutar değişince tekrar onay gerekiyor. 40 üzerine 60 ekleyen cüzdana %20 kayıpta toplam 84 tUSDC gösteriliyor. İptal, tam iade hakkı yaratıyor. Ödeme ayrıca zincir alındısı gerektiriyor.

Kapanış ekranında net toplam tüm hak sahiplerini içerir. Geçmiş ödemeler yalnız Claimed olaylarından gelir. Anvil oturumu kapanınca aşağıdaki yerel adreslerin makbuzları mevcut RPC'den okunamaz.

| Kanıt | Yerel adres |
|---|---|
| Fabrika | `0xd0256F4eB05f311b540606c389f5Ed93626D6095` |
| Kontrollü zarar | `0x5Ee00b66A27EFE11A55E6C24c0b2e6C9A826d3f8` |
| Kontrollü kâr | `0xC372a4456Bb2207197f55e2c05B762d26740bd40` |

| Kontrollü dönem | Kapanış | A cüzdanı | Lider |
|---|---|---|---|
| Zarar | `0x55e58103a9244f23f9cca77212de87f855d61fe40230e1d85c4b939f31d63a6a` | `0x920557c6adea380b371d5f4ff26ace1049315e58d6e9cd2df13a78e85e8d62cb` | `0x2ba73920603c3f3f2e703a68c330a7c8c29daf4f12880deaa70267e63c1c7bf8` |
| Kâr | `0x2acd975608f495b0f0090b6d406814c5fd60c8e63f164901ec7603a652075fc9` | `0xdbb684e79494c67e1b3e0a85dbfe1af08d0c780ceeee49e46261178f31a25ab6` | `0x59cdff930f01be457cb0a132bfe719fbaa4869c959bf37d33fbbf6322c38c694` |

Kalan katılımcıların makbuzları aynı Anvil oturumundaki `.runtime/demo-<fabrika>.json` dosyasında. 401 reddi tarihsel `eth_call` ile yeniden üretildi. 400 alımı kontrollü test emridir.

Sıfırdan kurulumda adresler değişir. Monad Testnet bağlantısı için [ağ bilgileri](https://docs.monad.xyz/developer-essentials/testnet) ve [explorer](https://testnet.monadscan.com/) kullanılabilir. Bu bağlantılar dağıtım kanıtı değildir.

## İki dilde yerel kabul

19 Aralık 2026 arayüz güncellemesinde ayrı Anvil, API ve üretim derlemesiyle 10 Chromium testi ve 21 Node testi geçti. Derleme, tip ve lint kontrolleri tamamlandı. TR ve EN akışlarında agent oluşturma, yetkiyi kaldırma, ayrı teminatlı dönem, ikinci cüzdanla katılım, iptal ve ayrı kapanıştan hak ediş doğrulandı. Ağ gönderimden sonra değiştiğinde makbuz uyarısı yenilemede korunuyor. Dil değişimi imza istemedi. Ana sayfadaki 100 → 84 / 116 örnekleri simülasyondur. Önceki gerçek model kanıtları ayrı oturuma aittir.

## Karar içeriği ve model karşılaştırması

19 Aralık 2026, izole Anvil 31337. Apple Foundation Models kontrollü denemede WAIT, BUY 10 tUSDC ve SELL 5 tMON seçti. Bu üç sorgu işlem göndermedi. Gemini HTTP istek ve hata yolları test yanıtlarıyla doğrulandı. Anahtar ve ücretsiz proje onayı olmadığı için canlı Gemini karşılaştırması eksik kaldı.

Ayrı worker çalışmasında `0x1704549A5B6a7D452dF93D3785b1EECf79128Af0` kasasının 10 tUSDC alımı `0x0112e686f235fbfde83f5927ad86cf6c264ca13690bd5a604c274bef174c2f0c` makbuzuyla eşleşti. Karar açıklaması test sırasında değiştirilince içerik doğrulanamadı. Özgün kayıt geri kondu. Worker kayıp alındıyı buldu. Sonraki iki WAIT işlem üretmedi. Geçici olay önbelleği 263 zincir kaydından yeniden kuruldu.

Son doğrulamada 37 Node ve 11 Chromium testi, tip kontrolü, lint ve üretim derlemesi geçti. Karar özeti ayrıca 360 ve 1440 pikselde kontrol edildi. Sözleşme veya ekonomik formüller bu aşamada değişmedi. Monad Testnet bağlantısı salt okunur, dağıtım ve imzacılar bekliyor.

## Gemini Free Tier karşılaştırması

İlk anahtarsız kontrolden sonra 19 Aralık 2026 tarihinde sabit test verileriyle canlı sorgular çalıştırıldı. WAIT, BUY 10 tUSDC, SELL 5 tMON sırasıyla Apple 1707/763/669 ms, Gemini 3.5 Flash-Lite 1087/812/627 ms sürelerinde üç beklentiyi karşıladı. Gemini 3.8 Flash ilk gözlemde kullanılabilir sonuç vermedi. Düşük düşünme düzeyiyle yapılan ayrı deneme 25.005 ms sonunda zaman aşımına uğradı. İki karşılaştırma komutu da eksik sonuçla çıktı. 3.1 Flash-Lite bu turda canlı denenmedi. Emir gönderilmedi. İşlem sağlayıcısı Apple olarak kaldı. Son kontrolde 38 Node testi, typecheck ve lint geçti.

## Gemini worker

19 Aralık 2026. İzole Anvil üzerinde ilk Gemini 3.5 Flash-Lite denemesinde alım gerçekleşti. İkinci gözlemde model yanıtı alınamadığı için test başarısız oldu. Worker o gözlemde emir vermedi. Ayrı tekrar testinde gerçek model kontrollü fiyatla BUY 10 tUSDC ve iki HOLD kararı verdi. Sadece ilk karar takas üretti. Yerel makbuz `0xe3a34b573eb8956a2440f7068eb017ffc4ec585c342153f15165d6e17d5507f6`. Karar özeti, yeniden başlatma, yetki iptali ve çekim doğrulandı. Testnet işlemi yapılmadı.

## Monad Testnet · 19 Aralık 2026

Monad Testnet 10143 üzerinde [Factory v2](https://testnet.monadscan.com/address/0x5a42eBD3022d5F70fefB7379D956f20fDE52ff05) [89472552 numaralı blokta oluşturuldu](https://testnet.monadscan.com/tx/0xd9368e63ec472c4865c51ed1d56752bff3cb911566b62a4254380dae3f81aa50). Gönderen, oluşturma verisi ve worker adresi kontrol edildi. Explorer kaynak kodu doğrulaması yapılmadı. 42 Node testi ve 7 temsili tarayıcı imza senaryosu geçti. Testnet üzerinde kişisel kasa, model kararı, ayrı teminatlı dönem, katılım, sınır reddi, takas ve iki yönde hak ediş henüz doğrulanmadı.
