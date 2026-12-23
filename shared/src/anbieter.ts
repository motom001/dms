/**
 * Name des Anbieters, von dem ein Benutzer kommt (Anmeldung über OpenID Connect, #241): bekannte Dienste mit ihrem Namen,
 * sonst der Rechnername aus der Adresse des Ausstellers.
 */
export function anbieterName(aussteller: string): string {
  let rechner: string;
  try {
    rechner = new URL(aussteller).host;
  } catch {
    return aussteller;
  }
  if (rechner === 'login.microsoftonline.com') return 'Microsoft Entra ID';
  if (rechner === 'accounts.google.com') return 'Google';
  return rechner;
}
