import { NextResponse } from 'next/server'
import { NextRequest } from 'next/server'
import { OptionalService } from './src/utils/constants'
import { isServiceEnabled, parseServiceUrl } from './src/utils/optionalServices'

export async function proxy(request: NextRequest) {

    // Do not proxy /log-proxy if distributed tracing has been disabled
    if (request.nextUrl.pathname === '/log-proxy' && isServiceEnabled(OptionalService.DistributedTracing)) {
        const rewriteUrl = parseServiceUrl(process.env.NEXT_PUBLIC_OTEL_EXPORTER_OTLP_LOGS_ENDPOINT)
        if (rewriteUrl) {
            return NextResponse.rewrite(rewriteUrl)
        }
    }

    return NextResponse.next()
}