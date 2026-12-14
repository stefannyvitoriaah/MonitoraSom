export function mensagemDeErro(error: unknown, padrao: string): string {
  if (error instanceof TypeError) {
    return "Não foi possível conectar ao servidor. Verifique se o backend está rodando.";
  }
  return error instanceof Error && error.message ? error.message : padrao;
}
