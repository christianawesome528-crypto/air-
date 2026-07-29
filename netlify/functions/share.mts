import { getStore } from '@netlify/blobs'
import type { Config, Context } from '@netlify/functions'

const uploads = getStore('air-share-uploads')

type FileRecord = {
  id: string
  name: string
  size: number
  type: string
  createdAt: string
}

function safeDownloadName(name: string) {
  return name.replace(/[\r\n"\\/]/g, '_').slice(0, 180) || 'download'
}

export default async (request: Request, context: Context) => {
  const id = context.params.id
  if (!id || !/^[a-f0-9]{18}$/.test(id)) {
    return Response.json({ error: 'Invalid share link.' }, { status: 400 })
  }

  const record = await uploads.get(`shares/${id}.json`, { type: 'json' }) as FileRecord | null
  if (!record) {
    return Response.json({ error: 'This file is unavailable or the link has expired.' }, { status: 404 })
  }

  const path = new URL(request.url).pathname
  if (path.startsWith('/d/')) {
    const stream = await uploads.get(`files/${id}`, { type: 'stream' })
    if (!stream) {
      return Response.json({ error: 'File not found.' }, { status: 404 })
    }

    const filename = safeDownloadName(record.name)
    return new Response(stream, {
      headers: {
        'content-type': record.type,
        'content-length': String(record.size),
        'content-disposition': `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
        'cache-control': 'private, max-age=0, must-revalidate',
        'x-content-type-options': 'nosniff',
      },
    })
  }

  return Response.json({ file: record, downloadUrl: `/d/${id}` }, {
    headers: { 'cache-control': 'public, max-age=60' },
  })
}

export const config: Config = {
  path: ['/api/share/:id', '/d/:id'],
}
