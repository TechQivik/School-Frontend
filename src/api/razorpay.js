// Razorpay Checkout (https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/).
// The order is made by our API; the browser only opens Razorpay's own payment window.
let loading = null
export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay)
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.async = true
    s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject(new Error('Could not load Razorpay.')))
    s.onerror = () => { loading = null; reject(new Error('Could not load Razorpay. Check your internet connection and try again.')) }
    document.body.appendChild(s)
  })
  return loading
}

/** Opens Razorpay with the checkout details from our API. Resolves with { razorpay_order_id, razorpay_payment_id, razorpay_signature }. */
export async function payWithCheckout(checkout, { color } = {}) {
  const Razorpay = await loadCheckout()
  return new Promise((resolve, reject) => {
    const rz = new Razorpay({
      ...checkout,
      theme: { color: color || '#2563eb' },
      handler: response => resolve(response),
      modal: { ondismiss: () => reject(Object.assign(new Error('Payment was cancelled.'), { cancelled: true })), confirm_close: true },
    })
    rz.on('payment.failed', r => reject(new Error(r?.error?.description || 'Payment failed. No money was taken – please try again.')))
    rz.open()
  })
}
