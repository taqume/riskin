import { z } from 'zod'
import { infer, modelInput, type Observation } from './model.ts'

export type Provider = {
  id: string
  decide: (goal: string, market: Observation) => Promise<string>
}

export const apple: Provider = { id: 'Apple Foundation Models', decide: infer }
export const geminiModels = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const
type GeminiModel = (typeof geminiModels)[number]

const response = z.object({
  candidates: z.tuple([
    z.object({
      finishReason: z.literal('STOP'),
      content: z.object({
        parts: z.tuple([
          z.object({ text: z.string().min(1).max(1024), thought: z.literal(false).optional() }),
        ]),
      }),
    }),
  ]),
})

const options = (...values: string[]) => ({ type: 'STRING', enum: values })
const generationConfig = {
  responseMimeType: 'application/json',
  responseSchema: {
    type: 'OBJECT',
    required: ['action', 'amount', 'signal'],
    properties: {
      action: options('BUY', 'SELL', 'REDUCE', 'WAIT', 'HOLD', 'SKIP'),
      amount: { type: 'STRING', description: 'Decimal size in token units. Zero for no order.' },
      signal: options('entry', 'exit', 'limitedBudget', 'noSignal', 'uncertainty'),
    },
  },
}

export function tradingProvider(consent: string | undefined, enabled: boolean, key?: string): Provider {
  if (consent === undefined) return apple
  if (consent !== 'gemini-3.5-flash-lite' || !enabled || !key) throw Error('Model unavailable')
  return geminiProbe(key, fetch, consent)
}

export function geminiProbe(
  key: string,
  request = fetch,
  geminiModel: GeminiModel = geminiModels[0],
): Provider {
  if (!geminiModels.includes(geminiModel)) throw Error('Unsupported probe model')
  if (!key.trim()) throw Error('Gemini key unavailable')
  return {
    id: geminiModel,
    async decide(goal, market) {
      const result = await request(
        'https://generativelanguage.googleapis.com/v1beta/models/' + geminiModel + ':generateContent',
        {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(25000),
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: {
              parts: [
                {
                  text: 'Simulate valueless test tokens. Choose one action from the strategy and recorded prices. BUY spends tUSDC, SELL and REDUCE spend tMON. Respect available funds and limits. Use entry for BUY, exit for SELL or REDUCE. WAIT if unsure.',
                },
              ],
            },
            contents: [{ role: 'user', parts: [{ text: modelInput(goal, market) }] }],
            generationConfig:
              geminiModel === 'gemini-3.8-flash'
                ? { ...generationConfig, thinkingConfig: { thinkingLevel: 'low' } }
                : generationConfig,
          }),
        },
      )
      if (!result.ok) throw Error('Gemini unavailable (HTTP ' + result.status + ')')
      return response.parse(await result.json()).candidates[0].content.parts[0].text
    },
  }
}
