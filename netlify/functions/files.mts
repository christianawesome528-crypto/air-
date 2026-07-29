import { getStore } from '@netlify/blobs'
import { getUser } from '@netlify/identity'
import type { Config, Context } from '@netlify/functions'

const uploads = getStore('air-share-uploads')

type FileRecord = {
  id: string
  name: string
  size: number
  type: string
  createdAt: string
}

export default async (_request: Request, _context: Context) => {
  const user = await getUser()
  if (!user) {
    return Response.json({ error: 'Unauthorized.' }, { status: 401 })
  }

  try {
    const { blobs } = await uploads.list({ prefix: `owners/${user.id}/` })
    const recent = blobs.sort((a, b) => b.key.localeCompare(a.key)).slice(0, 8)
    const files = (await Promise.all(recent.map(({ key }) => uploads.get(key, { type: 'json' })))).filter(Boolean) as FileRecord[]

    return Response.json({ files }, { headers: { 'cache-control': 'no-store' } })
  } catch {
    return Response.json({ error: 'Could not load your files.' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/files',
}
