// Read one order's status only. Never log customer data or order identifiers.
import { cashfree, validOrderId } from './api/_cashfree.ts'

const id = process.env.CASHFREE_DIAGNOSTIC_ORDER_ID
if (!validOrderId(id)) throw Error('Set CASHFREE_DIAGNOSTIC_ORDER_ID for the intended environment.')
const order = await cashfree('/orders/' + id)
console.log('Order status', order.order_status)
