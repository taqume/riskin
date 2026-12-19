# RISKIN

**Autonomous Trading. Shared Responsibility.**

*Create. Trade. Share.*

> Build your own trading agent, let it trade within your rules, and back your strategy with locked test collateral.
>
> *Built on Monad.*

**Ürün ve geliştirme rehberi · v2.0 · 19 Aralık 2026 · Monad Blitz Kayseri v2**

| Konu | Karar |
|---|---|
| Ürün | Monad üzerinde kişisel ve topluluk kullanımını birleştiren agentic trading web uygulaması |
| İlk teslim | 19 Aralık 2026, Kayseri. Bir günlük etkinlik için çalışan, son kullanıcıya açık testnet prototipi |
| Okuyucu | Proje sahibi, ürünü geliştiren ekip, kodlama agentı ve demo sorumlusu |
| Durum | İsim ve ana ürün kararları onaylı. Bu metin uygulama şartnamesidir. Özelliklerin tamamlandığını veya denetlendiğini göstermez. |
| Sermaye | İlk teslimde yalnızca ekonomik değeri olmayan test varlıkları. Gerçek işlem imzaları ve sözleşme kayıtları. |
| Dosyanın kullanımı | Repo köküne `RISKIN.md` adıyla koy. Önce kapsam tablosunu, ardından ilgili bölümün kabul testlerini oku. |

## Hızlı erişim

