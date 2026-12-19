# RISKIN

Autonomous Trading. Shared Responsibility.

Yerel P0 prototipi, ekonomi ve fabrika sürümü 2. Yalnız Anvil 31337 ve Monad Testnet 10143. Tokenlar değersizdir. Kontrollü fiyatlar yatırım performansı göstermez. Doğrulama kapsamı [P0 kabul kaydında](docs/P0-ACCEPTANCE.md). Ürün kararları [RISKIN.md](RISKIN.md), uygulama ayrıntıları [P0 kararları](docs/decisions/001-p0.md) içindedir.

İlk açılışta arayüz Türkçedir. Üst menüdeki **TR / EN** seçimi tarayıcıda saklanır. Dil değiştirirken form, simülasyon ve cüzdan bağlantısı korunur. Kullanıcının stratejisi, modelin serbest metni ve tanınmayan harici hata mesajları özgün dilinde kalabilir.

## Yerel kurulum

Node 24, pnpm 11.22.0, Foundry 1.7.1 ve Solidity 0.8.30 kullanıldı. Model için Apple Silicon, Swift 6.4, Foundation Models içeren macOS SDK ve kullanılabilir Apple Intelligence gerekir. Model yoksa otomatik takas yapılmaz. Sabit fiyat provası model gerektirmez.

```sh
pnpm install --frozen-lockfile
pnpm contracts
pnpm model:build
pnpm exec playwright install chromium --only-shell
pnpm chain:local
```

Eski v1 manifestini veya çalışan demo ağını değiştirmeyin. v2 için temiz çalışma kopyası ve ayrı Anvil kullanın. Aşağıdaki varsayılan portlar boş olmalı. Anvil terminali açık kalsın. Her yeni Anvil süreci yeni geçici test hesapları üretir. Mevcut süreçte dağıtımı tekrarlamayın. Başka terminalde çalıştırın.

```sh
pnpm chain:deploy
pnpm demo:seed
pnpm api
```

