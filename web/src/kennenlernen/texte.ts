/** Setzt den Vornamen in einen Text des Pakets ein. */
export const mitNamen = (text: string, name: string, person?: string) =>
  text.replaceAll('{name}', name).replaceAll('{person}', person ?? name);
