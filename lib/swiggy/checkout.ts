// The payment lock lives in one Node process. Never offer checkout on a hosted deployment.
export function localCheckout(host: string | null) {
  return (
    process.env.ALLOW_REAL_ORDERS === "true" &&
    !process.env.VERCEL &&
    !!host &&
    /^localhost:\d+$/.test(host) &&
    process.env.SWIGGY_REDIRECT_URI ===
      "http://" + host + "/api/auth/swiggy/callback"
  );
}
