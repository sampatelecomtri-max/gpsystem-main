import { NextResponse } from 'next/server'
import { uploadToCloudinary } from '@/app/lib/cloudinary'
import { db } from '@/lib/db'
import { getActiveGpProfileId, withGpScope } from '@/lib/gp-context'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { fileName, fileType, base64, warishId, digitallySigned } = body
    const gpProfileId = await getActiveGpProfileId(body?.gpProfileId)

    if (!fileName || !fileType || !base64 || !warishId) {
      return NextResponse.json({ error: 'Missing fields' }, { status: 400 })
    }

    const existingApp = await db.warishApplication.findFirst({
      where: withGpScope({ id: warishId }, gpProfileId),
      select: { id: true, gpProfileId: true },
    })

    if (!existingApp) {
      return NextResponse.json({ error: 'Warish application not found' }, { status: 404 })
    }

    const resolvedGpId = existingApp.gpProfileId || gpProfileId

    const { url, public_id } = await uploadToCloudinary(base64, 'warish_certificates')

    await db.warishDocument.create({
      data: {
        warishId,
        documentType: 'WarishCertificate',
        cloudinaryUrl: url,
        cloudinaryPublicId: public_id,
        verified: true,
        digitallySigned: digitallySigned || false,
        ...(resolvedGpId ? { gpProfileId: resolvedGpId } : {}),
      },
    })

    if (digitallySigned) {
      await db.warishApplication.update({
        where: { id: warishId },
        data: { digitallySigned: true },
      })
    }

    return NextResponse.json({ success: true, url })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 })
  }
}

