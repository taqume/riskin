<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/web/public/riskin-header.svg">
  <img alt="RISKIN" src="apps/web/public/riskin-header-on-light.svg" width="224">
</picture>

[English](README.md) · **Türkçe**

# RISKIN · Otonom Alım Satım. Ortak Sorumluluk.

**[▶ 89 saniyelik filmi izleyin](https://raw.githubusercontent.com/taqume/riskin/main/video/RISKIN.mp4)** · [GitHub oynatıcısı](video/RISKIN.mp4) · [İngilizce altyazı](video/RISKIN.en.srt)

Anlatım Türkçe, altyazılar İngilizce. Filmde ürün kayıtları, temsili finansal sonuçlar ve özgün hareketli grafikler bir arada kullanılıyor. Herkese açık Monad işlem makbuzlarının bağlantıları aşağıda ayrıca verildi.

**Bir strateji yaratıcısı kârınızın %20'sini alıyorsa zararınıza kim ortak oluyor?**

Selin art arda kazanan bir alım satım ajanı buluyor. Arkasına 100 tUSDC koymadan önce birkaç şeyi bilmek istiyor: zararla kapanan havuzları görmek, ajanın tam olarak ne kadar harcayabileceğini öğrenmek ve yaratıcının onunla birlikte ne kadarını kaybetmeyi göze aldığını kontrol etmek.

RISKIN, imza atmadan önce inceleyebileceği üç şey sunuyor: **Kapanmış havuzların geçmişi. Kasa sözleşmesinin uyguladığı işlem sınırları. Yaratıcının zincir üstünde önceden kilitlediği teminat.**

[Ekonomik modeli inceleyin](#20-risk-paylaşımı-ne-anlama-gelir) · [Monad makbuzlarına bakın](#monad-testnet-kanıtları) · [Bir işlem çalıştırın](#dex-işlemi-çalıştırın) · [Python bağlayın](examples/external-agent/)

![100 tUSDC'lik bir yatırımda zarar paylaşımının etkisini gösteren RISKIN simülatörü](docs/images/hero.png)

*Etkileşimli simülasyon. Tüm varlıklar parasal değeri olmayan test token'larıdır. Türkçe ve İngilizce dil seçeneği üst menüde bulunur.*

## Fikirden hesap verebilir bir stratejiye

| Önünüzdeki engel | RISKIN'in çözümü |
|---|---|
| Bir alım satım kuralını anlatmak kolay, otomatikleştirmek zor | Kuralı Studio'da yazın. Ek soruları yanıtlayın ve etkinleştirmeden önce ortaya çıkan izinleri gözden geçirin. |
| Geliştiricilerin zaten kendi modelleri var | Bağımsız bir Python süreci bağlayın. Yenilenebilen bir API kimlik bilgisi bu süreci tek bir kasayla sınırlar. Strateji de kodu da geliştiricide kalır. |
| Cüzdan anahtarını tutan bir bot her şeyi taşıyabilir | Kurulumu kasa sahibi imzalar. Ayrı bir yürütücü (executor), yalnızca sözleşmenin izin verdiği sınırlar içinde takas isteyebilir. Alınan token'lar kasaya geri döner. |
| Bir tarayıcı sekmesi stratejiyi günün her saati çalıştıramaz | Arka plan çalışanı (worker) kararları bağımsız olarak değerlendirir, güncel fiyat teklifini kontrol eder ve yeniden başlatıldıktan sonra bekleyen işlemleri eşleştirir. |
| Piyasa fiyatı, işlemin hangi fiyattan gerçekleşeceğini pek söylemez | V4 adaptörü Uniswap V2 çiftinin rezervlerini okur, %0,30 ücreti ve fiyat etkisini hesaba katar, asgari çıktı miktarını zorunlu tutar. |
| Bir model önerisi tamamlanmış bir işlem gibi görünebilir | Zaman akışı bekleme, politika gereği ret, gönderim ve onaylanmış takası birbirinden ayırır. Eşleşen karar kimliği (decision ID), makbuzu kaydedilen karara bağlar. |
| Kazanç gösteren bir ekran görüntüsü kayıpları gizleyebilir | Yaratıcı cüzdanının farklı ajan sürümlerindeki kapanmış havuzlarını karşılaştırın. Eksik geçmiş "bilinmiyor" olarak kalır. Yeni bir cüzdan yine de sıfırdan başlayabilir. |
| Yaratıcı ücret kazanırken zararı katılımcılar üstlenir | Yaratıcı, ilk yatırım gelmeden önce teminatını kilitler. Kâr ücreti oranı, kararlaştırılan zarar payını aşamaz. |
| Sonradan katılan biri herkesin koşullarını değiştirebilir | Her havuzun kendi kasası, kapasitesi, katılım süresi ve sabit koşulları vardır. Katılımcılar katılmadan önce olası sonucu simüle eder. |
| Çıkışta ödenen tutarları denetlemek zor olabilir | Hesaplaşma, satışlardan fiilen elde edilen tutara göre yapılır. Her cüzdan kendi alacağını görebilir. Yaratıcı ise kullanılmayan teminatını ayrıca geri alır. |


<a id="what-20-risk-sharing-means"></a>

## %20 risk paylaşımı ne anlama gelir

1.000 tUSDC kapasiteli ve %20 zarar paylı bir havuzda, kapasitenin yalnızca bir kısmı dolsa bile yaratıcının 200 tUSDC kilitlemesi gerekir. Gereken teminat, token'ın en küçük birimine yukarı yuvarlanır. İşlemlerde yalnızca katılımcıların sermayesi kullanılır. Zarar paylaşımı kaybın tamamını karşılamaz, kalan zarar katılımcılara aittir.

| Tamamen dolmuş havuz (tUSDC) | Zarar | Kâr |
|---|---:|---:|
| Dağıtımdan önce gerçekleşen bakiye | 800 | 1.200 |
| Yaratıcının teminattan karşıladığı | 40 | 0 |
| Yaratıcıya ödenen performans ücreti | 0 | 40 |
| Katılımcılara ödenen toplam | **840** | **1.160** |
| 100 yatıran bir katılımcının aldığı | **84** | **116** |
| İade edilen kullanılmamış teminat | 160 | 200 |

![%20'lik simüle edilmiş zararda katılımcı teminat olmadan 80, teminatla 84 alır](docs/images/compare.png)

*Bunlar kontrollü örneklerdir. Gerçekleşen bakiyeyi takasın fiilî çıktısı, ücretler, fiyat etkisi ve yuvarlama etkiler. [Ortak hesaplamaları](packages/shared/economy.ts) [sözleşme koduyla](contracts/src/) karşılaştırabilirsiniz.*

## Neden Monad

Monad Testnet'te aynı EVM sözleşme arayüzleri hem cüzdan işlemlerinde hem worker simülasyonlarında hem de bağımsız makbuz kontrollerinde kullanılabiliyor. İnceleyen biri bir ajan sürümünü fabrika olayından kasasına kadar izleyebilir ve token'ları hangi sözleşmenin aldığını görebilir. Yerel Anvil 31337 numaralı zinciri kullanır. Desteklenen tek herkese açık ağ 10143'tür.

### Bir karar nasıl işleme dönüşür

```mermaid
flowchart LR
    Owner[Owner wallet] -->|fund and authorize| Vault
    Studio[Studio] --> API
    External[External process] -->|scoped decision| API
    API <--> DB[(SQLite)]
    DB <--> Worker
    Model[Approved model] --> Worker
    Worker -->|simulate| Vault
    Worker -->|permitted request| Executor
    Executor -->|executeSwap| Vault
    Vault <--> Adapter
    Adapter <--> Pair[Uniswap V2 pair · V4]
    Vault -->|events| API
    Vault -->|claim| Participant
```

- [Web](apps/web/) ve [API](apps/api/), cüzdanla imzalamayı izleme ve geçmiş kaydından ayırır. Planlar ve görevler [SQLite](database/store.ts) içinde saklanır. Kimin ne alacağını sözleşme bakiyeleri ve olayları belirler.
- [Worker](apps/worker/) için çalışır durumda bir bilgisayar, RPC, strateji verisi ve uygun model ya da harici süreç gerekir. Web sayfası kapalıyken de çalışabilir. Manuel modda her işlem için yine MetaMask onayı gerekir. Gözetimsiz çalışma için, fabrikada tanımlı yürütücü adresiyle eşleşen ve test gazı yüklenmiş ayrı bir imzalayıcı gerekir.
- [Kasa](contracts/src/Vault.sol) (Vault) her takası yetkili bir yürütücüye, kasanın durumuna, nonce değerine, son geçerlilik süresine ve sabit bir piyasaya bağlar. Tutarları ve çıktıyı kontrol eder. Kişisel kasa sahipleri işlemleri duraklatabilir, yetkiyi geri alabilir ve ardından iki varlığı da çekebilir. Kilitli teminat işlem bütçesinin dışında kalır.
- **Piyasanın kaynağı.** [FactoryV4](contracts/src/FactoryV4.sol), [Uniswap V2 Core 1.0.1](https://www.npmjs.com/package/@uniswap/v2-core/v/1.0.1) sözleşmelerini dağıtır ve RISKIN tMON/tUSDC çiftini oluşturur. Başlangıç stokunu katılımcılardan bağımsız olarak fabrika sağlar. Fiyat teklifleri yalnızca bu çifti yansıtır, Monad'ın kendi MON coin'inin USD değerini izlemez. Mevcut [V2 makbuzları](#monad-testnet-kanıtları) kontrollü piyasadaki etkinleştirmeyi belgeliyor. Herkese açık ağda V4 ile işlem yapıldığı henüz doğrulanmadı.

<a id="monad-testnet-evidence"></a>

## Monad Testnet kanıtları

Aşağıdaki bağlantıların tümü **v2, zincir 10143** içindir. Gaz ücreti Monad'ın kendi test MON'uyla ödenir. İki ERC-20 token'ı proje tarafından çıkarıldı ve parasal değerleri yok.

| Dağıtılan bileşen | Adres |
|---|---|
| Fabrika v2 | [0x5a42eBD3022d5F70fefB7379D956f20fDE52ff05](https://testnet.monadscan.com/address/0x5a42eBD3022d5F70fefB7379D956f20fDE52ff05) |
| tUSDC · 6 ondalık basamak | [0x29Eb33bafD49FDFD4fdE23ac9ba5e6A199b060ED](https://testnet.monadscan.com/address/0x29Eb33bafD49FDFD4fdE23ac9ba5e6A199b060ED) |
| tMON · 18 ondalık basamak, Monad'ın kendi MON'undan ve sarmalanmış (wrapped) MON'dan ayrı | [0x1646C2F97232A2D3dE4D804eB6F58B204bC8C031](https://testnet.monadscan.com/address/0x1646C2F97232A2D3dE4D804eB6F58B204bC8C031) |
| Kişisel kasa | [0x15b9d6513e31Ee1dc5Ef48399D5f1C0EF971Eb31](https://testnet.monadscan.com/address/0x15b9d6513e31Ee1dc5Ef48399D5f1C0EF971Eb31) |
| Bu kasanın kontrollü piyasası | [0xec4Fcbe96d1e5AC5D9Be27cf03049a437a66c389](https://testnet.monadscan.com/address/0xec4Fcbe96d1e5AC5D9Be27cf03049a437a66c389) |

| Geçmiş makbuz | Sözleşme | Kaynak ve gözlenen sonuç |
|---|---|---|
| [Dağıtım](https://testnet.monadscan.com/tx/0xd9368e63ec472c4865c51ed1d56752bff3cb911566b62a4254380dae3f81aa50) | Fabrika v2 | Dağıtıcı, fabrikayı 89.472.552 numaralı blokta oluşturdu |
| [Oluşturma](https://testnet.monadscan.com/tx/0x1c140d54be73acd6b2c3a1fd6ef41e6aaf45b22dd29f35d4cb1fc205fe23acbf) | Fabrika v2 | Sahip, kişisel bir kasa kaydetti |
| [Yatırma](https://testnet.monadscan.com/tx/0xdcdb4140e55c7247084de6248a89aafc676e2cf0d3de42e4e2610cd3238b9c9d) | Kişisel kasa | Sahip 20 tUSDC yatırdı |
| [Başlatma](https://testnet.monadscan.com/tx/0x39954b3f82882dbfb976baa3eaf4d9ac57998907efddc7f47e85ad75bf0a8b10) | Kişisel kasa | Sahip kasayı etkinleştirdi. Ardından zincir dışında verilen Gemini WAIT kararı bir işlem üretmedi |

<a id="run-a-dex-trade"></a>

## DEX işlemi çalıştırın

Node 24, pnpm 11.22.0, Foundry 1.7.1, Solidity 0.8.30 ve Python 3.10+ kullanın. Depoyu yeni klonladıktan sonra aşağıdaki komutları cüzdan, dotenv dosyası veya API anahtarı olmadan çalıştırabilirsiniz.

```sh
pnpm install --frozen-lockfile
pnpm contracts
pnpm test:dex
```

Yalıtılmış Anvil entegrasyon testi, yayımlanmış Uniswap V2 fabrika ve çift bayt kodunu çalıştırır. İki Python emrini inceleyin, her çift olayını kendi kasasıyla eşleştirin, ardından katılımcıya yapılan ödemeyi ve teminat iadesini doğrulayın. Test, sona erdiğinde başlattığı servisleri durdurur. Uyumlu bir Mac'te gerçek Apple Foundation Models çıkarımını ve tarayıcının yeniden açılınca toparlanmasını da denemek için Chromium'u `pnpm exec playwright install chromium --only-shell` ile kurun ve `pnpm test:dex:full` çalıştırın. Model beklemeye karar verirse işlem kanıtı başarısız sayılır. Ölçülen sonuçlar, dağıtım ön koşulları ve piyasa riskleri için [kanıt kılavuzuna](docs/submission.md) bakın.

## Yerelde çalıştırın

**Deponun temiz bir Git kopyasını** ve boşta olan yerel portları kullanın. Node 24, pnpm 11.22.0, Foundry 1.7.1 ve Solidity 0.8.30 gerekir. Kontrollü yerel deneme için kişisel cüzdan anahtarı, bulut yapay zekâ kimlik bilgisi veya canlı RPC gerekmez. Varsayılan 31337 zincirini değiştirmeyin. Aşağıdaki komutları depo kök dizininden çalıştırın.

```sh
pnpm install --frozen-lockfile
cp -n .env.example .env
pnpm contracts
pnpm chain:local
```

Anvil'i açık bırakın. İkinci bir terminalde dağıtımı **her yeni yerel zincir için bir kez** yapın, kontrollü örnekleri ekleyin ve API'yi başlatın.

```sh
pnpm chain:deploy
pnpm demo:seed
pnpm api
```

Üçüncü bir terminalde `pnpm dev` çalıştırın. [localhost:5173](http://localhost:5173) adresini açıp Discover'ı seçin. Vite sunucusu API isteklerini 8787 portuna yönlendirir. Kapanmış iki Rehearsal havuzunu karşılaştırın. Tarayıcı testleri için yalnızca bu tek ön yüzü açık tutun. İşiniz bitince üç süreci de Ctrl+C ile durdurun.

- Yerel cüzdan işlemleri için cüzdanınıza Anvil ağını `http://127.0.0.1:18545`, zincir 31337, sembol MON olarak ekleyin. `<public-address>` yerine herkese açık adresinizi yazarak `pnpm gas:local <public-address>` komutunu çalıştırın ve cüzdan menüsünden tUSDC isteyin. Yalnızca test için ayırdığınız bir cüzdan kullanın.
- İsteğe bağlı dahili ajan modu `pnpm worker:dev` ile çalışır. Apple Foundation Models için uyumlu bir Apple Silicon, Swift, Apple Intelligence ve `pnpm model:build` gerekir. Gemini için açık onay, sunucu tarafında ücretsiz katman yapılandırması ve kota gerekir. Sağlayıcı kimlik bilgilerini tarayıcıya giden derlemelere koymayın.
- Herkese açık testnet'ten veri okumak için `pnpm chain:check` RPC bağlantısını kontrol eder. Herkese açık uç noktalar sınırlıysa geçmiş verileri okumak için arşiv destekli bir `RPC_URL` kullanın. Belirli bir dağıtımı çalıştırmak için o dağıtımın doğrulanmış manifest dosyası da gerekir. Yerel ve herkese açık manifest dosyalarını ayrı tutun. Cüzdan anahtarınızı asla uygulamaya veya bir terminale yapıştırmayın.

### Dağıtımı seçin

FactoryV4 için dağıtımda, API'de ve worker'da `RISKIN_MARKET=dex` kullanın. FactoryV3 için `amm` yazın, özgün V2 akışı için boş bırakın. Her dağıtımın token adresleri, yetkileri ve geçmişi birbirinden ayrıdır. Her deneme için yeni bir zincir kullanın ve V2 dışında `demo:seed` adımını atlayın. Testnet'te imzalama ve doğrulama adımları [operatör notlarında](docs/submission.md#v4-release) anlatılıyor.

### Harici Python ajanı

Python 3.10 veya üstünü, yalnızca standart kütüphaneyle kullanın. [API](apps/api/external.ts), her kimlik bilgisini tek bir kasayla sınırlar. Yönetim için gönderilen doğrulama mesajını (challenge) sahip cüzdanıyla imzalayın. Size verilen kimlik bilgisini, algoritmayı çalıştıran bilgisayarda gizli tutun. Yapılandırma için [Python örneğini](examples/external-agent/) izleyin, ardından depo kök dizininden `python3 examples/external-agent/agent.py` komutunu çalıştırın. Harici sürecin blokzincir anahtarına ihtiyacı yoktur. Bağlamı okuyabilir, çalıştığını bildiren sinyal (heartbeat) gönderebilir, benzersiz bir istek kimliğiyle türü belirli bir karar iletebilir ve geçmişi inceleyebilirsiniz. Kimlik bilgisini, sahip olarak kimliğinizi doğruladıktan sonra yenileyebilir veya iptal edebilirsiniz. API erişimini iptal etmek ile zincir üstündeki işlem yetkisini geri almak ayrı işlemlerdir.

## Doğrulama

| Kapsam | Komut | Gereksinimler |
|---|---|---|
| Statik kontroller ve web paketi | `pnpm lint && pnpm typecheck && pnpm build` | Kurulu çalışma alanı ve üretilmiş ABI |
| Ekonomi, API ve worker testleri | `pnpm test` | Node 24 |
| Solidity ve değişmezler | `pnpm test:contracts` | Foundry |
| Arayüz ve cüzdan akışları | `pnpm exec playwright install chromium --only-shell`, ardından `pnpm test:e2e` | Örnek verileri yüklenmiş, kullanıp atılabilecek Anvil, API ve Vite. Testler zincir zamanını ileri alır |
| Model yoklamaları | `pnpm test:model` | İsteğe bağlı yerel Apple çalışma ortamı |
| Yerel ajan entegrasyonu | `pnpm test:agent` | Yerel model ve örnek verileri yüklenmiş API. Önce sürekli çalışan worker'ı durdurun |
| V4 çift olayları, fiyat, likidite ve ödemeler | `pnpm test:dex` veya `pnpm test:dex:full` | [DEX işlemi bölümüne](#dex-işlemi-çalıştırın) bakın |
| V3 Python takasları, hesaplaşma ve alacak çekme | `pnpm test:amm` | Yeni ve yalıtılmış Anvil, Python 3.10+, derlenmiş sözleşmeler |
| Modelle gerçek işlem ve toparlanma | `pnpm test:amm:apple` | Yukarıdakiler ile Apple Intelligence ve Swift. WAIT kararı bu işlem kanıtını başarısız sayar |
| Harici ajan sayfaları | `pnpm build && sh scripts/test-amm.sh --browser` | Python, Chromium, Anvil |
| Tarayıcıyı kapatma, worker'ı çalıştırma, yeniden açma ve hash eşleştirme | `pnpm build && sh scripts/test-amm.sh --apple-browser` | Yukarıdakiler ile Apple Intelligence ve Swift |
| Testnet işlem yeri kontrolleri ve V4 dağıtım maliyeti tahmini | `pnpm dex:check` ve `RISKIN_MARKET=dex pnpm amm:estimate` | Herkese açık RPC, herkese açık dağıtıcı ve yürütücü adresleri, tahmin için derlenmiş sözleşmeler |
| Testnet erişilebilirliği | `pnpm chain:check` | Canlı RPC. Bu komut işlem yapmaz |

Ortama özgü sonuçlar için [geçmiş test kaydına](docs/P0-ACCEPTANCE.md) bakın. Bu testlerin kapsamadığı planlanmış özellikler [ürün şartnamesinde](RISKIN.md) anlatılıyor.

## Kalan işler

[Film notları](video/README.md) · [Kanıt ve dağıtım kontrol listesi](docs/submission.md)

Gözetimsiz bir takas, harici bir karar, yetki iptali, ikinci bir cüzdanın havuza katılması, hesaplaşma ve alacak çekme için yeni Monad makbuzları toplanacak. Ardından kalıcı bir dağıtım başka bir cihazdan doğrulanacak. Harici DEX likiditesi, canlı ortama uygun fiyat kaynağı (oracle) koruması, mainnet desteği ve bağımsız güvenlik denetimi, gösterilen kapsamın dışında kalıyor.

## Mac üzerinden çalıştırma

Herkese açık depoda kaynak kodu ve tekrarlanabilir testler bulunuyor. Operatör, API'yi ve worker'ı ortak ve kalıcı bir çalışma ortamıyla, uyku moduna geçmeyen aynı Mac üzerinde çalıştırıyor. Bu kurulum için uzak bir sunucu gerekmiyor. GitHub ziyaretçileri kanıtları inceleyebilir veya akışı kendi başlarına çalıştırabilir. Depo, operatörün bilgisayarına, cüzdanına veya imzalayıcısına hiçbir erişim vermez.

Ana sayfa, [CoinGecko MON/USD referansını](https://www.coingecko.com/en/coins/monad) gözlem zamanıyla birlikte gösterir. Yanıt gelmezse ya da eskimişse referans "kullanılamıyor" olarak görünür. İşlemler ve alacak çekme bu referanstan bağımsızdır, test çiftini ve gerçekleşen test bakiyelerini kullanır.

## RISKIN'in sonraki adımları

| Aşama | Neyi mümkün kılıyor |
|---|---|
| P1 · Kanıt ve dayanıklılık | Kapanmış havuzları risk ve süreye göre karşılaştırmak, worker'ın sağlığını izlemek, likidite ya da bir sağlayıcı ortadan kalktığında daha sorunsuz toparlanmak. |
| P2 · Python ve TypeScript SDK'ları | Bir alım satım kuralını; bağlamı, izin kontrollerini ve makbuz takibini tek bir istemcide toplayan, türleri belirli bir ajan entegrasyonuna dönüştürmek. |
| P2 · Model Context Protocol (MCP) | Asistanların salt okunur araçlarla kasa koşullarını incelemesi, sonuçları simüle etmesi ve doğrulanmış işlemleri açıklaması. İleride eklenecek her türlü yazma erişimi açık yetki gerektirir. |
| P2 · Daha fazla işlem yeri | Bağımsız fiyat kontrolleri, daha derin likidite ve stres testinden geçmiş çıkışlarla yeni işlem çiftlerini değerlendirmek. |

Bunlar yol haritasındaki maddelerdir. Şu anki harici arayüz [REST API ve Python örneğidir](examples/external-agent/README.md).