[01 · Ürün](#urun) · [02 · Kapsam](#kapsam) · [03 · Kullanıcılar](#roller) · [04 · Agent Studio](#studio) · [05 · Yetkiler](#yetki) · [06 · Havuz](#havuz) · [07 · Ekonomi](#ekonomi) · [08 · Ekranlar](#ekran) · [09 · İtibar](#itibar) · [10 · Mimari](#mimari) · [11 · Sözleşmeler](#kontrat) · [12 · Veri ve API](#api) · [13 · İşletim](#isletim) · [14 · Uygulama sırası](#plan) · [15 · Kabul testleri](#test) · [16 · Demo](#demo) · [17 · İkinci aşama](#ikinci) · [18 · Roadmap](#gelecek) · [19 · Dayanaklar](#dayanak) · [20 · Agent talimatı](#talimat)

<a id="urun"></a>
## 01 · Ürün, marka ve vaat

**Tek cümle.** RISKIN, kendi trading agentını oluşturup Monad üzerinde çalıştırabildiğin ve teminat koyarak başkalarını stratejine ortak edebildiğin bir sosyal trading platformu.

**İki cümle.** Kullanıcılar kod yazmadan kendi alım satım agentlarını kurabilir veya başkalarının yönettiği dönemsel havuzlara katılabilir. Teminatlı havuzda stratejinin sahibi, kârdan pay alırken gerçekleşen işlem zararının en az aynı oranını önceden kilitlediği teminattan karşılar.

**Temel ilke.** A strategy creator who participates in the upside must also participate in the downside. Teminat yalnızca sözleşmede tanımlanan işlem zararına uygulanır. Kullanıcı sermayesinin büyük kısmını kaybedebilir. Yazılım, fiyat kaynağı ve likidite risklerine karşı sigorta sunulmaz.

**English pitch.** RISKIN lets people create trading agents on Monad and run them within limits enforced by smart contracts. Creators can open a pool, earn a share of profits and commit their own capital to cover at least that same percentage of realized trading losses.

**Marka hikâyesi.** RISKIN, *risk* ve *skin in the game* ifadelerini ortak “sk” harfleriyle birleştiriyor. Türkçedeki “riskin” sözcüğü de katılımcının asıl sorusuna bağlanıyor. “Bu işleme girersem ne kadarını ben, ne kadarını stratejinin sahibi kaybediyor?” İsim bu proje için seçildi. Alan adı, sosyal hesap ve tescil uygunluğu ayrıca araştırılacak.

| Marka öğesi | Kullanılacak metin |
|---|---|
| Logotip | **RISKIN** |
| Ana slogan | **Autonomous Trading. Shared Responsibility.** |
| Motto | **Create. Trade. Share.** |
| Türkçe anlatım | Otonom işlemler. Paylaşılan sorumluluk. |
| Ürün satırı | Build your own trading agent, let it trade within your rules, and back your strategy with locked test collateral. |
| Ağ imzası | Built on Monad. |
| Sahne açılışı | Most trading agents risk your money. What if their creators risked theirs too? Meet RISKIN. |
| İkincil kampanya cümlesi | Build your agent. Back your strategy. |
| Demo etiketi | Monad Testnet · Test assets only · No monetary value |

İngilizce marka satırı uzun vadeli ürünü ifade eder. Prototipte “real collateral” ifadesini tek başına kullanma. Yakınında açık testnet etiketi göster veya demo metninde “lock test collateral on-chain” yaz. İkincil cümleyi ana sloganın yerine geçirme.

### Hangi ihtiyacı karşılıyor?

- Stratejisini kodlayamayan kişi, gündelik dille hedefini yazar. Sistem eksik kararları sorar. Kullanıcı imzalamadan önce izinleri okur.
- Agent sahibi, kendi sermayesiyle ürettiği sonuçları gösterebilir. Topluluğa açtığında ayrı bir teminat yatırır. Daha fazla sermayeye erişmek ve güven kazanmak lider açısından bir motivasyon hipotezidir.
- Katılımcı, sosyal medyada gördüğü seçilmiş ekran görüntülerine ek olarak aynı oluşturucunun kapanmış dönemlerini, ücretleri ve gerçek teminatını inceleyebilir.
- Aynı havuzdaki katılımcılar tek portföyün sonucunu sermayeleri oranında paylaşır. Sırayla kopyalanan emirlerin farklı fiyatlardan gerçekleşmesi bu havuz içinde ortadan kalkar. Dış cüzdanlardan önden işlem yapılması hâlâ mümkündür.

**Ürünün hatırlanacak anı.** Katılımcı 100 yatırır. Havuz %20 kaybeder. Sözleşme teminattan 4 ekler. Katılımcının hakkı 84 olur. Liderin ayrıca onay vermesi gerekmez. Yatırımcı yine 16 kaybetmiştir.

### Kararlar ile mühendislik varsayımları

**Sabit kararlar** marka, kişisel agenttan topluluk havuzuna geçiş, Monad, spot işlem, değiştirilemeyen dönem koşulları, Model B, biletli dönemlerde Model 2 ve ortak kapanıştır. **Önerilen uygulama varsayımları** test tokenlarının adı, demo süreleri, ekran dili, teknoloji yığını, örnek oranlar ve fiyat senaryosudur. Repoda uygun bir altyapı varsa onu koru. Varsayımları değiştirirken ücret veya yetki anlamını sessizce değiştirme.

<a id="kapsam"></a>
## 02 · Tek bakışta geliştirme kapsamı

| Alan | P0 · İlk çekirdek | P1 · Çekirdek geçince | P2 · Roadmap |
|---|---|---|---|
| Kimlik | Monad cüzdanı, adres, ağ kontrolü | Basit profil ve görünen ad | X, Telegram, GitHub, Farcaster bağlantıları ve itibar |
| Studio | Doğal dil, eksik sorular, sınır onayı | Hazır şablon, temel indikatör editörü | Çoklu zaman dilimi, strateji lisansları, gelişmiş test |
| Agent | Gerçek model kararı, zaman çizelgesi, gerekçe, sınırlı imzacı, durdurma | Gelişmiş akış ve sürüm karşılaştırma | Kendi modelin, harici agent, SDK ve MCP |
| Kişisel kullanım | Yatır, çalıştır, durdur, yetkiyi kaldır, çek | Gelişmiş yönetim ve performans grafiği | Çoklu piyasa ve portföy |
| Topluluk | Açık, teminatlı, süreli havuz, farklı cüzdanlardan katılım | Davet, kontenjan, paylaşım, insan lider, aynı teminat kuralı | Yenilenen katılım ve erken çıkış talebi |
| Piyasa | Tek izinli test çifti, gerçek test tokenı takası, açık senaryo etiketi | Doğrulanabilirse harici testnet DEX ve canlı veri | Gerçek likidite, bağımsız fiyat kontrolü ve çoklu DEX |
| Ekonomi | Kapasite teminatlı Model B, zarar payıyla sınırlı lider ücreti, kişisel sonuç önizlemesi, hak ediş | Model 2 bilet, protokol payı | Abonelik, maliyet bütçesi, devamlı dönemlerde ücret düzeltmesi |
| Keşif | Açık havuzlar, işlem bağlantıları, katılım öncesinde cüzdanın tüm dönemleri ve lider neti | Gelişmiş filtreler, sürüm karşılaştırma ve grafikler | Gelişmiş karşılaştırma, değerlendirmeler |
| Teslim | Web yayını, testnet dağıtımı, olumlu ve olumsuz senaryo | Eş zamanlı kasa ölçümü, görsel iyileştirme | Denetim, hukuki değerlendirme, mainnet kararı |

**Kapsam kuralı.** Bir özellik aşağıda ayrıntılı anlatılmış olsa bile uygulama önceliğini bu tablo belirler. P0'da bilet ve protokol payı sıfırdır. Liderin normal performans ücreti çalışır. Bitmemiş özellikleri çalışan ürün gibi sunma.

<a id="roller"></a>
## 03 · Kullanıcılar, roller ve uçtan uca akış

| Rol | Yapabilir | Yetki sınırı |
|---|---|---|
| Ziyaretçi | Discover, açık profil, havuz ve hesaplayıcıyı inceler | İmza gerektiren eylemleri yapamaz |
| Kişisel kasa sahibi | Kendi agentını tanımlar, fonlar, durdurur, çekim yapar | Başka bir kasadan çekemez |
| Oluşturucu / lider | Sürüm seçer, dönem açar, teminatı kilitler, hak ettiği payı alır | Topluluk parasını çekemez, aktif dönemi yeniden fiyatlayamaz |
| Katılımcı | Katılım öncesi koşulları doğrular, fonlar, hakkını talep eder | Başkasının payını çekemez, dönem ortasında tek taraflı çıkamaz |
| Agent imzacısı | İzinli takas talebini gönderir | Kullanıcı anahtarına, serbest transfere ve teminata erişemez |
| Otomasyon servisi | Veriyi işler, geçerli çağrıları gönderir, süreleri izler | Sonucu veya hak sahibini kendisi belirleyemez |
| Güvenlik sorumlusu | Önerilen dar yetkiyle yeni riskli işlemleri durdurabilir | Kapanış, iade ve hak edişleri sansürleyemez. Fon aktaramaz. |

Aynı cüzdan farklı dönemlerde farklı roller alabilir. P0'da lider kendi topluluk dönemine katılımcı olarak ikinci defa yazılmaz. Kişisel sermayesi ve lider teminatı ayrı muhasebeleştirilir. Bir adres bir kişi anlamına gelmez.

```mermaid
flowchart TD
    A["Cüzdanını bağla"] --> B["Agent Studio"]
    A --> C["Discover"]
    B --> D["Yetkileri onayla"]
    D --> E["Kişisel kasada çalıştır"]
    E --> F["Sürüm ve kayıtları incele"]
    F --> G["Yeni dönem aç ve teminat kilitle"]
    G --> C
    C --> H["Kendi tutarınla sonucu gör"]
    H --> I["Katıl"]
    I --> J["Ortak işlemler"]
    J --> K["Dönem kapanışı"]
    K --> L["Payını çek"]
```

**Kritik ayrım.** “Publish Pool” kişisel kasanın sahipliğini değiştirmez. Seçilen agent sürümünü referans alan yeni bir dönem kasası oluşturur. Kişisel fonlar taşınmaz. Katılımcıların sermayesi liderin kişisel performansına geriye dönük eklenmez.

**Dört örnek yol.** Bireysel kullanıcı sadece kendi kasasıyla kalabilir. Strateji üreticisi kaydını yayınlayıp teminatlı dönem açabilir. Topluluk lideri P1'de davet bağlantısı ve manuel yönetim seçebilir. Pasif katılımcı hiçbir agent kurmadan Discover üzerinden katılıp hakkını çekebilir.

<a id="studio"></a>
## 04 · Agent Studio ve strateji sürümleri

### 04.1 · Doğal dilden onaylanmış kurala

1. Kullanıcı agent adı, hedef ve varsa işlem stilini yazar. Örnek talimat “MON geri çekildiğinde kademeli al. Hızlı yükselişi kovalama. Tek işlemde en çok 20 USDC kullan.”
2. Sistem metinden bilinen koşulları çıkarır. Eksik veya çelişkili alanları ayrı gösterir. Henüz kasa oluşturmaz.
3. Açık kalan soruları kısa seçeneklerle sorar. Aynı bilgiyi tekrar istemez. “Agent seçsin” yalnızca önceden sınırlandırılmış karar alanlarında görünür.
4. Kullanıcı kurallarını, agentın takdir alanını ve sözleşmenin gerçekten denetlediği koşulları üç ayrı grupta görür.
5. İmzadan önce ağ, parite, imzacı, işlem tavanı, toplam kullanım bütçesi, süre, harici transfer yasağı ve ücretler özetlenir. Onaylanan yapılandırma sürümlenir.
6. Kasa oluşturulur. Kullanıcı token harcama iznini ve yatırımı ayrı adımlar olarak görür. Yeterli bakiye ve yetki varsa agent çalıştırılabilir.

| Soru | Önerilen seçimler | Karar sahibi |
|---|---|---|
| Hangi piyasada? | P0'da test MON / test USDC, P1'de doğrulanmış listeden seçim | Kullanıcı |
| Ne kadar sermaye? | Cüzdan bakiyesiyle sınırlı kesin tutar | Kullanıcı |
| Tek işlem ve günlük üst sınır? | Tutar, işlem adedi, kümülatif günlük alım bütçesi | Kullanıcı onayı |
| Hangi zaman dilimi? | 15 dk, 1 sa, 4 sa veya izin verilenlerden agent seçsin | Kullanıcı / agent |
| Kademeler nasıl? | Sabit bölme, en fazla N parça, agent seçsin | Kullanıcı / agent |
| Hangi sinyalde beklenir? | Trend, volatilite, hacim, yetersiz veri | Strateji, veri güvenliği ayrıca zorunlu |
| Ne zaman sona erer? | Kişisel yetki bitişi veya ortak dönem bitişi | Kullanıcı / yayımlanmış dönem |

Geçersiz örnekler arasında negatif tutar, sıfır sermaye, izin verilmeyen varlık, günlük bütçeden büyük tek alım, kaldıraç ve “gerekirse limitleri kaldır” talebi bulunur. Sessizce daha geniş izin verme. Kullanıcıya hangi koşulu düzeltmesi gerektiğini göster.

Açıkça belirtilen işlem tutarı veya tavanı tanındığında daha yüksek yetkiye izin verme. Dil ayrıştırıcısı tüm talimatları tanıyamaz. İmza ekranındaki sayısal sınırlar ve süre sözleşmenin uyguladığı koşullardır. Strateji metninden tek başına bir işlem garantisi çıkarma. Kişisel işlem onayı topluluk dönemine veya katılımcıya taşınmaz.

### 04.2 · Görsel oluşturucu ve şablonlar

**P1.** RSI(14), EMA(20/50), MACD(12,26,9) ve hacim ortalaması için aç/kapat, dönem, eşik, karşılaştırma ve AND/OR grubu ekle. Her göstergenin yanında ne ölçtüğünü, genel kullanımını ve sınırlamasını açıklayan bilgi kutusu olsun. Görsel kuralla doğal dil çelişirse önizlemeyi durdur ve kullanıcıya seçim yaptır.

**P2.** Bollinger(20,2), ATR(14), likidite ve zincir verisi, farklı gösterge ailelerine ağırlık verme. 5 dk, 15 dk, 1 sa, 4 sa, 1 gün sütunları olan tek bir sinyal tablosu. Yetersiz mum sayısında “veri yetersiz” göster. Birbirine çok benzeyen hareketli ortalamaların bağımsız oylarmış gibi değerlendirilmesi konusunda uyar. Göstergelerin çoğunluk oyu başarı olasılığı olarak sunulamaz.

Örnek şablonlar trend takibi, kademeli alım, geri çekilme, momentum, düşük işlem sıklığı ve dengeli yönetimdir. Şablonlar düzenlenebilir ve risk sınırları yeniden onaylanır. En çok kazanan public agentın ayarlarını otomatik varsayılan yapma. Yalnızca paylaşılmasına izin verilen stratejileri kopyala.

### 04.3 · Sürüm ve gizlilik

- Her agentın kalıcı bir `agentId` değeri, her önemli değişikliğin yeni bir `versionId` değeri olur. Strateji mantığı, model, veri kaynakları ve risk kuralı değişikliklerini kayıt altına al. Kullanıcıya görünen isim tek başına kimlik sayılmaz.
- P0'da bile her dönem bir sürüme ve kesin koşul özetine bağlanır. P1'de sürümler arası karşılaştırma ekranı gelir. Aktif havuz eski sürümle devam eder. Kullanıcı yeni sürümü sonraki dönemde seçebilir.
- Gizli promptu ve özel anahtarı zincire veya public loga yazma. P0'da gelişmiş strateji gizliliği vaadi verme. Piyasalar, yetkiler, işlemler ve ekonomik sonuçlar gözlemlenebilir.
- Kod içinde sabit tipli, tekrarlanabilir bir serileştirme seç. Öneri, Solidity `abi.encode` ile üretilen kuralların `keccak256` özetini arayüzde aynı alan sırasıyla hesaplamaktır. Hassas strateji için ayrı, rastgele tuzlu bir özet kullan. Ham JSON metninin anahtar sırasına güvenme.
- Zincir kaydı, yayımlanan sürüm ve transferler için kanıttır. Her model çağrısının aynı gizli promptla çalıştığını tek başına kanıtlamaz.

<a id="yetki"></a>
## 05 · Agent karar döngüsü ve kişisel kasa

### 05.1 · Üç sorumluluk

| Katman | Girdi ve çıktı | Sınır |
|---|---|---|
| Veri ve hesaplama | Kontrollü takvimin üç kapanışı, zaman, bakiye, pozisyon, bütçe ve işlem sınırları. Hacim, trend ve volatilite ancak doğrulanmış kaynak varsa | Göstergeleri ve limit aritmetiğini deterministik kod hesaplar |
| Gerçek AI kararı | Geçerli gözlemlerden yön, tutar, bekleme veya vazgeçme kararı ve kısa gerekçe | Agent yetkiyi genişletemez. Model cüzdan anahtarını görmez. |
| Sözleşme | Yetkili imzacıdan sabit tipli çağrı alır, kontrolleri yapar, takası gerçekleştirir | Zincirde doğrulanamayan yorumları doğru kabul ederek fon serbest bırakmaz |

Kullanıcının talimatını JSON'a çeviren bir sohbet kutusu, tek başına ürünün otonom alım satım kısmını karşılamaz. P0'da model piyasa anlık görüntüsüne bakarak gerçekten eylem veya bekleme kararı vermeli. Sadece sabit indikatör kuralıyla çalışan sürüm “otomasyon”, insan tarafından gönderilen emir “manuel” olarak etiketlenir.

### 05.2 · Örnek model çıktısı

```json
{
  "schemaVersion": 1,
  "snapshotId": "demo-a-0007",
  "action": "BUY",
  "marketId": "tMON-tUSDC",
  "amountInAtomic": "12000000",
  "reason": "Geri çekilme koşulu sağlandı. İkinci kademe için bütçe kalıyor.",
  "riskLevel": "MEDIUM"
}
```

`BUY` giriş tutarı tUSDC, `SELL` ve `REDUCE` giriş tutarı tMON en küçük birimidir. `REDUCE` kısmi satışa çevrilir. `HOLD` mevcut pozisyonu korur, `WAIT` yeni veri bekler, `SKIP` bu fırsatı atlar. Son üçünde tutar sıfırdır ve işlem gönderilmez. `reason` kullanıcıya anlaşılır kısa karar özetidir. `riskLevel` bilgilendiricidir. Örnekteki 12.000.000 birim, altı ondalıklı test USDC'de 12 token eder.

**Sunucu bağlamı.** Zincir, kasa, sürüm, imzacı, nonce, izinli adaptör, alıcı, zaman aşımı ve minimum çıktı güvenilen uygulama kodunca belirlenir. Modelden ham işlem verisi, keyfî çağrı adresi, transfer hedefi veya sınırsız token izni alma.

P0 karar kaydı gözlem zamanı, agent kimliği ve sürümü, kontrollü fiyat, pozisyon, kalan bütçe, model eylemi ve tutarı, kısa gerekçe, kural denetimi, ret nedeni, gönderim durumu ve varsa makbuz bağlantısını içerir. Zincir olayını doğru karar kimliği ve işlem özetiyle eşleştir. WAIT, HOLD ve SKIP sıfır miktarlı kararlardır. Geçersiz veya erişilemeyen model ayrı bir servis olayıdır. Kontrollü ret provası ve otomatik kapanış model kararı sayılmaz. Gizli düşünce zinciri veya sistem talimatları kayda girmez.

### 05.3 · Çalışma ve hata politikası

1. Worker tarayıcı kapalıyken de zamanlayıcı veya piyasa olayıyla uyanır. Her blokta modele gitmez. Önce kasa aktif mi, bütçe ve veri uygun mu kontrol eder.
2. Aynı kasa için tek çalışan iş ve `chainId + vault + versionId + snapshotId` benzersizlik anahtarı kullanılır. Durum, süre, nonce ve son işlem zincirden okunur.
3. Fiyat kaynağı, piyasa kimliği, zaman damgası, kapanmış mum sayısı, fiyat aralığı ve verinin güncelliği kontrol edilir. Test senaryosu ile canlı verinin kimlikleri ayrıdır.
4. Sağlayıcıya yalnız gerekli veriler gider. Yapılandırılmış yanıt şema kontrolünden geçer. Hatalı çıktı, zaman aşımı, kota veya eskimiş veri halinde güvenli varsayılan beklemektir. Model arızasında rastgele alım yapılmaz.
5. Karar geçerliyse teklif al, sınırları tekrar oku, işlemi önce simüle et. İmzala, gönder, alındıyı ve çıkan token miktarını kontrol et. Yanıt kaybında yeniden emir göndermeden zinciri ve nonce'u uzlaştır.
6. Panoya zaman, veri kaynağı, eylem, tutar, gerekçe, kontrol sonucu, varsa işlem hash'i ve alındı durumu yaz. Simülasyon reddiyle zincirde başarısız olan işlemi ayrı etiketle.

### 05.4 · Kişisel sermaye

Kullanıcı kasasını fonlar, çalıştırır, durdurur, yeniden yetkilendirir ve kendi varlığını çeker. Durdurma yeni emirleri keser. Zincir üzerindeki `revoke` eski agent yetkisini ve bekleyen imzaların geçerliliğini kaldırır. Sadece web oturumundan çıkmak yetkiyi kaldırmaz. Açık emir bırakmayan spot takas P0'ın kapsamıdır.

Kişisel çekim sırasında önce agentı durdur ve yetkiyi iptal et. Kullanıcı varlığını mevcut token cinsinden alabilir veya geçerli takas koşullarında tUSDC'ye çevirebilir. Kullanıcının kişisel parası topluluk zararını karşılamak için otomatik kullanılamaz. Kişisel kullanım için lider komisyonu ve bilet yoktur.

<a id="havuz"></a>
## 06 · Topluluk havuzu ve dönem kuralları

### 06.1 · Örnek dönem kartı

| Alan | Örnek normal dönem | P0 kararı |
|---|---|---|
| İsim ve yönetim | Eren Momentum · Round 1 · AI v2.0 | Otomatik agent, sabit sürüm |
| Katılım | Public, 20 kişilik | Public. Kişi kontenjanı P1, sermaye tavanı P0 |
| Katılımcı başına | 25–100 USDC | Sözleşmede adres başına toplam kontrol |
| Minimum / maksimum | 300 / 1.000 USDC | Asgari katılım sağlanmazsa tam iade |
| Katılım / işlem süresi | 24 saat / 7 gün | Sunumda ayrı, kısa test saatleri |
| Pariteler | MON/USDC | `tMON/tUSDC`. İki yönlü spot takas |
| Performans payı | %20 | Kazanç varsa etkin |
| Zarar paylaşımı / teminat | %20 / 200 USDC | Model B. Demo kapasitesi 1.000 tUSDC, teminat 200 tUSDC |
| Bilet / toplam ücret tavanı | 5 USDC / %30 | P0 bileti 0, P1'de isteğe bağlı |
| Yönetim sınırları | Emir büyüklüğü, alım bütçesi, günlük adet, fiyat toleransı | Aktivasyonda kontrol edilir ve dönem içinde genişletilemez |

Kullanıcı önce platformun doğruladığı token, piyasa ve adaptör listesinden seçim yapar. Adların yanında zincir ve doğrulanabilir sözleşme adresleri görünür. Aynı sembollü sahte bir tokena izin verilmez. Lider yayınladıktan sonra parite, havuz, rota, sürüm, alıcı, vade, sermaye sınırları, ücretler ve teminat değişmez. Bir sonraki dönem ayrı kimlik ve ayrı onay gerektirir.

Yayın işleminde fabrika `0 < r ≤ 10.000` ve `0 ≤ f ≤ min(r, h)` koşullarını doğrular. `h` dönemin ücret tavanıdır. Kapasiteye göre asgari teminatı tek atom eksik yatırmak bile reddedilir. İzin vermek tek başına kilitleme sayılmaz. Tüm teminat aynı işlem içinde ayrı kasaya aktarılmalıdır. Aktarım başarısızsa dönem de oluşmaz. Agent, yönetici ve worker bu tutarı taşıyamaz veya işlem bütçesine ekleyemez. Kısmi dolulukta da dönem kapanana kadar tamamı kilitlidir. Asgari fonlama sağlanamazsa katılımcılara anapara ve lidere tüm teminat için iade hakkı doğar.

### 06.2 · Durum makinesi

| Durum | İzin verilen eylem | Sonraki durum |
|---|---|---|
| `DRAFT` | Zincir dışı düzenleme ve önizleme | Teminat ve koşullar tek işlemle doğrulanınca `FUNDING` |
| `FUNDING` | Katıl, başlangıç öncesi katılımı tamamen geri al | Kesim anında koşullar sağlanırsa `ACTIVE`, aksi halde `CANCELLED` |
| `CANCELLED` | Katılımcıya tam ana para ve varsa bilet iadesi, lidere teminat dönüşü | Her adres kendi hakkını çeker, işlem ücreti yok |
| `ACTIVE` | Yalnız kayıtlı yetkiyle spot takas | Bitişte `CLOSING`. Güvenlik duraklatması yeni riski keser. |
| `CLOSING` | Varlıkları önceden kayıtlı rotayla yalnızca hesap birimine dönüştür, bakiyeyi sabitle | Tüm sonuçlar belirlendiğinde `SETTLED`. Sorun varsa `SETTLEMENT_PENDING` |
| `SETTLEMENT_PENDING` | Yeni alım kapalı, yalnız sınırlı ve tekrar denenebilir kapatma | Başarılı kapanışta `SETTLED` |
| `SETTLED` | Kullanıcı, lider ve varsa protokol kendi haklarını bir defa alır | Dönem sonuçları kalıcı. Yeni dönem ayrı açılır. |

- Sözleşme zamanı esas alınır. `join` ve `cancelJoin` yalnız `now < startsAt` iken çalışır. `startsAt <= now < endsAt` işlem aralığıdır. `now >= endsAt` olduğunda `close` çağrılmamış olsa bile normal işlem yapılamaz.
- `activate` ve `beginClose` gerekli koşullarda herkese açıktır. Worker gecikse bile katılım son tarihi kaymaz. Hiç etkinleştirilmeden biten dönem bütün katılımcılara iade edilir. Etkinleşip hiç işlem yapmayan dönem sıfır performansla kapanır.
- Adres başına bir aktif katılım kaydı tut. İptal sonrası kesimden önce yeniden giriş mümkündür. Kapasite dolduğunda son işlem sınırı aşarsa bütünüyle reddedilir. Sessiz kısmi tahsilat yapma.
- Başlangıçtan sonra bireysel erken çıkış, yerine yeni üye alma, ek para, pay devri ve liderin tek taraflı feshi kapalıdır. Aktifken varlıkları kilitli tutma süresini katılımcı önceden görür.
- Kapanışta bütün kullanıcıların onayı aranmaz. %51 oyu veya zamanla azalan katılım eşiği yoktur. Sessizlik ve platformu terk etmek bakiye hakkını düşürmez.
- Parayı tek işlemde bütün adreslere göndermek yerine toplam sonuçları sabitle ve herkesin kendi hakkını çekmesine izin ver. Bir kullanıcının çekim hatası diğerlerini bloke etmemeli.
- Normal kapatma fiyatı elde edilemiyorsa son görülen fiyatla sahte nakit sonuç üretme. P0 kontrollü piyasasında kapanış karşılığı önceden fonlanır. Gerçek piyasa sürümünde azami bekleme, ayni iade ve teminat değerleme prosedürü denetlenmeden gerçek sermaye açılmaz.

### 06.3 · Birbirini etkileyen havuzlar

P0 önerisi aynı `agentId` için aynı anda bir açık veya aktif topluluk dönemi. Bu sınır kişisel kasayı kapatmaz. P1'de aynı strateji için VIP ve genel üyelik birlikte sunulursa tek dönem ve ortak emir sonucu kullan. Erişim koşulları farklı olabilir. Ücretler kullanıcılara göre ayrıca açıklanır. Bu yapı farklı adreslerde veya başka borsalarda yapılan işlemleri engellemez.

P1'de özel davet için zincir üstü izin listesi veya süreli, alan adı olarak zincir ve sözleşmeye bağlı, tek kullanımlık imzalı izin gerekir. Bağlantıyı bilmek tek başına erişim yetkisi vermez. “Private” katılımı sınırlar, zincirdeki işlemleri gizlemez.

<a id="ekonomi"></a>
## 07 · Ekonomik sözleşme ve hesap örnekleri

### 07.1 · Para birimleri ve temel kurallar

**Model B.** Lider dönem zararının belirlenmiş yüzdesini karşılar. İlan edilen kapasitenin tamamı kaybedilse bile teminat bu oranı karşılamalıdır. İlk zararın tamamını liderin ödediği Model A seçilmedi. Anapara koruması yoktur.

**Model 2.** Biletli katılımda gerçekleşmiş pozitif kârın belirli bir yüzdesinden fazlası toplam ücret olamaz. Performans ücreti önce hesaplanır. Biletin yalnız kalan ücret sınırına sığan bölümü tahsil edilir. Biletin kullanılmayan kısmı katılımcıya döner.

| Simge | Anlamı |
|---|---|
| `Pmax` | İlan edilen maksimum katılımcı anaparası. `P ≤ Pmax` |
| `P` | Aktivasyon anında kesinleşen katılımcı ana parası. Bilet ve teminat hariç |
| `qᵢ` | Katılımcının yatırdığı ana para |
| `V` | Tüm işlemler kapandıktan sonra gerçekleşmiş, takas maliyetleri düşülmüş işlem bakiyesi. Performans ücretinden önce |
| `C` | Liderin işlem için kullanılamayan, o döneme özel teminatı |
| `Tᵢ` | Ayrı tutulan, adres başına ön ödemeli bilet. P0'da sıfır |
| `r, f, h, s` | Sırasıyla zarar oranı, performans oranı, toplam ücret üst sınırı ve protokolün kazanılmış ücretlerden payı |
| `B` | 10.000 baz puan. %20 = 2.000 bps. Her oran 0–10.000 arası, `r > 0`, `f <= r` ve `f <= h` |

Bütün tutarlar en küçük token birimiyle tamsayıdır. Arayüzde yalnız görüntüleme için ondalık dönüştür. Solidity'de tam hassasiyetli `mulDiv`, istemci ve sunucuda `bigint` kullan. API'de atomik tutarlar onluk metindir. Parasal hesaplarda kayan nokta kullanma. tUSDC 6, tMON 18 ondalık önerilir. Gas ödemeleri ayrı MON bakiyesinden karşılanır. Ekranda bunların net portföy sonucuna dahil olup olmadığı yazılır.

### 07.2 · Uygulanacak sıra

```text
share(x, q, P) = floor(x * q / P)
rate(x, bps)   = floor(x * bps / 10000)

minimumCollateral = ceil(Pmax * r / 10000)
require(C >= minimumCollateral)
loss           = max(P - V, 0)
lossPaid       = min(C, rate(loss, r))
bondReturn     = C - lossPaid

value_i        = share(V, q_i, P)
profit_i       = max(value_i - q_i, 0)
cover_i        = share(lossPaid, q_i, P)
perf_i         = rate(profit_i, f)
feeCap_i       = rate(profit_i, h)
ticketPaid_i   = min(T_i, feeCap_i - perf_i)
ticketRefund_i = T_i - ticketPaid_i
fees_i         = perf_i + ticketPaid_i
protocol_i     = rate(fees_i, s)
leaderFee_i    = fees_i - protocol_i
claim_i        = value_i + cover_i - perf_i + ticketRefund_i
net_i          = claim_i - q_i - T_i
```

- `P = 0` veya minimum altı doğrudan iptaldir. Bölme yapma. Solidity'de negatif çıkarma yerine koşullu fark kullan. `net_i` işaretli bir gösterimdir.
- Bilet başta ayrı tahsil edilir. `claim_i` hesabında tekrar `ticketPaid_i` düşme. Protokol payı lider ücretinden ayrılır. Kullanıcıya ek maliyet değildir. Teminat telafisinden ve iade edilen biletten performans ücreti alınmaz.
- Bütün katılımcılar aynı anda başlayıp aynı işlem portföyüne ortaktır. Bu yüzden zarar payı ana para oranıyla aynıdır. Dönem ortası giriş veya çıkış eklenirse bu formüller yeniden tasarlanır.
- Doğrudan kasaya gönderilen tokenlar hak, getiri veya komisyon yaratmamalı. Muhasebe doğrulanmış girişler ve takas öncesi/sonrası gerçek bakiye farklarıyla tutulur. Teminat ve bilet bakiyeleri takasa açılamaz.
- `sum(claim_i) + sum(leaderFee_i) + sum(protocol_i) + bondReturn + dust = V + C + sum(T_i)`. Yuvarlama kalıntısı `dust` negatif olamaz. İki oransal dağıtım için `0 <= dust < 2 × katılımcı sayısı` atomik birim. P0'da bunu ayrı dönem kalıntısı olarak kilitli tut ve göster. Son çekene veya platforma aktarma.
- Ölçek için `settle` ortak değerleri bir defa sabitler. `claimFor(address)` kişi bazında hak hesaplar, yalnız kayıtlı alıcıya gönderir, lider ve protokol ücretlerini o anda alacak kaydına ekler. Herkes çağırabilir. Aynı hak ikinci kez çalışmaz. Liderin teminat artığı ayrı çekilebilir. Kazanılmış ancak henüz kayda geçmemiş ücretlerin işlenmesi için kullanıcı imzası gerekmez.

### 07.3 · Teminatın kapasiteyle ilişkisi

Asgari teminat yukarı, kapanıştaki ödemeler aşağı yuvarlanır. `loss ≤ P ≤ Pmax` olduğundan `floor(loss × r / B) ≤ C` daima geçerlidir. `min` savunma sınırıdır. Kısmi doluluk veya fazladan teminat zarar payını yükseltmez. 100 tUSDC yatıran kişinin tam kayıptaki telafisi %20 payla hem 500 hem 1.000 toplamda 20 tUSDC olur. Bölünemeyen tutarlarda atomik yuvarlama geçerlidir.

| Kapasite | Ücret | Zarar payı | Asgari teminat |
|---:|---:|---:|---:|
| 1.000 | %5 | %5 | 50 |
| 1.000 | %10 | %10 | 100 |
| 1.000 | %15 | %15 | 150 |
| 1.000 | %20 | %20 | 200 |
| 1.000 | %20 | %30 | 300 |
| 5.000 | %20 | %20 | 1.000 |

Katılımcının planladığı ek tutarı havuza bir kez ekle. Cüzdanın önceki yatırımı varsa kişisel sonucu toplam pozisyonuna göre göster. Geçmişe göre kapasite belirleme roadmap kapsamındadır.

### 07.4 · P0 kabul örneği

`Pmax = P = 1.000`, `C = 200`, `f = r = %20`, `h = %30`, `s = 0`. Bilet yoktur. A, B ve C sırasıyla 100, 400 ve 500 tUSDC yatırır. Bu gösterimde cüzdan tavanı 500 seçilir. [Ortak test vektörleri](packages/shared/vectors.json) aynı sırayı izler.

| V | A | B | C kişisi | Katılımcı toplamı | Ücret | Kullanılan teminat | İade |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 2.000 | 180 | 720 | 900 | 1.800 | 200 | 0 | 200 |
| 1.800 | 164 | 656 | 820 | 1.640 | 160 | 0 | 200 |
| 1.200 | 116 | 464 | 580 | 1.160 | 40 | 0 | 200 |
| 1.000 | 100 | 400 | 500 | 1.000 | 0 | 0 | 200 |
| 800 | 84 | 336 | 420 | 840 | 0 | 40 | 160 |
| 500 | 60 | 240 | 300 | 600 | 0 | 100 | 100 |
| 200 | 36 | 144 | 180 | 360 | 0 | 160 | 40 |
| 0 | 20 | 80 | 100 | 200 | 0 | 200 | 0 |

`V = 800` için 840 + 160 = 800 + 200. Lider neti −40. `V = 1.200` için lider neti +40. İade edilen teminat kazanç sayılmaz. P1’de `s = %10` olursa 40 ücretin 36’sı lidere, 4’ü platforma yazılır.

### 07.5 · P1 bilet örneği

Kişi 100 ana para ve 10 bilet öder. Başlangıç çıkışı 110. Havuz 1.000 ile başlamış, teminat 200, kapasite 1.000, zarar paylaşımı %20, normal ücret %20, toplam ücret sınırı %30. Bilet ödemesi önceden ayrılmıştır.

| Havuz getirisi | Performans ücreti | Tahsil edilen bilet | Bilet iadesi | Telafi | Cüzdana dönen | Net sonuç |
|---:|---:|---:|---:|---:|---:|---:|
| +%100 | 20 | 10 | 0 | 0 | 180 | +70 |
| +%50 | 10 | 5 | 5 | 0 | 145 | +35 |
| +%20 | 4 | 2 | 8 | 0 | 124 | +14 |
| +%5 | 1 | 0,50 | 9,50 | 0 | 113,50 | +3,50 |
| %0 | 0 | 0 | 10 | 0 | 110 | 0 |
| −%20 | 0 | 0 | 10 | 4 | 94 | −16 |
| −%80 | 0 | 0 | 10 | 16 | 46 | −64 |
| −%100 | 0 | 0 | 10 | 20 | 30 | −80 |

**Dönemler arası sınır.** P0 ve P1 bağımsız katılım sözleşmeleridir. Yeni dönem otomatik ücret telafisi yapmaz. Bir gün kesintisiz yenileme sunulursa yatırımcı bazlı high-water mark ekle. Örneğin 1.000 → 800 → 1.000 toparlanmasında önceki zirve aşılmadan ikinci kez ücret alınmasın. Para girişleri, çıkışlar ve yeni katılımcıların maliyetleri ayrı izlenmeli.

<a id="ekran"></a>
## 08 · Web uygulaması ve ekran sözleşmesi

**Ana gezinme** beş girişten oluşur. `Discover · Create · My Agents · Portfolio · Profile`. Create, Agent Studio'yu açar. Ana sayfaya marka üzerinden dönülür. P0'da henüz bitmemiş menüler gizlenir. On iki ekranın her biri ayrı sayfa olmak zorunda değildir. Sekme, çekmece ve modal kullanılabilir.

| Ekran / önerilen rota | Görünmesi ve yapılması gerekenler |
|---|---|
| Home · `/` | Ana slogan, motto, test ağı etiketi, “Create an agent” ve “Explore pools”. Somut 100→84 örneği, kısa çalışma adımları |
| Discover · `/discover` | İmzasız gezinti. Agent, sürüm, mod, parite, süre, net sonuç, teminat oranı ve tutarı, doluluk, kapanan katılım saati. Yeni lider ve kapanış sayısı etiketleri |
| Agent Studio · `/create` | Metin, takip soruları, izin özeti, çelişki uyarısı, önizleme, imzala ve oluştur |
| My Agents · `/agents` | Durum, bakiye, eldeki varlık, son karar, bekleme nedeni, durdurma, yetki iptali, çekim, “Publish Pool” |
| Agent Details · `/agents/[id]` | Oluşturucu, ilgili sürüm, kişisel ve topluluk performansı ayrı, karar ve işlem kayıtları, izinler, devam eden ve geçmiş dönemler |
| Create Pool · `/pools/new` | Sürüm seçimi, sermaye sınırları, tarihler, pariteler, ücretler, teminat ve örnek sonuç. Kapasite, ücret veya zarar oranı değiştiğinde asgari teminat, açık, bakiye, azami kayıp ve örnek ücret güncellenir. Koşullar onaysız değişmez |
| Pool Details · `/pools/[id]` | Tüm lider geçmişi, koşullar, doğrulanabilir teminat, doluluk, süre, kişisel hesaplayıcı, kullanıcı tutarı, izin ve katılım. Başladıysa katılım düğmesi kapalı |
| Live Trading · `/pools/[id]/live` | Kaynak ve veri yaşı, fiyat, hareketler, bekleyen kararlar, gerekçe, gerçekleşen çıktı, ret nedeni ve explorer |
| Portfolio · `/portfolio` | Kişisel ve topluluk varlıkları, kilitli ana para, ayrı bilet/teminat, gerçekleşmemiş değer, yaklaşan vade, çekilebilir net tutar |
| Settlement · `/pools/[id]/settlement` | Ayrı katılımcı ve lider dökümleri, ilk teminat, kullanılan ve iade edilen tutar, lider neti, başlangıç ve kapanış bakiyesi, brüt sonuç, performans ücreti, bilet iadesi, teminat telafisi, net değişim, “Claim”, işlem alındısı |
| Profile · `/profiles/[address]` | Adres, agentlar, kapanmış başarılı ve başarısız dönemler, ücret geliri ve ödenmiş teminat. P1'de görünen ad |
| Settings · `/settings` | Ağ, cüzdan bağlantısı ve yetki yönetimi, dil ve bildirim tercihleri. Model anahtarı yönetimi P2 |

### Kritik arayüz ayrıntıları

- Önerilen demo dili İngilizce, sunum anlatımı Türkçe. Metinleri merkezi tut. Parasal değerlerde yerel ondalık ayırıcıyla atomik birimi ayır. Tarihleri kullanıcı saatinde, işlem kayıtlarını UTC olarak sakla.
- Ana kartta tek bir net eylem göster. Teminat tutarı, zarar oranı ve tavanını aynı alanda tut. Kullanıcı “%20” ifadesini anaparanın %20'si kadar kesin ödeme sanmamalı.
- Hesaplayıcıda yatırılacak tutar ve −%100 ile +%100 arasında örnek getiri kaydırıcısı, sayısal giriş ve nötr durum olsun. Tahmin üretmediğini açıkça yaz. Kullanıcının toplam ödemesini ve geri alacağı tutarı ayrı göster.
- Yatırımdan önce “Erken çıkış yok”, “Teminat sınırlı”, “Bu çiftler değişmez”, “Bu tutar ve süreyi onaylıyorum” özeti görünür. Katılım öncesi zincir durumu yeniden okunur.
- Yanlış ağda bütün yazma işlemlerini kapat. Eksik gas, yetersiz token, reddedilen imza, yetersiz izin, dolu havuz ve geçmiş vade için ayrı mesajlar üret. İzin verilmesi yatırımı tamamlamaz.
- İşlem sırası kullanıcıya görünür olmalı. İmza bekleniyor → gönderildi → alındı doğrulandı → bakiye güncellendi. Bekleyen işlemde ikinci kez gönderme. Yenileme sonrası hash ile devam et.
- Veri yok, yükleniyor, eski veri, bağlantı kesildi ve işlem reddedildi durumları ayrı olsun. Boş geçmişi %0 kazanç gibi gösterme. Fiyatın kaynağını, son güncellemeyi ve kullanılan test modunu sayfa boyunca görünür tut.
- Masaüstünde yan yana karşılaştırma, mobilde tek sütun ve okunabilir yatay tablo. Kâr ve zarar için renk dışında işaret ve etiket kullan. Klavyeyle erişim, odak durumu, form açıklaması, adres kopyalama ve tam adres incelemesi sağla.

<a id="itibar"></a>
## 09 · Performans, sıralama ve güven

**Zorunlu lider geçmişi.** Her havuzda ve katılım onayından önce, ayrıca profilde göster. Aynı ağ, doğrulanmış fabrika ve tUSDC varlığı içinde lider adresiyle grupla. Agent adını, profil adını, sürümü veya agentı değiştirmek eski zararları silmez. İlk kayıt zamanı, açılan, fonlanan, aktif, kapanan ve iptal edilen dönem adetleri ile kâr, başa baş ve zarar sayılarını göster. Kişisel kasalar topluluk sonucuna girmez. Veriler eksikse “Geçmiş alınamadı”, doğrulanmış ilk dönem henüz kapanmadıysa “Yeni lider” göster.

Her kesinleşmiş dönemde katılımcı neti `Σ claim − P`, lider neti `Σ perf − lossPaid` olur. Çekilmeyen hakları dahil et. Gas hariçtir. Tamamlanan toplam anaparayı, katılımcı netini, kazanılan ücretleri ve kullanılan teminatı tutar bazında topla. En iyi ve en kötü dönemi katılımcı neti / anapara oranıyla, yuvarlamadan önce belirle. Eşitlikte ilk yayınlanan dönemi kullan. İptaller ve açık dönemler performansa katılmaz. Basit yüzde ortalaması kullanma.

**P0 verisi.** Sözleşmeden gelen gerçek test işlemleriyle örnek senaryoları, geriye dönük testleri ve ileride ana ağ kayıtlarını farklı seriler olarak sakla. Farklı kaynakları tek başarı grafiğine ekleme. Aktif dönem değeri tahmindir. Net dönem getirisi için kapanmış sonuç kullanılır.

| Gösterge | Tanım |
|---|---|
| Brüt dönem getirisi | `(V - P) / P`. Piyasa ve takas maliyetlerinden sonra, lider ücretinden önce |
| Katılımcı net sonucu | Çekim hakkı eksi ana para ve ödenen bilet. Oran gösterilecekse toplam ödenene böl |
| Topluluk net getirisi | `sum(net_i) / sum(q_i + T_i)`. Dönem bazında göster. Farklı süreleri gelecek getirisi gibi yıllıklandırma |
| Maksimum düşüş | Dönem içinde örneklenen değerin önceki zirvesine göre en büyük oransal kaybı. Örnekleme aralığını yaz. Veri yoksa gösterme |
| Liderin gerçek katkısı | Kilitli teminat, kullanılan teminat ve ücret geliri ayrı. İade edilen teminat kazanç sayılmaz |
| Geçmişin derinliği | İlk kayıt tarihi, sürüm, kapanmış dönem sayısı, aktif gün, işlem sayısı, en kötü dönem, yönetilen sermaye |
| Adres sayısı | Katılan benzersiz adres. Tekil insan sayısı diye pazarlanmaz |

P0'da açık havuzları katılım bitişine, eşitlikte kimliğe göre sırala. Yeni agentları açıkça etiketle. P1'de risk, net performans, dönem sayısı, teminat, doluluk, süre, minimum tutar, parite, bilet, erişim ve AI/manuel filtreleri ekle. En yüksek getiriyi otomatik olarak “en iyi” ilan etme.

Profil değişikliği geçmişi sıfırlamaz. Kullanıcı yeni cüzdanla yeni profil açabilir. Sosyal bağlantılar bir hesaba erişimi gösterebilir, tekil insan veya dürüstlük kanıtı sağlamaz. İleride yorum hakkını katılıma bağla ve sahte etkileşim ihtimalini belirt. Doğrulanabilen olguları etiketle. “Verified” ibaresi yalnızca hangi kaydın doğrulandığını açıklarsa kullanılabilir.

<a id="mimari"></a>
## 10 · Teknik mimari ve güven sınırları

**Önerilen başlangıç.** Tek TypeScript monorepo, Next.js, Tailwind CSS, gerekirse shadcn/ui ve Lightweight Charts, wagmi + viem, Solidity + Foundry + OpenZeppelin, Node.js worker, PostgreSQL. Var olan repo Python ağırlıklıysa agent servisi için FastAPI kullanılabilir. Aynı işi iki dilde baştan yazma. UI ve API tek dağıtımda olabilir. Uzun süreli agent işi için yeniden başlayan kısa ömürlü web isteklerine güvenme.

```mermaid
flowchart TD
    U["Web ve kullanıcı cüzdanı"] -->|"İmza"| R["Registry ve kasa fabrikası"]
    U -->|"Katıl veya çek"| V["Kişisel veya dönem kasası"]
    R --> V
    D["Veri ve indikatörler"] --> A["Agent worker"]
    A --> M["Model sağlayıcısı"]
    M --> A
    A --> S["Doğrulayıcı ve kısıtlı imzacı"]
    S --> V
    V --> X["İzinli takas adaptörü"]
    X --> V
    V --> I["Event okuyucu"]
    R --> I
    I --> B["Veritabanı ve API"]
    B --> U
```

| Sistem | Asıl sorumluluk | Güven sınırı |
|---|---|---|
| Kullanıcı cüzdanı | Kasa kurma, onay, yatırma, iptal, yetki kaldırma, çekim | Özel anahtar hiçbir zaman uygulamaya verilmez |
| Sunucu / worker | Planlama, veri, model çağrısı, eylem doğrulama | Ele geçirilse bile sözleşme izinlerinin dışına çıkamamalı |
| Zincir | Sermaye, teminat, yetki, koşullar, işlem ve hak ediş | Para hesapları için birincil kayıt |
| Indexer / API | Hızlı sorgu, geçmiş, bildirim, karar özetleri | Önbellek gecikebilir. Yazma öncesi zincir yeniden okunur |
| Fiyat ve takas | Teklifin kaynağı, miktar ve geçerlilik süresi | Kontrollü demo fiyatı ile gerçek piyasa fiyatı birbirine karıştırılmaz |

### Önerilen repo yerleşimi

| Konum | İçerik |
|---|---|
| `apps/web` | Sayfalar, cüzdan, formlar, önizleme, veri okuma uçları |
| `apps/worker` | Zamanlama, sağlayıcı, piyasa gözlemi, doğrulama ve işlem takibi |
| `contracts/src` | Registry, fabrika, kasa, sınırlı takas ve yalnız test ağına ait piyasa |
| `contracts/test` ve `contracts/script` | Birim, fuzz, invariant, dağıtım, fonlama ve doğrulama |
| `packages/shared` | Tipler, karar şeması, para birimleri, hesaplayıcı, koşul özeti ve test vektörleri |
| `packages/chain` | Derlemeden üretilen ABI, ağ başına dağıtım adresleri, başlangıç bloğu |
| `tests/e2e` | Çoklu cüzdan akışı, tarayıcı ve demo kontrolleri |

Bunlar ilk geliştirme sırasında oluşturulacak konumlardır. Dosyanın teslimi sırasında bir uygulama veya hazır script bulunduğunu varsayma.

### 10.1 · Monad kararı

Ayrı kasalar kullanıcı yetkilerini ve muhasebeyi ayırır. Monad'ın iyimser paralel yürütmesi bağımsız işlemler açısından uygundur. Aynı DEX likiditesine veya küresel sayaca yazan işlemler bağımlılık oluşturabilir. Toplam performans sayacını her takasta güncellemek yerine eventlerden hesapla. Paralel yürütmenin ölçülmüş hız kazancı olduğu iddiasını test yapmadan kullanma.

**P1 ölçümü.** Aynı yükte bağımsız kasaları ve ortak bir piyasa kullanan kasaları ayrı koş. 10, sonra 25, kaynak varsa 50 agent ile gönderilen işlem, başarılı alındı, beklenen ret, beklenmeyen hata, medyan ve p95 onay süresi, gas ve RPC sınırlamalarını raporla. Model karar süresini zincir gecikmesine ekleme. Gönderici nonce sırasının sonucu nasıl etkilediğini belirt. Test ağı hız sınırlarına uy.

<a id="kontrat"></a>
## 11 · Akıllı sözleşme tasarımı

### 11.1 · Modüller ve arayüz niyeti

Aşağıdaki adlar öneridir. Davranışı koruyarak modülleri birleştirebilirsin. P0 için devredilebilir kasa pay tokenı veya yeni bir RISKIN tokenı gerekmiyor. Her prompt için yeni Solidity üretme. Aynı incelenebilir sözleşme şablonunu farklı değişmez kurallarla kullan.

| Modül | Önerilen çağrılar | Zorunlu davranış |
|---|---|---|
| `AgentRegistry` | `registerAgent`, `addVersion`, `getVersion` | Sahip, sürüm özeti ve önceki kayıtlar korunur |
| `VaultFactory` | `createPersonal`, `createRound`, `getVaults` | Fabrika v2, doğru ağ, `f ≤ r`, `f ≤ h` ve kapasite üzerinden yukarı yuvarlanan asgari teminat. Aynı teminat iki havuza sayılamaz |
| `PersonalVault` | `deposit`, `pause`, `revoke`, `withdraw`, `executeSwap` | Yalnız sahibi fon çeker. İmzacı sadece takas yapabilir |
| `CommunityVault` | `join`, `cancelJoin`, `activate`, `executeSwap`, `beginClose`, `settle` | Yetki, zaman, kapasite ve varlık kurallarını uygular |
| `Settlement` | `previewClaim`, `claimFor`, `claimLeader`, `claimProtocol` | Sabit kapanış değeri, çift ödeme koruması ve ayrı alacaklar. Kasanın içinde olabilir |
| `TradingAdapter` | `quote`, `swapExactIn` | Sabit token rotası, minimum çıkış, son geçerlilik zamanı, alıcı daima çağıran yetkili kasa |
| `ScenarioExchange` | `quote`, `swapExactIn` ve sabit fiyat takvimi | Yalnız yerel/test ağı. Gerçek piyasa sürümünde dağıtılmaz |

**Koşul kayıtları.** En az `chainId, vault, owner, agentId, versionId, policyHash, mode, executor, adapter, baseToken, quoteToken, marketIds, startsAt, endsAt, minTotal, maxTotal, minPerWallet, maxPerWallet, maxBuyQuote, maxSellBase, dailyBuyBudget, dailyTradeCount, maxSlippageBps, performanceBps, lossBps, collateral, ticket, feeCapBps, protocolShareBps, treasury` sakla veya açıkça türet. P0 adresleri, tokenlar ve ücret alıcısı dönem başladıktan sonra değişemez. Sözleşmede kullanılmayan bir ayarı “zincirde zorunlu” diye gösterme.

**Değişen durum.** Kişi bazında yatırılan tutar, bilet, iptal ve talep durumu. Kasa bazında toplamlar, teminat, hesaplanan işlem bakiyeleri, state, risk duraklatması, signer nonce, günlük UTC sayaçları, kapanış V, lossPaid, lider ve protokol alacakları. Günlük bütçe satış yapılarak geri kazanılamaz. `block.timestamp / 86400` sınırında yeni gün başlar. Kapanış satışı normal risk açan emirlerle aynı bütçeyi tüketip kilitlenmemeli.

### 11.2 · Her emir için değişmez kontroller

1. Ağ, kasa, kayıtlı imzacı, yetki dönemi, duraklatma ve emir son kullanma tarihi doğru olmalı. Kullanıcı veya lider hesabının imzasını taklit eden bir sunucu rolü yoktur.
2. P0 için en basit yol dar yetkili imzacıdan doğrudan `executeSwap` ve sıradaki `orderNonce` kontrolüdür. Aracı bir işlem gönderici (relayer) eklenirse EIP-712 alanına zincir ve doğrulayan sözleşme, mesaja kasa, sürüm, yön, tutar, minOut, nonce, son tarih ve yetki sürümünü bağla. Tekrar kullanım koruması ayrıca uygulanır.
3. Yalnız izinli çift, sabit adaptör ve izinli yön. Sıfır tutar, yetersiz bakiye, süresi geçmiş veri, geçersiz teklif, limit aşımı ve keyfî hedef reddedilir.
4. `BUY` sınırı quote, `SELL` sınırı base birimindedir. İzinli işlem bakiyesinden fazlasına, teminata, bilete veya talep edilebilir fona erişilemez. Ödünç, kaldıraç, köprü, serbest transfer ve rastgele calldata yoktur.
5. Güvenilir fiyat üzerinden alt sınırı sözleşme hesaplar veya doğrular. İmzacı `minOut = 0` vererek kuralı gevşetemez. Demo teklifi sabit test kaynağından okunur. Gerçek piyasada yalnız işlem yapılan havuzun anlık fiyatına güvenme.
6. Harcanan ve alınan gerçek miktarları bakiye farkıyla kontrol et. Başarısızlıkta tüm durum değişiklikleri geri alınır. Başarılı emirde nonce ve sayaç tek kez ilerler.
7. Güvenli token aktarım yardımcıları, yeniden giriş koruması ve önce durum değişikliği sonra dış çağrı ilkesi kullan. Onayları gerekli miktara sınırla. Transfer vergili, yeniden bazlanan veya desteklenmeyen tokenları kabul etme.
8. Şablon değişiklikleri yeni kasalara uygulanır. Aktif kasanın kurallarını değiştirecek sınırsız admin yükseltmesi veya fon süpürme işlevi ekleme. Bir adresin hem operatör hem test lideri olması bağımsızlık kanıtı değildir.

### 11.3 · Olaylar ve hatalar

Her olay gerektiği ölçüde dizinli kasa, agent, dönem ve ilgili adresi içerir. Tutarlar atomik, kimlikler kalıcı olmalı.

| Olay grubu | Beklenen içerik |
|---|---|
| `AgentRegistered`, `VersionAdded`, `VaultCreated` | Sahip, agent, sürüm, koşul özeti ve adres |
| `CollateralLocked`, `Joined`, `JoinCancelled` | Lider / katılımcı, ana para, bilet, teminat |
| `Activated`, `RoundCancelled`, `Paused`, `ExecutorRevoked` | Zaman, başlangıç sermayesi, işlem sınırı veya gerekçe kodu |
| `SwapExecuted` | Nonce, yön, tokenlar, gerçek girdi/çıktı, karar kaydına referans |
| `CloseStarted`, `RoundSettled` | Başlangıç, kapanış, toplam zarar, ayrılan teminat ve iade |
| `Claimed`, `LeaderPaid`, `ProtocolPaid` | Alıcı, brüt pay, telafi, ücret, bilet iadesi, net tutar |

Örnek hata kodları `Unauthorized`, `InvalidTerms`, `FundingClosed`, `CapacityExceeded`, `MarketNotAllowed`, `LimitExceeded`, `StaleQuote`, `SlippageExceeded`, `InvalidNonce`, `NotSettled`, `AlreadyClaimed`. Geri dönen işlemde eventler de geri alınır. Ret gerekçesini simülasyon çıktısından veya başarısız alındı ve yeniden çağrı incelemesinden elde et. Uydurma zincir olayı yazma.

<a id="api"></a>
## 12 · Veri modeli, API ve eşitleme

### 12.1 · Saklanacak kayıtlar

| Kayıt | Anahtar ve gerekli veri |
|---|---|
| `profiles` | Zincir ve cüzdan, görünen ad, ilk kayıt tarihi, bağlantı doğrulama durumu |
| `agents`, `versions` | Kalıcı agent kimliği, sahip, sürüm, özet, mod, model kimliği, oluşturulma bloğu. Gizli veri ayrı erişim alanında |
| `vaults`, `rounds` | Zincir ve kasa adresi, koşullar, sürüm, state, zamanlar, sermaye ve kapanış değerleri |
| `positions` | Kasa ve katılımcı, yatırılan tutar, bilet, iptal ve hak ediş kaydı |
| `market_snapshots` | Kaynak, parite, veri zamanı, fiyat, mum penceresi, gözlem özeti, test/canlı etiketi |
| `decisions` | Kasa, sürüm, snapshot, eylem, kısa gerekçe, karar durumu, hata kodu, model maliyet ölçümü |
| `orders`, `fills` | Kasa, nonce, tx hash, receipt durumu, girdi/çıktı, blok ve gerçek gas |
| `claims` | Dönem, alıcı, hesap dökümü, hak türü, alındı ve çekim zamanı |
| `chain_events` | `chainId + txHash + logIndex` benzersiz. Blok hash'i ve yeniden okuma imleci |

Profili okuma ile değiştirme yetkisini ayır. Oturum gerekiyorsa tek kullanımlık, alan adı ve süreye bağlı cüzdan imzasıyla aç. Bir adresi formdan göndermek sahiplik doğrulaması sayılmaz. Paylaşıma kapalı strateji içeriğini API yanıtında döndürme.

`GET /api/state` içinde `economyVersion` ve `creators` bulunur. Küçük harfli cüzdan adresi doğrulanmış geçmişi veya eksik kanıtta `null` değerini döndürür. Aynı kasayı bir kez say. Zincir olayları ağ, işlem özeti ve log sırasıyla tekilleştirilir. Karar özeti ve nonce makbuzdaki takasla eşleşmelidir.

### 12.2 · Önerilen servis sınırları

| Uç veya işlem | Beklenen girdi / çıktı |
|---|---|
| `POST /api/strategy/parse` | Talimat → yapılandırılmış taslak, yanıt bekleyen sorular, uyarılar. Fon hareketi yok |
| `POST /api/strategy/validate` | Tam taslak → normalize edilmiş kurallar, özet ve alan hataları |
| `GET /api/agents/:id` | Açık sürüm bilgileri, geçmiş ve kasa adresleri |
| `GET /api/rounds` | Durum, yönetim, teminat, parite, süre ve sayfalama içeren liste |
| `GET /api/rounds/:id` | İşlem durumu, koşullar, zincir referansı ve son okunan blok |
| `GET /api/vaults/:address/activity` | İşlemler, karar özeti, kaynak, alındı ve gerekirse sayfalama |
| `GET /api/portfolio/:address` | İlgili pozisyonlar ve talep edilebilir haklar |
| `GET /api/health` | Ağ, son blok, worker ve veri tazeliği. Gizli anahtar veya bağlantı dizesi dönmez |
| Yerel `previewOutcome` | Katılım tutarı, senaryo ve zincir koşullarından aynı ekonomi kütüphanesiyle hesaplama |
| Yazma işlemleri | Kullanıcı cüzdanından sözleşmeye. Worker endpoint'i herkese açık “işlem yaptır” kapısı değildir |

Başarısız yanıtlar `code, message, field, retryable, requestId` bilgisi taşısın. Gizli değerleri ve tam sağlayıcı hatalarını kullanıcıya aktarma. P0'da basit zincir okumaları ayrı bir API gerektirmeyebilir. SDK ve MCP aynı yetki kontrolleri üzerinden ileride bağlanır.

**Eşitleme.** Dağıtım bloğundan itibaren eventleri küçük aralıklarla tara. Çevrimdışı kaldığında son güvenilir imleçten devam et. Tekrarlı kayıtları birleştir. Blok hash'i değişirse etkilenen veriyi geri sar ve yeniden oku. Indexer boşken kritik durumlar için doğrudan sözleşme okumasına dön. Claim düğmesini sunucudaki eski kayda göre açma.

<a id="isletim"></a>
## 13 · Test ağı, model işletimi ve dağıtım

### 13.1 · Ağ ön kontrolü

| Ayar | Önerilen başlangıç |
|---|---|
| Ağ | Monad Testnet, `10143`, hex `0x279f`. Mainnet `143` P0'da reddedilir |
| RPC | `https://testnet-rpc.monad.xyz` |
| Explorer | [Monadscan Testnet](https://testnet.monadscan.com/) · makbuz yolu `/tx/<hash>` |
| Gas | Test MON. [Faucet](https://faucet.monad.xyz/) koşullarını dağıtımdan önce kontrol et |
| Token | Ayrı dağıtılan `tUSDC` ve `tMON`. tMON bir test ERC-20'sidir, native gas bakiyesi değildir |
| Kaynak | [Monad Testnet ağ bilgileri](https://docs.monad.xyz/developer-essentials/testnet) ve [dağıtım listesi](https://developers.uniswap.org/deployments) |

18 Aralık 2026 hazırlık kontrolünde resmî RPC, zincir kimliğini 10143 verdi. Aynı sorgu grubunda gözlenen blok 89.052.523 idi. `eth_getCode` çağrısı `latest` ile aşağıdaki beş yayımlanmış adreste boş döndü. Bunlar **kontrol izi** olarak saklanır. Doğrulanmadan yapılandırmaya kopyalanmamalı.

| Kontrol edilen adres | Rol |
|---|---|
| `0x961235a9020B05C44DF1026D956D1F4D78014276` | V3 Factory |
| `0x1b4E313fEF15630AF3e6F2dE550Dbf4cC9D3081d` | QuoterV2 |
| `0x4c4eABd5Fb1D1A7234A48692551eAECFF8194CA7` | SwapRouter02 |
| `0x733E88f248b742db6C14C0b1713Af5AD7fDd59D0` | V2 Factory |
| `0xfB8e1C3b833f9E67a71C859a132cf783b645e436` | V2 Router |

Bu gözlem ağda hiçbir DEX bulunmadığı anlamına gelmez. Her yeni entegrasyonda zincir kimliğini, kodu, token ondalıklarını, gerçek havuzu ve likiditesini, çift yönlü küçük tutar teklifini, takas ve çıkış simülasyonunu yeniden doğrula. Başarısız olursa entegrasyonu kapalı tut.

### 13.2 · Kontrollü piyasa

P0 için açıkça etiketli, önceden fonlanmış bir test takas sözleşmesi kullan. Kamera önünde ekrandaki sayıları değiştirerek sonuç üretme. Her alım/satımda iki token gerçekten el değiştirsin. Test piyasasında kullanılan fiyat yolu ve işlem zamanları baştan sabitlenir. Aktif dönemde lider fiyatı değiştiremez. Bir canlı fiyat grafiğini test işlem fiyatıymış gibi gösterme.

**Tekrarlanabilir örnek.** Her test dönemi için ayrı fiyat kaynağı ve envanter kullan. Bir tMON önce 1 tUSDC eder. Örnek havuz 400 tUSDC ile 400 tMON alır. Dönem sonunda birim fiyat 0,50 ise 200 tUSDC geri döner. Kasada bekleyen 600 ile `V = 800` olur. Alternatif sabit senaryoda son fiyat 1,50 ise `V = 1.200`. Bu vektörlerde ek takas ücreti sıfırdır. Fiyatları atomik birimlere dönüştür ve sıfır çıktıyı reddet.

Demo için satış bakiyesini ve izinli maksimum açık pozisyonu eşleştir. Örnek tek alım ve tek kapanış testinde en az 400 tMON satış stoku ve 600 tUSDC kapanış kapasitesi hazır olsun. Daha fazla işlem desteklenirse en kötü izinli envanter ihtiyacını yeniden hesapla. Kapanış rezervi ayrılmadan yeni emir açma. Önceden belirlenmiş işlem akışı “senaryo testi” etiketi taşır. AI'ın kendiliğinden tam 400 almasını bekleme.

**Önerilen test profili.** Yerel ağda zamanı test aracıyla ilerlet. Canlı testnet provasında katılım penceresini örneğin 5 dakika, işlem dönemini 3 dakika olarak önceden seç. Başlangıcı geçmiş bir dönemi sonradan düzenleme. Her açılışa yeni dönem kimliği ver. Prova masasında çift, veriler ve ekran etiketleri aynı test moduna bağlanmalı.

| Demo rolü | Hazırlık | Görev |
|---|---|---|
| Lider | 200 tUSDC teminat, ayrı kişisel deneme bakiyesi ve gas | Sürüm yayınlar, teminatını kilitler |
| Katılımcı A | 100 tUSDC ve gas | Hesaplayıcı, katılım, 84 tUSDC çekim |
| Katılımcı B | 400 tUSDC ve gas | Aynı dönemden 336 tUSDC hak edişi doğrular |
| Katılımcı C | 500 tUSDC ve gas | Aynı dönemden 420 tUSDC hak edişi doğrular |
| Worker | Yalnızca sınırlı işlem rolü ve gas | Karar gönderimi ve uygun olduğunda kapanış çağrısı |

Bu prova için kişi üst sınırını 500, alım tavanını 400 tUSDC, normal satış tavanını 400 tMON ve günlük alım bütçesini en az 400 tUSDC olarak tanımla. Reddedilecek örnek emir 401 tUSDC olabilir. Kapanışta tüm pozisyonu kapatma yetkisi yalnız hesap birimine dönüş için kullanılabilir. İşlem açan bir yetkiye dönüşmemeli.

### 13.3 · İşletim yapılandırması

| Gizlilik | Değerler |
|---|---|
| İstemcide bulunabilir | Ağ kimliği, explorer bağlantısı, herkese açık sözleşme adresleri, kontrollü senaryo etiketi |
| Sunucu ve worker | `CHAIN_ID`, `RPC_URL`, yerel SQLite, `WORKER_SIGNER_URL` ve `WORKER_ADDRESS` yalnız imza gereken süreçte |
| Dağıtım | `DEPLOYER_SIGNER_URL`, `DEPLOYER_ADDRESS` ve ayrı worker imzacısı. Kullanıcı, worker ve dağıtıcı farklı yetkilere sahiptir |
| Risk ve işletim | `MAX_MODEL_CALLS_PER_DAY`, zincir beyaz listesi (31337 ve 10143), manifestte başlangıç bloğu ve ABI sürümü |

P0 karar sağlayıcısı Apple Foundation Models. Model cihaz üzerinde çalışır. Ayrı bir model API anahtarı gerekmez. Özel imzacılara yalnız yerel süreçler erişir. Web için tek başına statik dağıtım, API ve worker gereksinimini karşılamaz.

`.env.example` yalnız boş yer tutucular içerir. Gerçek anahtar veya seed phrase repoya, frontend'e, AI girdisine ve loglara giremez. İmzacıya yalnız gereken test gas bütçesini ver. Bir imzacı devre dışı bırakıldığında eski yetkilerle işlem yapılamadığını test et.

Web için Vercel bir seçenektir. Mevcut P0’da API ve worker aynı kalıcı SQLite verisini paylaşır. Worker, Apple Intelligence etkin uyumlu macOS ortamı gerektirir. Yönetilen veritabanına geçiş ayrıca tasarlanmalıdır. Uygulama kapalıyken de worker çalışabilmeli. Worker kapanırsa kullanıcı zincir üzerinden kişisel yetkiyi iptal edebilmeli veya süresi biten dönemi kapatabilmeli. Sağlayıcı ücretlerini sabit varsayma. Ücretsiz kotalar geliştirme kolaylığı sağlar. Kesintisiz çalışma garantisi vermez.

<a id="plan"></a>
## 14 · P0 geliştirme sırası

**Bir günlük teslim stratejisi.** Önce zincirde para akışını ve ilk uçtan uca yolu kur. Tasarıma başlarken tek bir örnek dönem kullan. İlk başarılı katılım ve çekim görülmeden ikinci bir DEX, ikinci model veya geniş sosyal ekran geliştirme.

| Adım | Teslim | Sonraki adıma geçiş ölçütü |
|---|---|---|
| 0 · Repo ve ağ | Mevcut dosyalar, paket yöneticisi, sürümler, test ağı ve gizli değer sınırları | Derleme ve en küçük bağlantı testi çalışır. Yanlış ağ reddedilir |
| 1 · Muhasebe | Paylaşılan tamsayı fonksiyonları, örnek vektörler ve sözleşme testleri | 2.000, 1.800, 1.200, 1.000, 800, 500, 200 ve 0 kapanışları geçer |
| 2 · Yerel dönem | Test tokenları, piyasa, teminat, katılım, aktivasyon, swap, kapanış, claim | Üç cüzdanın bakiye hareketleri ve retler doğrulanır |
| 3 · Kişisel agent | Kişisel kasa, sürüm, signer, limitler, Studio, gerçek model çağrısı ve worker | Kullanıcı tarayıcıyı kapatsa da görev çalışır. Yetki iptalinde kesilir |
| 4 · Yayın ve katılım | Aynı sürümden yeni dönem, Discover, lider geçmişi, hesaplayıcı ve ikinci cüzdan | Kişisel bakiye ile topluluk fonu birbirine karışmaz |
| 5 · Testnet ve web | Adres manifesti, frontend, worker, eventler ve explorer | Taze tarayıcıdan imzalanmış işlem, kapanış ve hak ediş görülebilir |
| 6 · Prova | Ağ hatası, reddedilen emir, senaryolar, yedek makbuzlar | Demo baştan sona tekrar edilir. Bozuk özelliğin adı başarı olarak geçmez |

**Dört kişiye kadar olası iş bölümü.** Bir kişi sözleşme ve muhasebe, bir kişi worker ve karar şeması, bir kişi web/cüzdan, bir kişi entegrasyon ve demo kanıtları. Tek kişi çalışıyorsa aynı sırayı koru. Ortak ABI, örnek JSON ve parasal test vektörlerini önce kilitle. Etkinlik başlamadan hazırlanabilecek kodun kapsamını güncel organizasyon kurallarından teyit et.

**Önerilen komut yüzeyi.** Aşağıdakiler repo kurulduğunda sağlanacak komutlardır. Mevcut eşdeğerler varsa onları kullan. Dosya tek başına bu komutları kurmaz.

```bash
pnpm install
forge build --root contracts
forge test --root contracts -vv
pnpm test
pnpm typecheck
pnpm build
pnpm dev
pnpm worker:dev
pnpm test:e2e
```

Testnet için önce `pnpm chain:check` eşdeğeri salt okunur ön kontrol, sonra yerel prova ve yetkili testnet dağıtımı, ardından test cüzdanlarıyla fonlama planla. `pnpm demo:seed` yalnız Anvil içindir. Fonlama aynı dönemi ikinci kez yaratmamalı. Dağıtım sonrasında adres, chainId, işlem hash'i, blok, ABI sürümü ve kullanılan commit kaydını tut. Otomasyon kendi kendine gerçek ağ dağıtımına geçemez.

<a id="test"></a>
## 15 · Kabul testleri ve tamamlanma tanımı

Her test sonucunda kullanılan zincir, ilgili sürüm, beklenen sonuç ve gözlenen sonuç raporlanır. Testler yalnızca bu metinde tanımlıdır. Kodlanıp çalıştırıldıklarında durumları güncellenir.

| Kimlik | Aşama | Uygulanacak deney | Beklenen sonuç |
|---|---|---|---|
| T01 | P0 | Cüzdansız gez, yanlış ağla yazmayı dene, imzayı reddet | Okuma sürer. Yazma olmaz. Bakiye değişmez |
| T02 | P0 | Eksik hedef ve çelişkili limit gir | Takip soruları çıkar. Yetki otomatik genişlemez |
| T03 | P0 | Gerçek model ve ayrı sabit veriyle WAIT/BUY/SELL yollarını dene | Gerçek karar kaynağı görünür. Bekleme işlemsiz, izinli emirde tek takas vardır |
| T04 | P0 | Geçersiz JSON, stale veri, kota, yanlış market, sıfır tutar | İşlem gönderilmez, kısa hata gösterilir |
| T05 | P0 | Başka adresin kişisel kasasından çekim ve keyfî transfer dene | Reddedilir. Sahibi yetkiyi kaldırıp çekebilir |
| T06 | P0 | Agentı durdur, eski yetkiyle yeniden emir gönder | Emir reddedilir. Yeni yetki verilene kadar çalışma yok |
| T07 | P0 | Teminatı eksik yayın, geçersiz süre, ters min/max, `f > h` | Geçersiz dönem oluşmaz. Yarım kilit kalmaz |
| T08 | P0 | Katıl, başlangıç öncesi iptal et, yeniden katıl | Tutar ve kapasite düzelir. Çift pay oluşmaz |
| T09 | P0 | Son iki başvuru aynı kalan kapasiteyi istesin | Tavan aşılmaz. Başarısız işlemden fon kesilmez |
| T10 | P0 | Minimum sağlanmadan vade gelsin | Herkes tam iade alır. Lider teminatı geri döner |
| T11 | P0 | Aktivasyon ve kapanış saniyelerinde giriş, takas, çıkış dene | Zaman sınırları bölüm 6 ile aynı. Geç çağrı süreyi kaydırmaz |
| T12 | P0 | İzin dışı token, adaptör, alıcı, limit üstü ve düşük minOut | Her biri ayrı reddedilir. Fon ve nonce korunur |
| T13 | P0 | Aynı işi tekrar gönder, ağ alındısını kaybet, workerı yeniden başlat | Aynı emir ikinci defa uygulanmaz |
| T14 | P0 | Agent yayınlandıktan sonra ayar ve sürüm değiştir | Eski dönemin koşulları değişmez. Yeni kişisel sürüm ayrılır |
| T15 | P0 | 1.000 → 1.200 gerçekleşsin | Yatırımcılar 1.160, lider ücret 40, teminat dönüşü 200 |
| T16 | P0 | 1.000 → 800 gerçekleşsin | 40 telafi, 840 katılımcı toplamı, 160 teminat dönüşü. 100 yatıran 84 alır |
| T17 | P0 | 1.000 → 200 ve 1.000 → 0 | Toplam haklar 360 ve 200. Lider iadeleri 40 ve 0 |
| T18 | P0 | Hiç işlem yapmadan süreyi bitir | Ana para ve teminat geri alınır. Kazanç veya komisyon yazılmaz |
| T19 | P0 | Workerı kapat, vade sonunda katılımcıyla kapat | Liderin imzası olmadan kapanış başlatılır |
| T20 | P0 | Yetersiz kapatma likiditesi veya eski teklif | Yeni risk yok. Sahte kapanış ve erken ücret yok. Geçerli fiyatla tekrar denenebilir |
| T21 | P0 | Farklı sıralarda çek, bir kişi hiç çekmesin, iki defa claim dene | Başkalarının hakkı değişmez. İkinci ödeme olmaz |
| T22 | P0 | Doğrudan token bağışı, başarısız transfer ve yeniden giriş benzetimi | Suni kâr, sahte pay, çift ücret veya kayıp kayıt oluşmaz |
| T23 | P0 | Tarayıcıyı yenile, indexeri yeniden başlat, aynı eventi iki kez ver | Durum zincirle uzlaşır. Kayıt çoğalmaz |
| T24 | P0 | Farklı yatırımlarla aynı senaryoyu UI, sunucu ve Solidity'de hesapla | En küçük birimde aynı sonuç. Kalıntı açıkça ayrılır |
| T25 | P0 | Web'i farklı cihazdan aç, mobilde katıl, explorerı aç | Ana yol erişilebilir. Doğru ağ ve gerçek alındı görünür |
| T25a | P0 | Teminat alt sınırı, bir atom eksik, sıfır pay, ücretten düşük zarar oranı | Eksik veya geçersiz yayın reddedilir. Fazla teminat aktif dönemde kilitlidir |
| T25b | P0 | Farklı agent, sürüm, iptal, tekrar okuma ve alınmamış haklar | Cüzdan geçmişi katılım öncesinde doğru görünür. Kayıt eksikliği yeni lider sayılmaz |
| T26 | P1 | 100 + 10 bilet, +%5, +%20, −%20 | Net +3,50, +14 ve −16. Zararda tam bilet iadesi |
| T27 | P1 | %10 platform payı ve 40 performans ücreti | Lider 36, platform 4. Kullanıcıdan ek ücret kesilmez |
| T28 | P1 | Davet başka adreste, yanlış zincirde, ikinci defa ve süresi geçince kullanılsın | Yetkisiz kabul yok. Kontenjan bozulmaz |
| T29 | P1 | Manuel emir ve AI emriyle aynı sınırı aş | İkisi de reddedilir. Yönetim modu doğru etiketlenir |

**Özellik tabanlı testler.** Rastgele yatırım tutarları, 1 ve çok katılımcı, 0 ve azami baz puanlar, küsurat, çok küçük yatırımlar ve farklı claim sıralarıyla fon korunumu eşitliğini sına. `lossPaid <= min(loss,C)`, `fees_i <= feeCap_i`, `0 <= ticketRefund_i <= T_i`, `bondReturn >= 0`, kayıpta sıfır ücret ve tek ödeme koşulları her zaman geçmeli. Hesaplayıcı ile sözleşmenin sonuçları aynı test vektöründen üretilmeli.

**Hesap kontrolü için yöntem.** Bölüm 7.4 ve 7.5 tabloları otomatik teste dönüştürülebilen beklenen çıktılardır. Ek olarak 100, 400 ve 500 yatırılan sunum dönemini aynı hesaplayıcıdan geçir. Tavanın hemen altını, tam tavanı ve hemen üstünü birer atomik birim farkla sına. Önizleme tutarını biletin de yatırıldığı gerçek cüzdan çıkışıyla karşılaştır.

### P0 tamamlandı demeden önce

- [ ] Yerel test, tip kontrolü, üretim derlemesi ve temel tarayıcı yolu geçti.
- [ ] Gerçek AI çağrısı ve gerçek izinli testnet takası ayrı ayrı kanıtlandı. İddia edilen otonom işlem için karar ve hash eşleştirildi.
- [ ] Kişisel kasadan aynı sürümle bağımsız topluluk dönemi açıldı. En az iki farklı katılımcı adresiyle işlem yapıldı.
- [ ] Yetkisiz emir reddi ve kullanıcı yetki iptali doğrulandı.
- [ ] Kâr, zarar, sıfır sonuç, tavan, iade ve tekrar çekim testleri geçti.
- [ ] Dağıtılan web adresi, ağ, sözleşme adresleri, işlem bağlantıları ve test sonuçları ekip tarafından açılıp kontrol edildi.
- [ ] Gerçek piyasa, kontrollü senaryo ve geçmiş alındı etiketleri görünür. Repoda özel anahtar, seed veya gerçek API sırrı yok.
- [ ] Hatalar, çalıştırılamayan testler ve P1/P2 kapsamı dürüstçe belirtiliyor.

<a id="demo"></a>
## 16 · Hackathon demosu ve sunum planı

**Etkinlik bağlamı.** Monad Blitz Kayseri v2, 19 Aralık 2026'da Kayseri'de yüz yüze, bir günlük etkinlik. Resmî duyuruda tek kişi veya en fazla dört kişilik ekip, çalışan son kullanıcı uygulaması ve kısa demo vurgulanıyor. Üç temel kriteri geçen projeler için %80 jüri ve %20 topluluk oyu açıklanıyor. Üç kriterin ayrıntısı duyurudaki metinde sayılmadığı için uydurma alt başlıklar ekleme. Önceki Ankara karşılaştırma ağırlıkları Kayseri'nin resmî puan cetveli olarak kullanılmayacak.

### İki ayrı ispat

**A · Canlı karar.** Kullanıcı bir talimat yazar. Studio eksik koşulu sorar. Onaylanan izinleri göster. Aktif agentın son gerçek kararını ve varsa o karara ait işlem alındısını aç. WAIT gelirse bekleme nedenini göster. Gerçek bir önceki işlemi geçmiş etiketiyle açabilirsin.

**B · Tekrarlanabilir kapanış.** Önceden hazırlanan, açıkça senaryo etiketli ayrı bir dönemi kullan. Bu dönemi canlı AI performansı gibi anlatma. 200 teminat, 100 + 400 + 500 katılım, 400 tutarında test alımı ve sabit kapanış fiyatı kullan. Zincir üzerindeki fon hareketleri gerçektir. Fiyatlar kontrollüdür.

| Yaklaşık süre | Söylenecek / gösterilecek |
|---|---|
| 0–15 sn | “Sizin paranızla işlem yapan bir agent kazanırsa sahibi komisyon alıyor. Kaybederse sahibi ne kadar ödüyor?” |
| 15–40 sn | Studio'da doğal dil, takip sorusu, izinler ve gerçek karar. Kişisel kullanım değerini göster |
| 40–60 sn | Publish Pool. Lider %20 ücret ister. En az %20 zarar payını ve 1.000 kapasite için kilitlenen 200 tUSDC’yi göster |
| 60–85 sn | Diğer cüzdandan liderin tüm dönemlerini ve kişisel hesaplayıcıyı aç. 100 → 84. Katılım alındısını göster |
| 85–105 sn | Sınır üstü emir simülasyonunu reddet. Başarılı kontrollü takasın kaydını aç |
| 105–135 sn | Senaryo dönemi kapanışı. 800 + 40 = 840. 100 yatıran kullanıcının 84 çekimini ve liderin kalan 160’ını göster |
| 135–150 sn | Explorer alındısı ve güncellenen lider geçmişi. “Create. Trade. Share.” |

Bu süreler prova önerisidir. Etkinliğin gerçek sunum süresine göre kısalt. Sadece 60 saniye varsa kişisel izinler, teminat, 100→84 ve explorer sırasını koru.

**Prova hazırlığı.** Ayrı hesaplarda test MON, tUSDC ve gerekli izinler hazır olsun. Bir fonlaması açık, bir işleme hazır, bir kapanabilir dönem oluştur. Kısa test süresini açılıştan önce belirt. Hızlandırma için aktif sözleşmenin süresini değiştiren bir yönetici kapısı ekleme. Ağ gecikirse önceki gerçek işlem kayıtlarına geç, bunları geçmiş olarak etiketle. Model kesilirse karar verdiğini iddia etme.

### Jüriden gelebilecek sorular

| Soru | Kısa yanıt |
|---|---|
| Neden bir lider teminat yatırsın? | Yeni katılımcılara ölçülebilir bir taahhüt vererek sermaye ve ücret geliri çekebilir. Bu motivasyonu hedef kullanıcılarla doğrulayacağız. |
| Neden blockchain? | Teminatın gerçekten ayrıldığını ve kapanışta kimin ne alabildiğini kullanıcı bağımsız doğrulayabilir. |
| Neden Monad? | Bağımsız agent kasaları ve sık işlem için paralel yürütmeye uygun bir yapı. Gerçek ölçümü yalnız test sonuçlarıyla gösteriyoruz. |
| Bu copy trading mi? | Topluluk tek bir portföye katılıyor. Ayrı hesaplarda art arda kopya emir gönderilmiyor. |
| AI neyi seçiyor? | Onaylanan sınırlar içinde yönü, tutarı, zamanlamayı veya beklemeyi seçiyor. Yetkileri sözleşme denetliyor. |
| Lider kaybolursa? | Süre bitince normal işlem kapanır. Herkes kapanışı tetikleyebilir. Paranın çekilebilir olması için geçerli kapanış likiditesi de gerekir. |
| Param garanti altında mı? | Hayır. Teminat sınırlı. Kullanıcı önemli miktarda kaybedebilir. |
| En önemli fark nedir? | Katılımcı kendi tutarında kaybın nasıl paylaşılacağını önceden hesaplayıp kapanıştaki ödemeyle karşılaştırabilir. |

<a id="ikinci"></a>
## 17 · P1 ikinci geliştirme planı

P0 yolunu bozmayacak özellikleri aşağıdaki sırayla ekle. Bir özellik sunuma yetişmiyorsa onu canlı ürün menüsünde çalışıyor gibi bırakma.

| Öncelik | Özellik | Tamamlanma koşulu |
|---|---|---|
| 1 | Gelişmiş karar akışı | P0 zaman çizelgesine ek olarak anlık güncellemeler ve geçmiş filtreleri |
| 2 | Performans grafiği | Kişisel ve topluluk serileri ayrı, net ve brüt sonuç ayrımı açık, zaman damgaları doğrulanmış |
| 3 | Özel davet, paylaşım ve kontenjan | Davet bağlantısı çalışır. Adres izni ve kapasite zincirde kontrol edilir |
| 4 | Studio şablonları ve basit indikatör editörü | Parametreler gerçekten karar girdisine gider. Yardım kutuları ve çelişki kontrolü çalışır |
| 5 | Profil ve sürüm karşılaştırma | P0 adres geçmişi korunur, sürümler yan yana karşılaştırılır |
| 6 | Manuel trader modu | Kullanıcının onayladığı emirler aynı adaptör ve limitlerden geçer. AI etiketi kullanılmaz |
| 7 | Bilet ve protokol payı | Model 2, ayrı emanet bakiyesi, ücret sınırı, iptal iadesi, protokol ve lider çekimleri test edilmiştir |
| 8 | Gelişmiş kişisel kontrol | Yeniden yetkilendirme, bütçe görünümü, pozisyon azaltma ve bildirimler |
| 9 | Harici testnet DEX | Kod, ABI, likidite, fiyat, minOut, giriş ve çıkış alındısı doğrulanır. Başarısızsa kontrollü piyasa korunur |
| 10 | Çoklu kasa deneyi | Gerçek sayılar ve ölçüm koşulları gösterilir. Teorik TPS kullanılmaz |

**Zaman daralırsa.** Görsel süslemeleri, sosyal alanı, bilet ve P1 entegrasyonlarını kes. Tasarımın ana vaadi olan kişisel agent, yetki kontrolü, teminat, farklı katılımcı, kapanış ve çekimi koru. Bu zincir eksikse prototipi tamamlanmış gösterme.

<a id="gelecek"></a>
## 18 · Roadmap ve ürünleşme koşulları

Aşağıdaki başlıklar gelecek planıdır. Tarih, kullanıcı sayısı, getiri veya teslim sözü içermez.

### Faz A · Deneyim ve doğrulanabilir geçmiş

- Çoklu zaman dilimi, geniş indikatör kütüphanesi, grafik üzerinde koşul açıklaması ve kullanıcıya özel strateji şablonları.
- Canlı dönemlerden ayrılmış geriye dönük test, ileri dönem kontrolü ve stres laboratuvarı. Fiyat boşluğu, %90 likidite düşüşü, eski veri, aşırı oynaklık ve hatalı model yanıtını dene. Test sonucu gelecekteki performansı garanti etmez.
- Katılımcıya vade, bekleyen hak ediş, duraklatma ve yetki değişikliği bildirimleri. Kullanıcı adları, sosyal bağlantılar, doğrulanmış katılım yorumları ve itiraz süreci.

### Faz B · Agent ekosistemi ve maliyetler

- Harici agent geliştirenler için önce sürümlü SDK, sonra MCP araçları. Okuma, teklif alma ve işlem gönderme izinlerini ayır. Harici istemci de aynı sözleşme kontrollerinden geçer.
- İsteğe bağlı kendi model anahtarı, Gemini / NVIDIA NIM gibi farklı sağlayıcı adaptörleri, açık şablonlar ve izinli strateji lisanslama. Başka üreticinin gizli stratejisini dışarı aktarma.
- Ücretsiz 1–2 aktif agent ve ek çalışma kapasitesi aboneliği bir fiyatlama hipotezidir. Kayıtlı fakat çalışmayan strateji sayısı yerine aktif süre, çağrı, token ve veri maliyetini ölç. Model çağrısı için event filtresi, günlük bütçe ve kota dolduğunda güvenli duruş kullan.
- Örnek maliyet hesabı. Bir agent günde 100 kez, çağrı başına 0,001 dolar maliyetle çalışırsa 30 günlük model maliyeti 3 dolardır. 100 dolarlık sermayede varsayımsal 5 dolar kazanç, %20 lider ücreti ve bu ücretten %10 protokol payı yalnız 0,10 dolar gelir sağlar. Bu varsayımsal örnek güncel API fiyatı veya getiri tahmini değildir. Kâr payının tek başına işletme maliyetini karşılayacağı varsayılmamalı.
- Bir ortak havuz için bir karar üretmek katılımcı başına çıkarım maliyetini azaltabilir. Gas, veri, altyapı, destek ve başarısız çağrıları ayrıca hesaba kat. İşlem hacmine bağlı ücretin gereksiz alım satımı teşvik etme riskini izle.

### Faz C · Finansal altyapı

- Gerçek piyasalar için bağımsız referans fiyat kaynağını, izin verilen veri yaşını ve hata politikasını seç. İşlem öncesi minimum likidite, maksimum sapma, rota ve fiyat etkisi kontrolü.
- Birden fazla izinli DEX, fiyat ve takas maliyeti karşılaştırması. Açık emir desteklenirse yetki kaldırma ile bekleyen emir iptalini ayrı ele al.
- Otomatik yenileme yalnız açık katılımcı onayıyla. Bireysel erken çıkış ve yeni üye kabulü öncesi pay fiyatı, teminat hakkı, çıkış maliyeti ve high-water mark hesabını yeniden tasarla. Gerekirse dönemsel çekim taleplerini incele.
- Tercihe bağlı gelişmiş teminat modelleri ancak lider ekonomisi ve seçici risk alma testlerinden sonra gündeme alınır. Mevcut Model B'yi sessizce değiştirme.

### Faz D · Gerçek kullanıma hazırlık

| Açık risk | Mainnet öncesi çıkış ölçütü |
|---|---|
| Likidite kaybı, fiyat kaynağı arızası | Maksimum bekleme, borçsuz ayni ödeme, teminat değerleme ve uyuşmazlık kuralları yazılmış ve sınanmış |
| Liderin başka adreslerde ters işlem yapması | Likidite politikası, dönem kaydı, ilişkili davranış incelemesi ve kullanıcıya açık kalan risk açıklaması |
| Anahtar ve altyapı güvenliği | Yetki ayrımı, güvenli anahtar saklama, rotasyon, izleme, alarm ve olay müdahale provası |
| Sözleşme güvenliği | Bağımsız inceleme, invariant ve fuzz testleri, denetim bulgularının giderilmesi, sınırlı başlangıç kapasitesi |
| Strateji ve veri gizliliği | Saklama süresi, erişim, silme, gizli veri yönetimi ve gerekirse güvenilir çalışma ortamı incelemesi |
| Hukuki durum | Hizmet verilen ülkelerde portföy yönetimi, yatırım danışmanlığı, ücret, saklama, tanıtım ve kullanıcı korumasının uzmanla sınıflandırılması |
| Ticari talep | Gerçek lider ve katılımcılarla maliyet, teminat yatırma isteği, dönüşüm ve tekrar kullanım deneyleri |

**Hukuki inceleme kapısı.** Prototip yalnız değersiz test varlıklarıyla sınırlıdır. Gerçek paradan önce hedef ülkeler, kullanıcıların bulunduğu yerler, uygulanacak hukuk ve yetkili merciler bağımsız hukuk uzmanlarınca incelenmelidir. Kişisel takdir yetkisi ve ortak kasa için portföy yönetimi, kolektif yatırım yapısı, yatırım danışmanlığı, kripto varlık hizmet sağlayıcısı niteliği ve izinler ayrı ayrı değerlendirilmelidir. Performans ücretinin sınırları, saklama ve devredilmiş emir yetkisi, teminatın ve zarar telafisinin hukuki niteliği ile tanıtım ve garanti kısıtları için yazılı görüş gerekir.

Türkiye için başlangıç kaynakları [III-35/B.2 m. 5, 6 ve 15](https://www.resmigazete.gov.tr/eskiler/2025/03/20250313-6.htm) ile [III-35/B.1 m. 30](https://www.resmigazete.gov.tr/eskiler/2025/03/20250313-5.htm). Güncel konsolide metinleri ve ilgili Kurul kararlarını incele. Akıllı sözleşme kullanımı tek başına muafiyet sağlamaz. Uyarı metni veya bu belge hukuki uygunluk kanıtı değildir. Mainnet, KYC ve lisans altyapısı P0 dışında kalır.

### Ölçülebilir ürün soruları

1. Katılımcı, 100 yatırdığında −%20 ve −%80 senaryolarında eline geçecek tutarı yardım almadan doğru açıklayabiliyor mu?
2. Bir lider, aynı sermayeyle kendi hesabında işlem yapmak yerine teminat kilitlemeyi hangi kapasite ve ücret koşullarında seçiyor?
3. Kullanıcı doğal dil taslağından imzaya kadar kaç düzeltme yapıyor? En çok hangi soruda vazgeçiyor?
4. İlk fonlamadan ilk geçerli karara, ilk takasa ve ilk başarılı çekime geçiş oranları nedir?
5. Katılımcılar teminat tavanını görüyor mu? Ücret ve zarar sonrası net sonuç, yalnız brüt getirinin gösterildiği bir ekrana göre kararlarını nasıl değiştiriyor?
6. Bir sonraki bağımsız döneme gönüllü yeniden katılım, model çağrısı maliyeti ve kapanış başarısı ne düzeyde?

<a id="dayanak"></a>
## 19 · Kararların dayanağı ve referanslar

Bu başlık geliştiricinin hangi fikri neden koruduğunu açıklar. Rakiplerin güncel kullanım sayısı, denetim kalitesi veya ticari başarısı hakkında çıkarım yapılmaz.

| Kaynak | Ürüne etkisi |
|---|---|
| [Monad Blitz Kayseri v2](https://luma.com/blitz-kayseri-dec-2026) | Bir günlük çalışan son kullanıcı demosu, ekip yapısı ve oylama |
| [Monad paralel yürütme](https://docs.monad.xyz/monad-arch/execution/parallel-execution) | Bağımsız kasalar ve ortak duruma yazmanın sınırlamaları |
| [Proofbook](https://github.com/ProofBook-App/proofbook) | Monad üzerinde agent kaydı, agent başına kasa, sınırlar ve performans ücreti için yakın örnek. “İlk agent kasası” iddiasından kaçın |
| [Sente](https://ignaciopastorsanchez.com/blog/sente-ai-trading-agents-on-monad) | Doğal dille strateji ve yetki sınırları, olaya bağlı çalışma, yayınlanan agentlar |
| [Copycat](https://copycat.cash/how-it-works) | Abonelik ve işlem kopyalama. RISKIN'de topluluk döneminin tek portföyü vardır |
| [BitMart Principal-Protected Copy Trading](https://www.bitmart.com/en-US/support/articles/38066301129243/40338596186267/43972596834715) | Lider teminatının piyasada öncülü var. Buradaki sınırlı oransal ödeme bütün kayıpları karşılamaz |
| [monaf](https://monaf.ai/launch) | Riskin farklı katılımcılar arasında paylaşılmasına örnek. İlk zararı ayrı katılımcı sınıfına yüklemek RISKIN'in seçtiği model değildir |
| [CHI 2024 · Stranger Danger?](https://www.andrew.cmu.edu/user/nicolasc/publications/Kawai-CHI24.pdf#page=1) | Kripto copy trading platformlarında varsayılan sıralamanın kullanıcı tercihlerine etkisi ve lider teşvikleri |
| [İlk zarar modeli üzerine çalışma](https://www.sciencedirect.com/science/article/pii/S0378426620301503) | Alternatif ücret ve teminat dengesi için arka plan |
| [ERC-7540](https://eips.ethereum.org/EIPS/eip-7540) · [ERC-4626](https://eips.ethereum.org/EIPS/eip-4626) | Gelecekte asenkron çekim ve kasa payları için referans. P0 bu standartlarla uyumluluk iddia etmez |
| [EIP-712](https://eips.ethereum.org/EIPS/eip-712) · [Solidity güvenlik notları](https://docs.soliditylang.org/en/latest/security-considerations.html) | İmzalı mesajlar, tekrar koruması, dış çağrılar ve zincir verisinin görünürlüğü |
| [OpenZeppelin ERC-20](https://docs.openzeppelin.com/contracts/5.x/api/token/erc20) · [OpenZeppelin yardımcıları](https://docs.openzeppelin.com/contracts/5.x/api/utils) | Güvenli token işlemleri, sayısal hesaplar ve yeniden giriş koruması. Bağımlılık sürümünü sabitle |
| [Resmî Gazete · 13 Mart 2025](https://www.resmigazete.gov.tr/eskiler/2025/03/20250313-6.htm) | Gerçek sermaye öncesi Türkiye'deki düzenlemeler için başlangıç kaynağı. Güncel değişiklikleri ayrıca incele |

**Konumlandırma.** RISKIN'in ürün tezi, kodsuz kişisel agent oluşturma ile kâr oranıyla en az eşleşen zarar payını, kapasiteye göre kilitlenen teminatı ve cüzdanın tüm geçmişini aynı kullanıcı yolunda birleştirmektir. Bir özelliğin dünyada ilk kez geliştirildiği, tüm manipülasyonun önlendiği, kaybın imkânsız olduğu veya agentın piyasanın üzerinde getiri sağlayacağı iddia edilmez.

<a id="talimat"></a>
## 20 · Repodaki geliştirme agentı için başlangıç talimatı

Aşağıdaki metin ilk geliştirme oturumuna doğrudan verilebilir.

> Önce repo kökündeki RISKIN.md dosyasının tamamını, mevcut proje yapısını ve geçerli repo talimatlarını oku. Bu belge ürün kararlarının kaynağıdır. Mevcut çalışmaları koru. İlk hedefin Monad Blitz Kayseri v2 için P0'ı uçtan uca çalıştırmaktır. P1 veya P2'ye başlamadan P0 kabul durumunu göster.
>
> Önce kısa bir mevcut durum özeti ve uygulama sırası çıkar. Ardından ekonomik örnekleri çalıştırılabilir testlere dönüştür. Yetki, zaman, teminat ve hak ediş kurallarını sözleşmede uygula. Yerel üç cüzdan senaryosundan sonra Studio, gerçek model kararı, worker ve web arayüzünü bağla. Kullanıcı anahtarını isteme. Gizli anahtarları istemciye taşıma. Testnet dışına çıkma. Gerçek para kullanma.
>
> Her aşamada değişen dosyaları, çalıştırılan testleri, somut sonuçları ve kalan riskleri bildir. Gerçek AI kararını, kontrollü fiyat senaryosunu ve geçmiş zincir kaydını ayırt et. Başarısız testi, temsili veriyi veya taslak özelliği canlı başarı gibi gösterme. Kurallar çelişirse fon güvenliğini ve kullanıcının açıkça onayladığı koşulları koru. Ekonomik davranışı değiştirecek kararları görünür kıl.
>
> Çalışmayı, kullanıcı baştan sona kendi agentını oluşturabildiğinde, ayrı bir teminatlı döneme başka bir cüzdan katılabildiğinde, sınır dışı emir reddedildiğinde ve kâr ile zarar örneklerinde katılımcılar doğru tutarı alabildiğinde doğrula. Tamamlanan iş, testnet bağlantıları, çalışmayan bölümler ve izlenecek demo sırasıyla teslim et.

---

**RISKIN · Autonomous Trading. Shared Responsibility.**

*Create. Trade. Share. · Built on Monad.*

## 21 · P0.5 — Sınırlı otomatik yürütme ve harici agent

Kendi agentını oluştur veya bağla. İşlem sınırlarını sözleşmede belirle. Stratejini topluluğa açarken teminat yatır. Bu bölüm önceki kontrollü P0 akışını korur ve ayrı bir piyasa seçeneği tanımlar. Yeni akış yerel Anvil üzerinde doğrulandı. Monad Testnet üzerinde şu an belgelenen kanıtlar v2'ye aittir.

### Yetki ve çalışma süresi

- v2 kasasının piyasası ve yürütücüsü sonradan değiştirilemez. Her emirde MetaMask istemi, worker'ın manuel imza modundan gelir. Mevcut kasada farklı bir imzacıya kendiliğinden yetki verilemez.
- Yeni piyasa için FactoryV3 ayrı dağıtılır. Kullanıcı yeni koşulları, token iznini, yatırımı ve başlatmayı kendi cüzdanında onaylar. Eski bakiye, imza veya haklar taşınmaz. Kişisel kasa ve her teminatlı dönem ayrı kalır. Ücret ve zarar paylaşımı formülleri korunur.
- Testnet'te operatör yalnız test MON gazı olan ayrı bir yürütücü kullanır. Worker, özel yerel imzalama servisine WORKER_SIGNER_URL üzerinden erişir. WORKER_ADDRESS fabrika ile eşleşmeli ve EXECUTION_OWNERS izin listesi tanımlanmalıdır. Bu liste worker katmanındadır. Sözleşme yetkisi tek başına modelin niyetini kanıtlamaz. İmzacı ele geçirilirse limitler içinde zararlı takaslar yapılabilir.
- Yürütücü varlık çekemez. Kasa yetkiyi, dönemi, emir sırasını, işlem ve günlük sınırları, izin verilen çifti, süreyi ve minimum çıktıyı denetler. Kullanıcı duraklatabilir veya yetkiyi kaldırabilir. İmza öncesi iş kaydı tutulur. Belirsiz gönderimler otomatik tekrarlanmaz. Makbuz ve kasa olayı eşleştirilir.
- Tarayıcı kapansa da API, tek worker, kalıcı SQLite, RPC, imzacı ve kullanılan model ya da harici süreç çalışmalıdır. SQLite karar geçmişi, erişim, iş takibi ve fiyat örneklerini saklar. Fon ve hak ediş kaynağı sözleşmedir. Sunucunun uyuması işlem döngüsünü durdurur.

### Piyasa ve kapanış

RISKIN_MARKET=amm seçimi ayrı dağıtım kaydı ve fabrika bazlı veri alanı kullanır. Harici DEX entegrasyonu henüz doğrulanmadı. RISKIN AMM v1 yalnız kayıtlı kasalara hizmet eden ortak sabit çarpım piyasasıdır. Fabrika yeni tUSDC (6 basamak) ve tMON (18 basamak) üretir. Semboller aynı olsa da v2 token adresleri farklıdır. tMON yerel MON değildir. İki varlığın da parasal değeri yoktur.

Başlangıç rezervi her varlıktan 1.000.000 birimdir. Likidite çekilemez. Takas ücreti %0,30'dur. Fiyat rezervlerden, gerçekleşebilir teklif işlem büyüklüğü ve ücretten gelir. Harici referans fiyat yoktur. İşlem girdisi ilgili rezervin %1'ini geçemez. İşlem sonrası fiyat 1–1,05 tUSDC/tMON aralığında kalır. Kasa en çok 9.000 tMON tutabilir. Sıfırdan farklı pozisyon en az 2 × 10¹² atomik tMON olmalıdır. Bu sınırlar fiyat manipülasyonunu tamamen engellemez. Diğer kasaların işlemleri ve test faucet'i sonuçları etkileyebilir. Güvenli satış mümkün olmazsa kapanış bekler. Kesin hak ediş ancak gerçekleşen kapanıştan sonra doğar.

### Karar kaynağı ve yayın

- Dahili agent onaylanan strateji, rezerv gözlemleri, pozisyon ve kalan bütçeyle yerel Apple modelinden veya açık rıza ile Gemini'den karar alır. BEKLE bir emir oluşturmaz. Kontrollü v2 fiyatı, AMM teklifi, model çıktısı ve zincirde gerçekleşen takas ayrı gösterilir.
- Harici algoritma veya harici AI kullanıcının ortamında çalışır. Sunucu kullanıcı kodu çalıştırmaz. Her kasa sahibi işlem, ağ, fabrika, kasa ve tek kullanımlık değere bağlı üç dakikalık mesajı imzalar. Yedi günlük erişim anahtarı bir kez gösterilir, sunucuda özeti tutulur. Yenileme ve iptal sahibin imzasını gerektirir. API iptali zincir yetkisini kaldırmaz.
- [Python örneği](examples/external-agent/README.md) durum bildirimi, güncel gözlem ve benzersiz istekle karar gönderimini gösterir. 90 saniyeyi aşan bildirim çevrimdışı sayılır. Her topluluk kasası ayrı bağlantı gerektirir.
- Keşif listesine yayın isteğe bağlıdır. Adres, isim ve zincir olayları zaten herkese açıktır. Özel strateji metni yayımlanmaz. Doğrulanabilen performans yalnız ilişkili zincir kayıtlarına dayanır. Harici programın kodu veya gerçekten AI kullandığı bu kayıtlarla kanıtlanamaz.

### P0.5 güncellemesi · FactoryV4

`RISKIN_MARKET=dex` ile ayrı fabrika ve Uniswap V2 Core çifti oluşturulur. V3 varsayımları yalnız o sürüm için geçerlidir. V4'te takas adaptörünü sadece kayıtlı kasalar kullanır. Çift herkese açıktır ve rezervleri başkaları da değiştirebilir. İlk likiditeyi RISKIN sağlar. Kilitli LP, fiyatı veya dönem kapanışını garanti etmez. Herkese açık katılım öncesinde [yayın koşulları](docs/submission.md#v4-release) incelenmelidir.

MON/USD göstergesi yalnızca bilgilendirme amaçlıdır. tMON/tUSDC fiyatı ve işlem çıktısı çiftin rezervlerinden hesaplanır. API ve worker operatörün Mac'inde çalışır. Açık kaynak kod deposu bu servislere erişim sağlamaz.
