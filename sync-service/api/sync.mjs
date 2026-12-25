import { createHash, timingSafeEqual } from 'node:crypto'
import { get, put, BlobPreconditionFailedError } from '@vercel/blob'

// One personal store. Neither the bearer credential nor the pairing code belongs in this deployment.
const maxBytes = 3_900_000
const privateBlob = { access: 'private' }
const hash = (input) => createHash('sha256').update(input).digest()

export default {
  async fetch(request) {
    const origin = request.headers.get('origin')
    const allowed = process.env.BOARDWISE_ORIGIN || 'https://ashabajasper.github.io'
    if (origin && origin !== allowed && origin !== 'null') return new Response(null, { status: 403 })
    const headers = {
      'Cache-Control': 'private, no-store',
      'Access-Control-Allow-Origin': origin || allowed,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '600',
      Vary: 'Origin',
    }
    const reply = (status, data = {}) => Response.json(data, { status, headers })
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return reply(405)
    const verifier = process.env.BOARDWISE_VERIFIER?.trim()
    if (!verifier || !/^[\da-f]{64}$/.test(verifier)) return reply(503)
    const token = /^Bearer ([\da-f]{64})$/.exec(request.headers.get('authorization') || '')?.[1]
    if (!token || !timingSafeEqual(hash(token), Buffer.from(verifier, 'hex'))) return reply(401)
    if (Number(request.headers.get('content-length')) > maxBytes + 512) return reply(413)
    const body = await request.json().catch(() => null)
    if (!body || typeof body.version !== 'string' || !/^[a-zA-Z0-9"_:-]{0,128}$/.test(body.version))
      return reply(400)
    const { op, version, data } = body
    // No paths or file names are supplied by the client.
    const path = 'learning/' + verifier + '.bin'
    try {
      if (op === 'read') {
        const file = await get(path, {
          ...privateBlob,
          useCache: false,
          ...(version && { ifNoneMatch: version }),
        })
        if (!file) return reply(200, { version: '' })
        const tag = file.blob.etag
        if (file.statusCode === 304) return reply(200, { version })
        return reply(200, { version: tag, data: await new Response(file.stream).text() })
      }
      if (op !== 'write' || typeof data !== 'string' || data.length < 40 || !/^[A-Za-z0-9+/]+=*$/.test(data))
        return reply(400)
      if (data.length > maxBytes) return reply(413)
      const result = await put(path, data, {
        ...privateBlob,
        addRandomSuffix: false,
        contentType: 'application/octet-stream',
        ...(version ? { allowOverwrite: true, ifMatch: version } : { allowOverwrite: false }),
      })
      return reply(200, { version: result.etag })
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || /already exists/i.test(error.message))
        return reply(409)
      return reply(503)
    }
  },
}
