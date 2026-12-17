export interface StepDefinition {
  name: string
  display_name: string
  alwaysSelectable?: boolean
}

// The steps to successfully queue an autotune job
export const STEPS: StepDefinition[] = [
  { name: 'ns_instance', display_name: 'Nightscout instance' },
  { name: 'profile_details', display_name: 'Profile details' },
  { name: 'profile_conversion', display_name: 'Profile conversion' },
  { name: 'autotune_job_status', display_name: 'Autotune job status', alwaysSelectable: true },
  { name: 'gdpr_overview', display_name: 'My data', alwaysSelectable: true }
]

export function isStepAlwaysSelectable(index: number): boolean {
  return Boolean(STEPS[index]?.alwaysSelectable)
}

export function isStepCompleted(index: number, maxCompletedStep: number): boolean {
  return index <= maxCompletedStep
}

export function isStepButtonDisabled(index: number, maxCompletedStep: number): boolean {
  if (isStepAlwaysSelectable(index)) {
    return false
  }

  return index > maxCompletedStep + 1
}

export function getNextMaxCompletedStep(activeStep: number, maxCompletedStep: number): number {
  if (isStepAlwaysSelectable(activeStep)) {
    return maxCompletedStep
  }

  return Math.max(maxCompletedStep, activeStep)
}

export function getPreviousStep(activeStep: number, maxCompletedStep: number): number {
  for (let index = activeStep - 1; index >= 0; index--) {
    if (!isStepButtonDisabled(index, maxCompletedStep)) {
      return index
    }
  }

  return 0
}
