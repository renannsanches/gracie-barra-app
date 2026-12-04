export function nifSemEspacos(nif: string): string {
  return nif.replace(/\s/g, "");
}

export function nifValido(nif: string): boolean {
  const digitos = nifSemEspacos(nif);
  if (!/^\d{9}$/.test(digitos)) return false;

  let soma = 0;
  for (let i = 0; i < 8; i++) soma += Number(digitos[i]) * (9 - i);
  const resto = soma % 11;
  return Number(digitos[8]) === (resto < 2 ? 0 : 11 - resto);
}
