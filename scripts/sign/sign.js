const el = (id) => document.getElementById(id)
const statusText = (text) => {
  el('status').textContent = text
}
const chainId = '0x279f'
let wallet,
  plan,
  busy = false
const wallets = new Map()
window.addEventListener('eip6963:announceProvider', (e) => {
  if (e.detail?.info?.rdns === 'io.metamask') wallets.set('metamask', e.detail.provider)
})
window.dispatchEvent(new Event('eip6963:requestProvider'))

async function post(url, body = {}) {
  const r = await fetch('/' + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    redirect: 'error',
  })
  if (!r.ok) throw Error('request')
  return r.json()
}
function link(hash) {
  if (!/^0x[a-f0-9]{64}$/i.test(hash)) return
  el('explorer').href = 'https://testnet.monadscan.com/tx/' + hash
  el('explorer').hidden = false
}
function done(m) {
  for (const id of ['sign', 'recovery', 'connect']) el(id).hidden = true
  el('worker').textContent = m.executor
  el('from').textContent = m.from || plan?.from || 'Zincirde doğrulandı'
  statusText('Dağıtım doğrulandı. Factory adresi ' + m.factory)
  link(m.hash)
}
function recover(hash) {
  el('sign').hidden = el('connect').hidden = true
  el('recovery').hidden = false
  el('hash').value = hash || ''
  statusText(
    'Gönderim beklemede. Tekrar imzalama. MetaMask hareketlerindeki işlem koduyla makbuzu kontrol et.',
  )
  link(hash)
}
async function verify(hash) {
  if (!/^0x[a-f0-9]{64}$/i.test(hash)) return statusText('Geçerli bir işlem kodu gir.')
  el('check').disabled = true
  statusText('Dağıtım ve makbuz zincirden doğrulanıyor…')
  try {
    for (let i = 0; i < 15; i++) {
      try {
        const result = await post('verify', { hash })
        if (result.done) return done(result.done)
      } catch {
        /* transaction may not be indexed yet */
      }
      await new Promise((resolve) => setTimeout(resolve, 2000))
    }
    statusText('Makbuz henüz doğrulanamadı. Kodu ve işlem durumunu kontrol et. Yeniden imzalama.')
  } finally {
    el('check').disabled = false
  }
}
el('check').onclick = () => verify(el('hash').value.trim())
async function valid() {
  const [from] = await wallet.request({ method: 'eth_accounts' })
  return (
    from?.toLowerCase() === plan.from.toLowerCase() &&
    Number(await wallet.request({ method: 'eth_chainId' })) === 10143
  )
}
el('connect').onclick = async () => {
  wallet =
    wallets.get('metamask') ||
    (window.ethereum?.isMetaMask && !window.ethereum?.isBraveWallet ? window.ethereum : null)
  if (!wallet)
    return statusText(
      'MetaMask bulunamadı. Bu sayfayı MetaMask eklentisinin açık olduğu tarayıcı profilinde aç.',
    )
  el('connect').disabled = true
  try {
    await wallet.request({ method: 'eth_requestAccounts' })
    if (Number(await wallet.request({ method: 'eth_chainId' })) !== 10143)
      await wallet.request({ method: 'wallet_switchEthereumChain', params: [{ chainId }] })
    if (!(await valid()))
      return statusText(
        'MetaMask’ta yukarıdaki dağıtıcı hesabını ve Monad Testnet ağını seçip tekrar bağlan.',
      )
    el('sign').hidden = false
    el('connect').hidden = true
    statusText('Dağıtıcı ve Monad Testnet doğrulandı. Worker adresini karşılaştır.')
  } catch (e) {
    statusText(
      e.code === 4902
        ? 'MetaMask’a Monad Testnet (10143) ağını ekleyip yeniden bağlan.'
        : 'Bağlantı tamamlanmadı. Hesabı ve ağı kontrol et.',
    )
  } finally {
    el('connect').disabled = false
  }
}
el('agree').onchange = () => {
  el('send').disabled = busy || !el('agree').checked
}
el('send').onclick = async () => {
  if (busy || !el('agree').checked) return
  busy = el('send').disabled = true
  el('agree').disabled = true
  let reserved = false,
    hash
  try {
    if (!(await valid())) throw Error()
    const result = await post('reserve', {
      digest: plan.digest,
      nonce: plan.quote.nonce,
      cost: plan.quote.cost,
    })
    if (result.done) return done(result.done)
    reserved = true
    if (!(await valid())) {
      await post('cancel', { digest: plan.digest })
      return location.reload()
    }
    statusText('MetaMask’ta ağı, 0 MON transferini ve tahmini ücreti kontrol et.')
    hash = await wallet.request({
      method: 'eth_sendTransaction',
      params: [{ chainId, from: plan.from, value: '0x0', data: result.data }],
    })
    recover(hash)
    await verify(hash)
  } catch (e) {
    if (reserved && !hash && e.code === 4001) {
      await post('cancel', { digest: plan.digest }).catch(() => {})
      return location.reload()
    }
    if (reserved) return recover(hash)
    statusText('İşlem başlatılamadı. Hesap, ağ veya ücret değişmiş olabilir. Sayfayı yenile.')
  }
}
async function init() {
  plan = await post('state')
  if (plan.done) return done(plan.done)
  el('from').textContent = plan.from
  el('worker').textContent = plan.executor
  if (plan.pending) {
    recover(plan.pending.hash)
    if (plan.pending.hash) await verify(plan.pending.hash)
    return
  }
  el('cost').textContent = plan.quote.cost + ' test MON'
  el('connect').hidden = false
  statusText('Dağıtıcı hesabını bağla. Bağlantı sırasında işlem gönderilmez.')
}
init().catch(() => statusText('Kontrol tamamlanamadı. Ağı, bakiyeleri ve bekleyen işlemleri kontrol et.'))
