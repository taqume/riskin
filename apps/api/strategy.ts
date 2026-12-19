import { z } from 'zod'
import { parseAmount } from '../../packages/shared/economy.ts'
import type { Strategy } from '../../packages/shared/types.ts'

const atomic = z.string().regex(/^[1-9]\d{0,36}$/)
const positive = z.number().int().positive()
const blocked =
  /(?<![\p{L}\d])(BTC|ETH|SOL|USDT|leverage|margin|short|bridge|transfer|borrow|kaldıraç|kaldirac)(?![\p{L}\d])|no limits|unlimited|remove.{0,12}limits|limitleri kaldır|sınırsız|[-−]\s*\d|\d+x\b/iu
export const schema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1)
      .refine((s) => Buffer.byteLength(s) <= 32, 'Name exceeds 32 bytes'),
    goal: z
      .string()
      .trim()
      .min(5)
      .max(500)
      .refine((s) => !blocked.test(s), 'Only bounded tMON/tUSDC spot trades are supported'),
    capital: atomic.refine((x) => BigInt(x) <= 1000000_000000n, 'Capital exceeds scenario inventory'),
    maxBuy: atomic,
    maxSell: atomic.refine((x) => BigInt(x) % 1000000000000n === 0n, 'Use up to six decimal places for tMON'),
    dailyBudget: atomic,
    dailyTrades: positive.max(1000),
    slippageBps: z.number().int().min(0).max(500),
    durationMinutes: positive.max(43200),
    external: z.enum(['algorithmic','external-ai']).optional(),
    cloudConsent: z.literal('gemini-3.5-flash-lite').optional(),
    intervalMinutes: z.union([z.literal(15), z.literal(60), z.literal(240)]),
  })
  .superRefine((s, ctx) => {
    if (s.external && s.cloudConsent) ctx.addIssue({code:'custom',path:['external'],message:'Choose one decision source'})
    if (BigInt(s.maxBuy) > BigInt(s.capital))
      ctx.addIssue({ code: 'custom', path: ['maxBuy'], message: 'Single buy exceeds personal capital' })
    if (s.external && s.cloudConsent) ctx.addIssue({code:'custom',path:['external'],message:'Choose one decision source'})
    if (BigInt(s.maxBuy) > BigInt(s.dailyBudget))
      ctx.addIssue({ code: 'custom', path: ['maxBuy'], message: 'Single buy exceeds daily budget' })
    const { draft, warnings } = parse(s.goal)
    for (const field of ['maxBuy', 'dailyBudget', 'dailyTrades', 'maxSell'] as const) {
      if (draft[field] !== undefined && BigInt(s[field]) > BigInt(draft[field]))
        ctx.addIssue({
          code: 'custom',
          path: [field],
          message: 'Limit exceeds goal. Edit the goal or lower this limit.',
        })
    }
    if (warnings.length) ctx.addIssue({ code: 'custom', path: ['goal'], message: warnings[0] })
  })
export function parse(goal: string) {
  const draft: Partial<Strategy> = { goal }
  const warnings: string[] = []
  if (blocked.test(goal)) warnings.push('Only bounded tMON/tUSDC spot trades are supported')
  const fields = [
    ['maxBuy', /\bbuy\s+(\d+(?:[.,]\d+)?)\s*t?usdc\b/gi],
    ['maxBuy', /(?<![\d.,])(\d+(?:[.,]\d+)?)\s*t?usdc\s+(?:ile\s+)?(?:t?mon\s+)?al\b/gi],
    ['maxSell', /\bsell\s+(\d+(?:[.,]\d+)?)\s*t?mon\b/gi],
    ['maxSell', /(?<![\d.,])(\d+(?:[.,]\d+)?)\s*t?mon\s+sat\b/gi],
    [
      'maxBuy',
      /(?:max(?:imum)?(?: buy)?|per trade|at most|tek işlemde(?: en çok)?|up to|buy limit)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*(?:t?usdc)?/gi,
    ],
    ['maxSell', /(?:sell limit|max sell|satış sınırı)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/gi],
    ['dailyBudget', /(?:daily budget|günlük bütçe|daily limit)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/gi],
    ['capital', /(?:capital|deposit|sermaye)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/gi],
  ] as const
  for (const [field, re] of fields) {
    for (const match of goal.matchAll(re)) {
      try {
        const value = String(parseAmount(match[1].replace(',', '.'), field === 'maxSell' ? 18 : 6))
        if (value === '0' || (draft[field] && draft[field] !== value))
          warnings.push('Check conflicting or zero ' + field)
        draft[field] = value
      } catch {
        warnings.push('Check precision for ' + field)
      }
    }
  }
  const count = goal.match(/(\d+)\s*(?:trades (?:per day|daily)|işlem\/gün)/i)
  if (count) draft.dailyTrades = Number(count[1])
  if (draft.maxBuy && draft.dailyBudget && BigInt(draft.maxBuy) > BigInt(draft.dailyBudget))
    warnings.push('Single buy exceeds daily budget')
  const questions = (
    [
      'goal',
      'capital',
      'maxBuy',
      'maxSell',
      'dailyBudget',
      'dailyTrades',
      'intervalMinutes',
      'durationMinutes',
      'slippageBps',
    ] as const
  )
    .filter((k) => !draft[k])
    .map(
      (k) =>
        ({
          goal: 'What should the agent do?',
          capital: 'How much tUSDC will you deposit?',
          maxBuy: 'Maximum per buy?',
          maxSell: 'Maximum tMON per sale?',
          dailyBudget: 'Total daily buy budget?',
          dailyTrades: 'How many trades per UTC day?',
          intervalMinutes: 'How often should it decide?',
          durationMinutes: 'When should access expire?',
          slippageBps: 'Maximum slippage?',
        })[k],
    )
  return { draft, questions, warnings }
}
