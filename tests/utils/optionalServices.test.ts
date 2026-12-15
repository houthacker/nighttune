import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'

import { OptionalService } from '../../src/utils/constants.js'
import { isConfiguredEnvValue, isServiceEnabled, parseServiceUrl } from '../../src/utils/optionalServices.js'

const ORIGINAL_ENV = {
    NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT: process.env.NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT,
    NEXT_PUBLIC_CAPTCHA_BASE_URL: process.env.NEXT_PUBLIC_CAPTCHA_BASE_URL,
    NEXT_PUBLIC_CAPTCHA_SITEKEY: process.env.NEXT_PUBLIC_CAPTCHA_SITEKEY,
}

afterEach(() => {
    for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
        if (value === undefined) {
            delete process.env[key]
        } else {
            process.env[key] = value
        }
    }
})

test('isConfiguredEnvValue rejects unset, empty, false, and template placeholder values', () => {
    assert.equal(isConfiguredEnvValue(undefined), false)
    assert.equal(isConfiguredEnvValue(''), false)
    assert.equal(isConfiguredEnvValue('   '), false)
    assert.equal(isConfiguredEnvValue('false'), false)
    assert.equal(isConfiguredEnvValue('FALSE'), false)
    assert.equal(isConfiguredEnvValue(' False '), false)
    assert.equal(isConfiguredEnvValue('_NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT_'), false)
    assert.equal(isConfiguredEnvValue('_NEXT_PUBLIC_CAPTCHA_SITEKEY_'), false)
    assert.equal(isConfiguredEnvValue('f6ad2ded1f'), true)
})

test('parseServiceUrl accepts only valid HTTP(S) URLs', () => {
    assert.equal(parseServiceUrl(undefined), null)
    assert.equal(parseServiceUrl(''), null)
    assert.equal(parseServiceUrl('false'), null)
    assert.equal(parseServiceUrl('_NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT_'), null)
    assert.equal(parseServiceUrl('not-a-url'), null)
    assert.equal(parseServiceUrl('ftp://openobserve.nighttune.local/v1/logs'), null)

    const parsed = parseServiceUrl('https://openobserve.nighttune.local/v1/logs')
    assert.notEqual(parsed, null)
    assert.equal(parsed?.href, 'https://openobserve.nighttune.local/v1/logs')
})

test('DistributedTracing is disabled when endpoint is unset, false, placeholder, or invalid URL', () => {
    delete process.env.NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT
    assert.equal(isServiceEnabled(OptionalService.DistributedTracing), false)

    for (const value of ['', '   ', 'false', 'FALSE', '_NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT_', 'invalid-url']) {
        process.env.NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT = value
        assert.equal(
            isServiceEnabled(OptionalService.DistributedTracing),
            false,
            `Expected DistributedTracing to be disabled for value: ${JSON.stringify(value)}`
        )
    }
})

test('DistributedTracing is enabled when endpoint is a valid HTTP(S) URL', () => {
    process.env.NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT = 'https://openobserve.nighttune.local/v1/logs'
    assert.equal(isServiceEnabled(OptionalService.DistributedTracing), true)
})

test('Captcha requires a valid base URL and configured sitekey', () => {
    process.env.NEXT_PUBLIC_CAPTCHA_BASE_URL = '_NEXT_PUBLIC_CAPTCHA_BASE_URL_'
    process.env.NEXT_PUBLIC_CAPTCHA_SITEKEY = '_NEXT_PUBLIC_CAPTCHA_SITEKEY_'
    assert.equal(isServiceEnabled(OptionalService.Captcha), false)

    process.env.NEXT_PUBLIC_CAPTCHA_BASE_URL = 'false'
    process.env.NEXT_PUBLIC_CAPTCHA_SITEKEY = 'f6ad2ded1f'
    assert.equal(isServiceEnabled(OptionalService.Captcha), false)

    process.env.NEXT_PUBLIC_CAPTCHA_BASE_URL = 'https://captcha.nighttune.local'
    process.env.NEXT_PUBLIC_CAPTCHA_SITEKEY = 'false'
    assert.equal(isServiceEnabled(OptionalService.Captcha), false)

    process.env.NEXT_PUBLIC_CAPTCHA_BASE_URL = 'https://captcha.nighttune.local'
    process.env.NEXT_PUBLIC_CAPTCHA_SITEKEY = 'f6ad2ded1f'
    assert.equal(isServiceEnabled(OptionalService.Captcha), true)
})
