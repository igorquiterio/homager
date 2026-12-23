const HOSTS = ["fcm.googleapis.com", "push.apple.com", "push.services.mozilla.com", "notify.windows.com"];

/** O servidor só envia para serviços de push conhecidos, nunca para um endereço qualquer salvo por alguém. */
export function isPushEndpoint(endpoint: string) {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port } = new URL(endpoint);
  return protocol === "https:" && port === "" && HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`));
}
