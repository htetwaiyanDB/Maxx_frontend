/**
 * Storefront support contact — single source of truth.
 *
 * `VITE_SUPPORT_PHONE` is stored in E.164 (`+959974880709`). Viber needs the
 * digits only, `tel:` works with the E.164 form (leading `+`).
 */
export const SUPPORT_PHONE = import.meta.env.VITE_SUPPORT_PHONE || '+959974880709'

export const supportTelLink = `tel:${SUPPORT_PHONE}`
export const supportViberLink = `viber://chat?number=${SUPPORT_PHONE.replace('+', '')}`
