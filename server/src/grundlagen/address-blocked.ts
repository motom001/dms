import { AddressBlocked } from '@basis-app/packages/addresses';

/**
 * The address check comes from basis-app (#2444) and words its error in English. Where a person or the log reads it,
 * the message stays as Ablago has always worded it. Every other error passes through unchanged.
 */
export const blockedMessage = (host: string) => `Adresse von ${host} nicht erlaubt (SSRF-Schutz)`;

export const readableError = (e: Error): Error => (e instanceof AddressBlocked ? new Error(blockedMessage(e.host), { cause: e }) : e);
