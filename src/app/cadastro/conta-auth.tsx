// Conta e código do email (Supabase Auth no cliente). Devolvem o erro a mostrar, ou o resultado;
// o orquestrador só trata do estado e da navegação.
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { estadoEmail } from "./cadastro-actions";
import type { TipoUsuario } from "./wizard";

const limiteAtingido = (code?: string) =>
  code === "over_request_rate_limit" || code === "over_email_send_rate_limit";

const ERRO_JA_TEM_CONTA = (
  <>
    Este email já tem conta. Inicia sessão para continuar.{" "}
    <Link href="/login" className="font-semibold underline">
      Iniciar sessão
    </Link>
  </>
);

const SEM_LIGACAO = "Sem ligação. Tenta outra vez.";

const AVISO_JA_COMECADO =
  "Já tinhas começado com este email: enviámos um código novo. A senha é a que escolheste da primeira vez.";

const AVISO_JA_COMECADO_LIMITE =
  "Já tinhas começado com este email: usa o último código que te enviámos. A senha é a que escolheste da primeira vez.";

// Sucesso = { aviso } (texto a mostrar no ecrã do código, pode ser vazio).
export async function enviarCodigo(
  email: string,
  senha: string,
  tipo: TipoUsuario | null,
): Promise<{ erro: React.ReactNode } | { aviso: string }> {
  try {
    return await pedirCodigo(email, senha, tipo);
  } catch {
    return { erro: SEM_LIGACAO };
  }
}

async function pedirCodigo(
  email: string,
  senha: string,
  tipo: TipoUsuario | null,
): Promise<{ erro: React.ReactNode } | { aviso: string }> {
  const supabase = createClient();
  const situacao = await estadoEmail(email).catch(() => "livre" as const);
  if (situacao === "confirmado") return { erro: ERRO_JA_TEM_CONTA };
  if (situacao === "por_confirmar") {
    const { error } = await supabase.auth.resend({ type: "signup", email });
    // Limite de envios: o código anterior continua válido, por isso segue para o ecrã do código.
    if (error && !limiteAtingido(error.code)) return { erro: "Não foi possível enviar o código. Tenta novamente em instantes." };
    return { aviso: error ? AVISO_JA_COMECADO_LIMITE : AVISO_JA_COMECADO };
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: {
      emailRedirectTo: `${window.location.origin}/auth/callback`,
      data: { onboarding: true, tipo_cadastro: tipo },
    },
  });
  if (error) {
    return {
      erro:
        error.code === "weak_password"
          ? "Senha fraca. Usa 8+ caracteres, com maiúscula, minúscula e número."
          : "Erro ao enviar código. Tenta novamente.",
    };
  }
  // identities vazio = o email já existe e está confirmado
  if (!data.user || data.user.identities?.length === 0) return { erro: ERRO_JA_TEM_CONTA };
  return { aviso: "" };
}

// Devolvem a mensagem de erro, ou null se correu bem.
export async function verificarCodigo(email: string, token: string): Promise<string | null> {
  const { error } = await createClient()
    .auth.verifyOtp({ email, token, type: "email" })
    .catch(() => ({ error: { code: "sem_ligacao" } }));
  if (!error) return null;
  if (error.code === "sem_ligacao") return SEM_LIGACAO;
  return limiteAtingido(error.code)
    ? "Demasiadas tentativas. Espera um minuto antes de tentar novamente."
    : "Código incorreto ou expirado. Verifica o código no email ou pede um novo.";
}

export async function reenviarCodigo(email: string): Promise<string | null> {
  const { error } = await createClient()
    .auth.resend({ type: "signup", email })
    .catch(() => ({ error: { code: "sem_ligacao" } }));
  if (!error) return null;
  if (error.code === "sem_ligacao") return SEM_LIGACAO;
  return limiteAtingido(error.code)
    ? "Aguarda um pouco antes de pedir outro código."
    : "Não foi possível reenviar o código. Tenta novamente em instantes.";
}

// Tira o onboarding da sessão depois de concluir; false = falhou (o middleware ainda mandava para /cadastro).
export async function limparOnboarding(): Promise<boolean> {
  try {
    const { error } = await createClient().auth.updateUser({ data: { onboarding: null, tipo_cadastro: null } });
    return !error;
  } catch {
    return false;
  }
}
