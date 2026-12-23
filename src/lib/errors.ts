const MESSAGES: Record<string, string> = {
  SEM_CASA: "Você não faz mais parte de uma casa. Atualize a página.",
  SOMENTE_ADMIN: "Só o admin da casa pode fazer isso.",
  CASA_CHEIA: "Esta casa já tem 3 pessoas. O admin precisa remover alguém para abrir vaga.",
  JA_TEM_CASA: "Você já participa de uma casa. Saia dela antes de entrar em outra.",
  CONVITE_INVALIDO: "Este convite expirou ou foi trocado. Peça um link novo ao admin.",
  ADMIN_NAO_SAI: "Passe o papel de admin para outra pessoa antes de sair.",
  PESSOA_NAO_ENCONTRADA: "Essa pessoa não está mais na casa.",
  PRODUTO_NAO_ENCONTRADO: "Este produto foi excluído por outra pessoa. Atualize a página.",
  QUANTIDADE_INVALIDA: "Confira as quantidades: elas precisam ser maiores que zero.",
  CODIGO_EM_USO: "Este código de barras já está em outro produto.",
  products_reposicao: "A quantidade ideal precisa ser maior que a mínima.",
};

export function errorMessage(error: { message: string }) {
  const key = Object.keys(MESSAGES).find((k) => error.message.includes(k));
  if (!key) console.error(error);
  return key ? MESSAGES[key] : "Não foi possível salvar. Tente de novo.";
}
