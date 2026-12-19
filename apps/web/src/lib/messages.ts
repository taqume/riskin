// Only translate known API / protocol messages. Never rewrite a user's strategy or name.
import { rpcError } from '../../../../packages/chain/rpcError.ts'
import { language, t } from './i18n.ts'

const translations = new Map(
  Object.entries({
    'Chain or index unavailable. Retry.': 'Zincir verileri henüz alınamadı. Biraz bekleyip sayfayı yenile.',
    'What should the agent do?': 'Agent ne yapmalı?',
    'How much tUSDC will you deposit?': 'Kaç tUSDC yatıracaksın?',
    'Maximum per buy?': 'Tek alım sınırı ne olsun?',
    'Maximum tMON per sale?': 'Tek seferde en fazla kaç tMON satılabilir?',
    'Total daily buy budget?': 'Günlük alım bütçen ne kadar?',
    'How many trades per UTC day?': 'UTC gününde en fazla kaç işlem yapılsın?',
    'How often should it decide?': 'Ne sıklıkla karar versin?',
    'When should access expire?': 'Yetki ne zaman sona ersin?',
    'Maximum slippage?': 'En fazla ne kadar fiyat kaymasına izin verirsin?',
    'Only bounded tMON/tUSDC spot trades are supported':
      'Yalnızca sınırları belirlenmiş tMON/tUSDC spot işlemleri destekleniyor.',
    'Single buy exceeds daily budget': 'Tek alım günlük bütçeyi aşıyor.',
    'Name exceeds 32 bytes': 'Ad 32 baytı aşıyor.',
    'Capital exceeds scenario inventory': 'Sermaye senaryo bakiyesini aşıyor.',
    'Use up to six decimal places for tMON': 'tMON için en fazla altı ondalık basamak kullan.',
    'Single buy exceeds personal capital': 'Tek alım kişisel sermayeyi aşıyor.',
    'Limit exceeds goal. Edit the goal or lower this limit.':
      'Bu sınır hedefteki tutarı aşıyor. Hedefi düzenle veya sınırı düşür.',
    'Ambiguous amount. Use a decimal point and no grouping.':
      'Tutar belirsiz. Binlik ayırıcı kullanma ve ondalık kısmı noktayla ayır.',
    'Use a positive decimal amount': 'Pozitif bir ondalık tutar gir.',
    'Too many decimal places': 'Çok fazla ondalık basamak var.',
    'Invalid amount': 'Geçersiz tutar',
    'Connect an injected wallet to continue.': 'Devam etmek için bir tarayıcı cüzdanı bağla.',
    'Cannot reach RISKIN API': 'RISKIN servisine ulaşılamıyor.',
    'Failed to fetch': 'Bağlantı kurulamadı.',
    'Load failed': 'Yükleme başarısız.',
    'Unknown vault': 'Bilinmeyen kasa',
    'Insufficient tUSDC': 'tUSDC bakiyesi yetersiz.',
    'Approve tUSDC first': 'Önce tUSDC harcama izni ver.',
    'Insufficient tUSDC for planned deposit': 'Planlanan yatırım için tUSDC yetersiz.',
    'Transaction reverted': 'İşlem geri alındı.',
    'Wallet changed. Reconnect.': 'Cüzdan değişti. Yeniden bağlan.',
    'Signature rejected. No transaction sent.': 'İmza reddedildi. İşlem gönderilmedi.',
    'Receipt pending. Check transaction before retrying.':
      'Makbuz bekleniyor. Yeniden denemeden önce işlemi kontrol et.',
    'Transaction already pending': 'İşlem hâlâ bekliyor.',
    'Insufficient test gas': 'İşlem ücreti için yeterli test MON yok.',
    'Previous receipt recovered. Review updated balance before signing.':
      'Önceki makbuz bulundu. İmzalamadan önce bakiyeni kontrol et.',
    BUY: 'AL',
    SELL: 'SAT',
    WAIT: 'BEKLE',
    HOLD: 'TUT',
    REDUCE: 'AZALT',
    SKIP: 'ATLA',
    'Vault Created': 'Kasa açıldı',
    'Join Cancelled': 'Katılım iptal edildi',
    Joined: 'Yatırıldı',
    Withdrawn: 'Çekildi',
    Claimed: 'Ödendi',
    Status: 'Durum',
    'Leader Paid': 'Lidere ödeme',
    'Round Settled': 'Dönem kapandı',
    'Close Failed': 'Kapanış başarısız',
    Pending: 'Bekliyor',
    Skipped: 'Atlandı',
    Rejected: 'Reddedildi',
    Reverted: 'Geri alındı',
    Signing: 'İmzalanıyor',
    Uncertain: 'Belirsiz',
    'Historical on-chain record': 'Geçmiş zincir kaydı',
    'Manual signature declined or expired': 'İmza reddedildi veya onay süresi doldu',
    'Model request timed out': 'Model yanıtı zaman aşımına uğradı',
    'Checking data and model': 'Veri ve model kontrol ediliyor',
    'Policy check unavailable': 'Emir kuralları doğrulanamadı',
    CHECK:'Kontrol',
    'Recheck strategy limits before trading':'İşlemden önce strateji sınırlarını yeniden kontrol et',
    'Invalid model response':'Geçersiz model yanıtı',
    'Model quota reached': 'Model kotası doldu',
    'Model or observation unavailable': 'Model veya gözlem kullanılamıyor',
    'Entry fits the observed setup': 'Gözlem alım koşuluyla uyumlu',
    'Reduce exposure to the test asset': 'Test varlığındaki riski azalt',
    'Remaining budget limits exposure': 'Kalan bütçe riski sınırlıyor',
    'No qualifying signal': 'Uygun sinyal yok',
    'Insufficient confidence in this observation': 'Bu gözlemde güven yetersiz',
    'Model signal conflicts with action': 'Model sinyali eylemle çelişiyor',
    'Stale observation or changed authorization': 'Gözlem eski veya yetki değişti',
    'Simulation rejected by vault policy': 'Kasa kuralları simülasyonu reddetti',
    'Close failed. Retry settlement.': 'Kapanış başarısız. Tekrar dene.',
    FUNDING: 'Katılıma açık',
    ACTIVE: 'Aktif',
    PAUSED: 'Duraklatıldı',
    REVOKED: 'Yetki kaldırıldı',
    CANCELLED: 'İptal',
    SETTLEMENT_PENDING: 'Kapanış bekliyor',
    SETTLED: 'Kapandı',
  }),
)
export function message(text: string): string {
  if (language() === 'en') return text
  const known = translations.get(text)
  if (known) return known
  const prefix = 'Apple model · controlled price 1.00 · '
  if (text.startsWith(prefix))
    return 'Apple modeli · kontrollü fiyat 1,00 · ' + message(text.slice(prefix.length))
  if (text.startsWith('Check precision for ')) return 'Ondalık basamak sayısını kontrol et.'
  if (text.startsWith('Check conflicting or zero '))
    return 'Sıfır veya birbiriyle çelişen sınırları kontrol et.'
  return text
    .replace(
      /^Historical simulation at block (\d+) · LimitExceeded · max 400 tUSDC. Nothing sent\.$/,
      'Geçmiş simülasyon · Blok $1 · 400 tUSDC sınırı aşıldı. Emir gönderilmedi.',
    )
    .replace(/^Registered version /, 'Kayıtlı sürüm ')
    .replace(/^Controlled price · /, 'Kontrollü fiyat · ')
}

export function walletError(error: unknown): string {
  const { code, text, limited } = rpcError(error)
  const id = code === undefined ? '' : ' (' + code + ')'
  if (limited)
    return t(
      `RPC${id} request limit reached. Wait 15 seconds and check activity before retrying.`,
      `RPC${id} istek sınırına ulaşıldı. 15 saniye bekle ve tekrar denemeden önce işlem geçmişini kontrol et.`,
    )
  if (code === 4001 || /user rejected/i.test(text)) return 'User rejected'
  if (code === -32002)
    return t('Open your wallet to review the pending request.', 'Bekleyen isteği incelemek için cüzdanı aç.')
  if (/insufficient funds/i.test(text)) return 'Insufficient funds'
  if (/unauthorized/i.test(text)) return 'Unauthorized'
  if (/revert/i.test(text))
    return t('Contract rejected the action. Refresh the vault.', 'Sözleşme işlemi reddetti. Kasa durumunu yenile.') + id
  return t('Wallet RPC error', 'Cüzdan RPC hatası') + id +
    t('. Check the network and wallet activity.', '. Ağı ve cüzdan geçmişini kontrol et.')
}
