# P0 devir notu

[Kurulum ve demo](../README.md) · [Teknik kararlar](decisions/001-p0.md)

* Önceki geliştirme geçmişi yerel yedekte korunuyor. Bu depo mevcut P0 dosyalarının yeniden gruplandırılmış aktarımıdır. Güncel tek ürün kaynağı `RISKIN.md`. Ekonomi v2, v1 fabrikasına uygulanamaz. Eski demo ve manifesti kendi ortamında saklayın. `.coordination/`, `.runtime/`, derleme ve test çıktıları yereldir.
* Sözleşme yüzeyi `contracts/src`, ortak hesaplar `packages/shared`, ağ ve cüzdan `packages/chain`, süreçler `apps/api`, `apps/worker`, `apps/web`, kalıcılık `database/store.ts`, doğrulama `contracts/test`, `tests/e2e` ve modül testlerinde. ABI değişince `pnpm contracts` çalıştırın.
* Anvil sıfırlanırsa eski manifest başka bir dağıtıma uygulanmaz. v2 için ayrı temiz çalışma kopyası ve yeni yerel Anvil kullanın. Her demo raporu `.runtime/demo-<fabrika>.json` dosyasında, alındılar ilgili Anvil oturumundadır. Uygulama ve worker aynı yerel veritabanını kullanır.
* Dış kabul için iki ayrı testnet imzacı referansı, gas, dağıtım manifesti, sürekli çalışan ve modele erişen özel sunucu, web yayın hedefi ve farklı cihazlardan alındı kontrolü gerekiyor. Kullanıcı anahtarı, seed veya gerçek para gerekmez. Bunlar doğrulanmadan P1/P2 başlatılmadı.
* Arayüz Türkçe açılır. TR / EN anahtarı bağlantıyı ve formu korur. Agent oluşturma, yayın ve katılım için güncel kaynak `apps/web/src`, kararlar [tasarım belgesinde](../apps/web/DESIGN.md). Eski frontend çalışma kopyasını bunun üzerine kopyalamayın.
* [Testnet hazırlık adımlarında](../README.md#monad-testnet-hazırlığı) önce iki tarayıcı cüzdanı, sonra ayrı dağıtıcı ve worker imzacıları var. Son salt okunur kontrol 10143 ağını gördü. Her iki imzacı URL’si eksik. Dağıtım yapılmadı.

* [Yerel v2 kanıtları](P0-ACCEPTANCE.md) kontrollü piyasa ve gerçek cihaz kararlarını ayrı gösterir. Yeni kurulumda geçmiş başka fabrikadan otomatik taşınmaz. Sonraki adım testnet için imzacıları hazırlamak ve `pnpm chain:check` çalıştırmaktır. Dağıtım ve yayın ayrıca başlatılmalıdır.

## Model karşılaştırması sonrası

Varsayılan Apple. Studio’da açık izin verilen sürümler Gemini 3.5 Flash-Lite kullanabilir. [Karşılaştırma komutu](../README.md#isteğe-bağlı-model-karşılaştırması) ayrı sabit örnekler kullanır. Ücretsiz proje onayıyla 3.5 Flash-Lite canlı denemede üç örneği geçti. 3.8 Flash düşük düşünme ayarında 25 saniyeyi aştı. Sürüm oluşturulduktan sonra sağlayıcı değişmez. Bu kontrol testnetin ön koşulu değildir. MetaMask ile oluşturulan hesaplardan deployment ve worker için imzalama entegrasyonu henüz yapılmadı. Testnet dağıtımı veya web yayını yok.
