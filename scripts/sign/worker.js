const el = (id) => document.getElementById(id)
const info = (t) => {
  el('feedback').textContent = t
}
let wallet,
  expected,
  shown,
  busy = false
window.addEventListener('eip6963:announceProvider', (e) => {
  if (e.detail?.info?.rdns === 'io.metamask' && !wallet) wallet = e.detail.provider
})
window.dispatchEvent(new Event('eip6963:requestProvider'))
async function post(path, input = {}) {
  const r = await fetch('/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'error',
    body: JSON.stringify(input),
  })
  if (!r.ok) throw Error()
  return r.json()
}
async function valid() {
  if (!wallet || !expected) return false
  const accounts = await wallet.request({ method: 'eth_accounts' })
  return (
    accounts[0]?.toLowerCase() === expected.toLowerCase() &&
    Number(await wallet.request({ method: 'eth_chainId' })) === 10143
  )
}
async function refresh() {
  if (busy) return
  try {
    const { account, order, claimed } = await post('poll')
    if (busy) return
    expected = account
    const connected = await valid()
    if (busy) return
    shown = order
    el('account').textContent = account
    el('connect').hidden = connected
    el('summary').textContent = order
      ? [order.label, order.amount, order.minimum ? 'En az ' + order.minimum : ''].filter(Boolean).join(' · ')
      : '—'
    el('vault').textContent = order?.to || '—'
    el('deadline').textContent = order ? new Date(order.expires).toLocaleTimeString('tr-TR') : '—'
    el('sign').hidden = !connected || !order || claimed || order.expires <= Date.now() + 3000
    el('status').textContent = claimed
      ? 'İmza talebi açıldı. Tekrar imzalama.'
      : !order
        ? 'Bekleyen emir yok.'
        : order.expires <= Date.now() + 3000
          ? 'Onay süresi doldu.'
          : 'Yeni işlem talebi var. Kasa ve tutarı incele.'
  } catch {
    if (!busy) {
      shown = undefined
      el('sign').hidden = true
      el('status').textContent = 'Worker bağlantısı bekleniyor.'
    }
  }
}
el('connect').onclick = async () => {
  wallet ||= window.ethereum?.isMetaMask && !window.ethereum?.isBraveWallet ? window.ethereum : null
  try {
    await wallet.request({ method: 'eth_requestAccounts' })
    if (Number(await wallet.request({ method: 'eth_chainId' })) !== 10143)
      await wallet.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x279f' }] })
    info((await valid()) ? 'Worker hesabı bağlandı.' : 'MetaMask’ta yukarıdaki worker hesabını seç.')
  } catch {
    info('MetaMask bağlantısını ve ağı kontrol et.')
  }
  await refresh()
}
el('sign').onclick = async () => {
  if (!shown || busy) return
  busy = true
  el('sign').disabled = true
  const order = shown
  let reserved = false,
    sending = false,
    hash
  try {
    if (!(await valid())) throw Error()
    const tx = await post('take', { id: order.id })
    reserved = true
    if (
      tx.id !== order.id ||
      tx.from !== expected ||
      tx.data !== order.data ||
      tx.to !== order.to ||
      tx.expires <= Date.now() + 3000 ||
      !(await valid())
    )
      throw Error()
    sending = true
    hash = await wallet.request({
      method: 'eth_sendTransaction',
      params: [{ chainId: '0x279f', from: expected, to: tx.to, value: '0x0', data: tx.data }],
    })
    if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw Error()
    el('explorer').href = 'https://testnet.monadscan.com/tx/' + hash
    el('explorer').hidden = false
    for (let n = 0; n < 8; n++) {
      try {
        await post('sent', { id: order.id, hash })
        info('Gönderildi. Zincir onayını işlem geçmişinden kontrol et.')
        return
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 1200))
      }
    }
    throw Error()
  } catch (e) {
    if (reserved && (!sending || (!hash && e.code === 4001)))
      await post('decline', { id: order.id }).catch(() => {})
    info(
      sending && e.code !== 4001
        ? 'Durum belirsiz. Tekrar imzalama. MetaMask hareketlerini kontrol et.'
        : 'İşlem imzalanmadı.',
    )
  } finally {
    busy = false
    el('sign').disabled = false
    await refresh()
  }
}
refresh()
setInterval(refresh, 1800)
