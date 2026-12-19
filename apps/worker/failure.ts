import type { Activity } from '../../packages/shared/types.ts'

export function failedActivity(activity: Activity, stage: string, err: unknown): Activity {
  // Signing may have broadcast even when the signer never returned a hash.
  if (activity.status === 'Signing' || activity.status === 'Submitted')
    return { ...activity, status: 'Uncertain' }
  if (
    stage === 'Simulation rejected by vault policy' &&
    !(
      err instanceof Error &&
      /revert|LimitExceeded|WrongState|Unauthorized|InvalidNonce|SlippageExceeded|StaleQuote/i.test(
        err.message,
      )
    )
  ) {
    return {
      ...activity,
      policy: 'unavailable',
      status: 'Skipped',
      rejection: 'Policy check unavailable',
    }
  }
  if (activity.source === 'AI'||activity.source==='External')
    return {
      ...activity,
      status: 'Rejected',
      policy: 'rejected',
      rejection: stage,
    }
  else
    return {
      ...activity,
      status: 'Skipped',
      reason: stage,
      policy: 'unavailable',
    }
}
