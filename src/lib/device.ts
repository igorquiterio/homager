import { dropPushSubscription } from "@/app/actions";

/** Ao sair da conta, este aparelho deixa de receber os avisos da casa. */
export async function dropDevice() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    const subscription = await registration?.pushManager?.getSubscription();
    if (!subscription) return;
    await dropPushSubscription(subscription.endpoint);
    await subscription.unsubscribe();
  } catch (error) {
    console.error(error);
  }
}
