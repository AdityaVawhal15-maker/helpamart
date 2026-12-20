import type { VercelRequest, VercelResponse } from '@vercel/node'
import { authorize } from './_auth.js'
import { sandboxPaymentsAllowed, cashfree, validOrderId } from './_cashfree.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end()
  if (!sandboxPaymentsAllowed()) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(503).json({ error: 'Payments are unavailable. If you already paid, contact support before retrying.' })
  }
  if (!await authorize(req, res, true)) return
  const id = req.body?.orderId
  if (!validOrderId(id)) return res.status(400).end()
  try {
    const order = await cashfree('/orders/' + id)
    return res.json({ status: order.order_status })
  } catch {
    return res.status(503).json({ error: 'Payment lookup unavailable.' })
  }
}
