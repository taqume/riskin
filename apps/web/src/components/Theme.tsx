import { useState, useEffect } from 'react'
import { Sun, Moon, Monitor } from 'lucide-react'
import { t } from '../lib/i18n.ts'

export function Theme() {
  const [mode, setMode] = useState(document.documentElement.dataset.preference || 'system')
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const theme = mode === 'system' ? (media.matches ? 'light' : 'dark') : mode
      document.documentElement.dataset.theme = theme
      document.documentElement.dataset.preference = mode
      document
        .querySelector('meta[name=theme-color]')
        ?.setAttribute('content', theme === 'light' ? '#f7f8fc' : '#0c0c11')
    }
    apply()
    try {
      localStorage.setItem('riskin.theme', mode)
    } catch {
      /* Session only */
    }
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [mode])
  const Icon = mode === 'system' ? Monitor : mode === 'light' ? Sun : Moon
  return (
    <label className="theme-picker" title={t('Appearance', 'Görünüm')}>
      <Icon size={18} aria-hidden />
      <select aria-label={t('Theme', 'Tema')} value={mode} onChange={(e) => setMode(e.target.value)}>
        <option value="system">{t('System', 'Sistem')}</option>
        <option value="dark">{t('Dark', 'Koyu')}</option>
        <option value="light">{t('Light', 'Açık')}</option>
      </select>
    </label>
  )
}

export function Wordmark() {
  return (
    <span className="wordmark">
      <img className="word-dark" src="/riskin-header.svg" alt="RISKIN" width={112} height={22} />
      <img className="word-light" src="/riskin-header-on-light.svg" alt="RISKIN" width={112} height={22} />
    </span>
  )
}
