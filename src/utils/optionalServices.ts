import { OptionalService, getServiceEnvVars } from './constants'

const TEMPLATE_PLACEHOLDER_PATTERN = /^_NEXT_PUBLIC_[A-Z0-9_]+_$/

/**
 * Return whether the given environment variable value is configured (non-empty,
 * not an unreplaced build-time placeholder, and not explicitly set to "false").
 */
export function isConfiguredEnvValue(value: string | undefined): value is string {
    if (value === undefined) {
        return false
    }

    const trimmed = String(value).trim()
    if (trimmed.length === 0) {
        return false
    }

    if (trimmed.toLowerCase() === 'false') {
        return false
    }

    if (TEMPLATE_PLACEHOLDER_PATTERN.test(trimmed)) {
        return false
    }

    return true
}

/**
 * Parse an optional HTTP(S) URL environment variable, returning null when the
 * value is unset, disabled, an unreplaced placeholder, or not a valid HTTP(S) URL.
 */
export function parseServiceUrl(value: string | undefined): URL | null {
    if (!isConfiguredEnvValue(value)) {
        return null
    }

    try {
        const url = new URL(value.trim())
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            return null
        }
        return url
    } catch {
        return null
    }
}

/**
 * Return whether the given service has been enabled.
 */
export function isServiceEnabled(service: OptionalService): boolean {
    const vars = getServiceEnvVars(service)

    switch (service) {
        case OptionalService.DistributedTracing:
            return parseServiceUrl(vars[0]) !== null
        case OptionalService.Captcha:
            return parseServiceUrl(vars[0]) !== null && isConfiguredEnvValue(vars[1])
        default:
            return vars.every((v) => isConfiguredEnvValue(v))
    }
}