Ayrı terminallerde `pnpm dev` ve `pnpm worker:dev` çalıştırın. [Web arayüzünü](http://localhost:5173) açın. API yalnız 127.0.0.1:8787 üzerinde dinler. Web sunucusu /api yolunu ona yönlendirir. Worker olmadan da katılım, iptal, aktivasyon, kapatma ve hak ediş işlemleri mümkündür.

Test cüzdanına yerel ağı RPC `http://127.0.0.1:18545`, kimlik `31337`, simge MON ile ekleyin. Yeni bir test adresi için `pnpm gas:local 0x...` yalnız herkese açık adresi kullanarak Anvil gas bakiyesi sağlar. Cüzdan menüsünden test tUSDC alın. Kullanıcı anahtarını uygulamaya, terminale veya dosyaya girmeyin. Testler Anvil'in kendi yerel imzacılarını kullanır.

## Doğrulama

```sh
pnpm test:contracts
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm test:model
pnpm test:agent
pnpm test:agent --flat
pnpm test:indexer
pnpm test:capacity
pnpm test:e2e
pnpm chain:check
```

`test:model` üç bağımsız gerçek model gözlemi yapar, işlem göndermez. `test:agent` API açıkken ayrı worker süreçleri başlatır. Yalnız bu test sırasında sürekli worker'ı kapalı tutun. `--flat` yatay fiyat gözlemiyle tek alım izni 10 tUSDC olan ayrı bir hedef dener. Modelin yönünü sabitlemez. Alım veya satış çıktığında kayıp makbuz senaryosunu da sınar. Model beklerse takas kanıtı üretilmez. `test:e2e` yerel API, çalışan web, önceden oluşturulmuş demo kayıtları ve Chromium gerektirir. Anvil zamanını ilerletir ve yeni deneme kasaları ekler. Aktif sunum ağı yerine taze Anvil kullanın. Üretim derlemesini `pnpm web:preview` ve `WEB_URL=http://localhost:4173 pnpm test:e2e` ile sınayabilirsiniz.

## Sunum sırası

1. İki ayrı tarayıcı profiline farklı deneme cüzdanları bağlayın. Oluştur ekranına bir ad ve “Fiyat düştüğünde al. Tek işlemde en çok 20 tUSDC kullan.” yazın. Sınırları çıkar seçeneğini kullanın. Sermaye 100, günlük 40, en fazla dört işlem, satış 20 tMON, tolerans %0,5, karar aralığı 15 dakika, süre 60 dakika örnek seçimlerdir.
2. İzinleri inceleyin ve kasayı oluşturun. Harcama izni ile yatırımı ayrı imzalayın. Agent ayrıntılarından başlatın. Worker'ın gerçek kararını gösterin. WAIT bir işlem değildir. İşlem oluşursa kararı zincir alındısıyla eşleştirin. Durdurma ve yetki kaldırma ayrıdır.
3. Havuz yayınla ile ayrı bir dönem açın. %20 ücret için %10 zarar payının reddini gösterin. Payı %20 yapın. 1.000 tUSDC kapasite için en az 200 tUSDC teminatı doğrulayıp kilitleyin. İkinci cüzdan Keşfet üzerinden lider geçmişini incelesin, 100 tUSDC için −%20 ve +%20 simülasyonlarını karşılaştırsın ve katılsın. Varsayılan asgari 300 için diğer katılımları da alın. Başlangıçtan önce katılım tamamen iptal edilebilir.
4. Kesimden sonra Havuzu başlat, vadede Havuzu kapat ve ardından Hak edişi al seçeneklerini kullanın. Worker da süreleri izler. AI'ın 400 alacağını veya dönem sonucunu garanti etmeyin.
5. Ayrı olarak `pnpm demo:seed` çıktısındaki iki Rehearsal dönemini açın. Liderden farklı üç katılımcı 100, 400 ve 500 yatırdı. 401 emri `eth_call` ile reddedildi, ret makbuzu yok. Kontrollü 400 alımı zincirde gerçekleşti. 800 kapanışında 40 telafi ile 84 + 336 + 420 hak edişi ve 160 teminat iadesini gösterin. 1.200 kapanışında 116 + 464 + 580 hak edişi, 40 ücret ve 200 teminat iadesi var. Lider geçmişindeki iki sonucu karşılaştırın. Bunlar geçmiş Anvil kayıtlarıdır. Komut aynı fabrikada yalnız reddi yeniden sınar. Yarım kalan provayı kullanmadan önce kontrol edin.
6. Kişisel kasada önce durdurun, yetkiyi kaldırın ve iki tokenı kendi cüzdanınıza çekin.

## Monad Testnet hazırlığı

`pnpm chain:check` salt okunur. [Ağ bilgileri](https://docs.monad.xyz/developer-essentials/testnet), [test faucet](https://faucet.monad.xyz/), [test explorer](https://testnet.monadscan.com/). Gerçek dağıtım olmadan explorer makbuzu yoktur.

1. İki ayrı tarayıcı profilinde yalnız test için bir lider ve bir katılımcı cüzdanı hazırlayın. Birebir üç katılımcı provası için bir lider ve üç ayrı katılımcı gerekir. Tüm cüzdanlarda Monad Testnet 10143 seçin. Gas için yalnız test MON alın. Özel anahtar veya kurtarma sözcüğü paylaşmayın.
2. Dağıtıcı ve worker için ayrı, yalnız 10143 ağına izin veren, test gas bakiyeli iki yerel JSON-RPC imzacı hazırlayın. Bu servisler repoda hazır gelmez. `.env.example` adları gösterir. `DEPLOYER_ADDRESS` ve `WORKER_ADDRESS` herkese açık adreslerdir. `DEPLOYER_SIGNER_URL` ile `WORKER_SIGNER_URL` erişimi kısıtlı farklı `http://127.0.0.1:<port>` servislerine gitmelidir. Değişkenleri ilgili sunucu süreçlerine dışarıdan verin. Tarayıcıya taşımayın.
3. `pnpm chain:check` ile ağ kimliğini, iki ayrı yerel adres ve servis tanımını kontrol edin (`rolesConfigured`). Bu komut imza yetkisini veya bakiyeyi sınamaz. İki adresi, imza kapsamını ve test MON bakiyelerini yerel imzacılarda ayrıca doğrulayın. Bunlar hazır olmadan dağıtmayın.
4. Yerel testlerden ve ayrı dağıtım kararından sonra, temiz kurulumda `pnpm contracts` ile ABI üretin. Bir kez `CHAIN_ID=10143 pnpm chain:deploy --monad-testnet` çalıştırın. `.runtime/10143.json` içindeki fabrika adresini ve dağıtım makbuzunu explorer üzerinden kontrol edin. Mevcut manifesti silerek kontrolü atlamayın.
5. Yerel demo süreçlerinden ayrı bir ortamda `CHAIN_ID=10143 pnpm api`, `CHAIN_ID=10143 pnpm worker:dev` ve `pnpm dev` çalıştırın. Dağıtıcı yalnız kurulumda gerekir. Her iki profilde de uygulamanın ve cüzdanın 10143 ağında olduğunu doğrulayın. Cüzdan menüsünden test tUSDC alın. Liderle agent ve dönem oluşturun. Katılımcıyla koşulları inceleyip katılın. Varsayılan asgari tutar için tek katılımcı 300 tUSDC yatırabilir.
6. Aktivasyon, gerçek model kararı, varsa takas, kapanış ve talep makbuzlarını ayrı doğrulayın. Sabit fiyat yolunu ve geçmişi açıkça belirtin. Yerel prova ve E2E betikleri testnette çalışmaz. Dış sunum için web adresi, API ve sürekli çalışan özel worker gerekir.


## Yayına geçiş

`pnpm build` çıktısı `apps/web/dist` dizinindedir. Vercel isteğe bağlıdır. HTTPS üzerinden tek origin kullanın. SPA sayfalarını `index.html` dosyasına, `/api/*` isteklerini özel Node 24 servisine yönlendirin. Geliştirme sunucusunu, imzacıları veya Anvil RPC erişimini internete açmayın. Yayından önce API çağrılarına hız ve erişim sınırı ekleyin, strateji hazırlığında sahipliği doğrulayın, özel verilerin saklanma süresini belirleyin. API ve worker aynı kalıcı SQLite dosyasını görmeli. Worker için Apple Intelligence etkin Mac açık kalmalı. `pnpm model:build` ve `pnpm test:model` ile kontrol edin. Harici AI API anahtarı gerekmez.

Yayın URL’sini ikinci cihazda gerçek test cüzdanıyla açın. Yalnız 10143 üzerinde fabrika, kasa, yayın, katılım, takas, kapanış ve hak ediş alındılarını ayrı kaydedin. Makbuz bağlantısı `https://testnet.monadscan.com/tx/<hash>` biçimindedir. Bekleme kararı ve simülasyon için işlem bağlantısı üretmeyin.

## Worker ve yerel ayarlar

Yeni kurulumda gerekirse `cp -n .env.example .env` çalıştırın. API, worker, dağıtım ve ağ kontrol komutları bu dosyayı okur. Terminal ortamı önceliklidir. Dosyaya yalnız ağ, açık adres, yerel imzacı URL’si, model seçeneği ve kota girin. Özel anahtar veya kurtarma kelimesi girmeyin. Varsayılan ağ 31337’dir.

Gemini 3.5 Flash-Lite için aşağıdaki ücretsiz proje adımlarını uygulayın. `.env` içinde `ENABLE_GEMINI=yes` ayarlayıp API ve worker’ı yeniden başlatın. Studio’da ilgili sürüm için Google’a gönderimi onaylayın. Hedef, kontrollü fiyatlar, test bakiyeleri ve limitler Google'a gider. Hassas bilgi girmeyin. Model seçimi ve izinler imzadan önce sürüme bağlanır. Onay aynı sürümün topluluk havuzlarında da geçerlidir. Eski sürümlerin sağlayıcısı değişmez. Model yanıt vermezse ilgili gözlem atlanır. Sağlayıcı otomatik değişmez.

İzole Anvil ve çalışan API ile `ENABLE_GEMINI=yes pnpm test:agent --flat --gemini` gerçek model ve kontrollü test piyasası kullanır. Sürekli worker’ı bu testte kapatın. Testnet üzerinde çalıştırmayın.

### İsteğe bağlı model karşılaştırması

Varsayılan karar sağlayıcısı Apple Foundation Models. `pnpm test:model` kontrollü üç örneği çalıştırır. Sırasıyla WAIT, 10 tUSDC alım ve 5 tMON satış beklentisini, gerçek seçimi ve süreyi raporlar. Bu örnekler genel model kalitesini veya getiriyi ölçmez.

`pnpm test:model --compare` önce Apple, ardından aynı üç senaryoyla Gemini 3.8 Flash ve Gemini 3.5 Flash-Lite çalıştırır. En fazla altı dış istek gönderir. 3.8 Flash için düşük düşünme düzeyi kullanılır. Her isteğin süresi 25 saniyeyle sınırlıdır. `--flash-only` eklenirse Apple sonrasında yalnız 3.8 çalışır. Önceki 3.1 Flash-Lite için `--include-3.1` eklenirse üç ek istek yapılır. Cüzdan, özel strateji ve işlem imzası kullanılmaz. [Fiyatlar](https://aistudio.google.com/docs/pricing), [proje kotaları](https://aistudio.google.com/rate-limit) ve [veri koşulları](https://ai.google.dev/gemini-api/terms) değişebilir. Komut projenin faturalandırma durumunu doğrulayamaz.

1. Faturalandırması kapalı Free Tier projesini doğrulayın.
2. Repo kökünde Git dışında kalan `.env.gemini.local` dosyasını yalnız hesap sahibinin okuyup yazabileceği izinlerle oluşturun. Anahtarı sadece bu dosyada `GEMINI_API_KEY=` sonuna ekleyin. Ücretsiz projeyi doğruladıysanız ayrı satıra `GEMINI_FREE_TIER_CONFIRMED=yes` yazın.
3. `pnpm test:model --compare` çalıştırın. Yerel dosya yoksa iki değişken de aynı terminal ortamından alınır. Anahtarı karşılaştırma komutu ve açıkça onaylanan Gemini sürümleri için worker okur. Anahtarı sohbete, Git'e veya Vite yapılandırmasına eklemeyin.

Onay veya anahtar yoksa Gemini atlanır ve karşılaştırma eksik sonuçla çıkar. Sağlayıcı hatasında aynı çağrı tekrarlanmaz. Karşılaştırma sonucu otomatik emir oluşturmaz ve mevcut agentın sağlayıcısı değişmez.
