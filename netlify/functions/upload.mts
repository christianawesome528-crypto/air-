import { getStore } from '@netlify/blobs'
import { getUser } from '@netlify/identity'
import type { Config, Context } from '@netlify/functions'

const MAX_FILE_SIZE = 4_500_000
const uploads = getStore({ name: 'air-share-uploads', consistency: 'strong' })

type FileRecord = {
  id: string
  name: string
  size: number
  type: string
  createdAt: string
}

export default async (request: Request, context: Context) => {
  if (request.method !== 'POST') {
    return Response.json({ error: 'Method not allowed.' }, { status: 405 })
  }

  const user = await getUser()
  if (!user) {
    return Response.json({ error: 'Create an account or sign in before uploading.' }, { status: 401 })
  }

  try {
    const form = await request.formData()
    const file = form.get('file')

    if (!(file instanceof File)) {
      return Response.json({ error: 'Choose a file to upload.' }, { status: 400 })
    }

    if (file.size === 0) {
      return Response.json({ error: 'The selected file is empty.' }, { status: 400 })
    }

    if (file.size > MAX_FILE_SIZE) {
      return Response.json({ error: 'Files must be 4.5 MB or smaller.' }, { status: 413 })
    }

    const id = crypto.randomUUID().replaceAll('-', '').slice(0, 18)
    const createdAt = new Date().toISOString()
    const record: FileRecord = {
      id,
      name: file.name.slice(0, 180) || 'download',
      size: file.size,
      type: file.type || 'application/octet-stream',
      createdAt,
    }

    await Promise.all([
      uploads.set(`files/${id}`, file),
      uploads.setJSON(`shares/${id}.json`, record),
      uploads.setJSON(`owners/${user.id}/${createdAt}-${id}.json`, record),
    ])

    const shareUrl = `${new URL(request.url).origin}/s/${id}`
    return Response.json({ file: record, shareUrl }, { status: 201 })
  } catch {
    return Response.json({ error: 'Upload failed. Please try again.' }, { status: 500 })
  }
}

export const config: Config = {
  path: '/api/upload',
}
