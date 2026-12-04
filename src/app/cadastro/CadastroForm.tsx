"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { concluirCadastro } from "./cadastro-actions";
import { definirSenha, enviarCodigo, limparOnboarding, reenviarCodigo, verificarCodigo } from "./conta-auth";
import {
  ESTADO_VAZIO,
  categoriasDosFilhos,
  errosPasso,
  filhoPorPreencher,
  filhoVazio,
  passoAposRemoverFilho,
  passoExistente,
  paraConcluir,
  paraInscricaoDeFilho,
  passoPermitido,
  passosPara,
  passosPorPreencher,
  progresso,
  resultadoVerificarCodigo,
  temFilhos,
  type EstadoWizard,
  type Filho as FilhoT,
  type PassoId,
  type TipoUsuario,
} from "./wizard";
import {
  apagarRascunho,
  guardarRascunho,
  lerRascunho,
  marcarSenhaDefinida,
  passoInicial,
  senhaDefinidaNeste,
} from "./rascunho";
import { Shell } from "./ui";
import { Welcome } from "./passos/Welcome";
import { QuemTreina } from "./passos/QuemTreina";
import { Conta } from "./passos/Conta";
import { Codigo } from "./passos/Codigo";
import { Dados } from "./passos/Dados";
import { Faixa } from "./passos/Faixa";
import { Filho } from "./passos/Filho";
import { Contrato } from "./passos/Contrato";
import { Rever } from "./passos/Rever";
import { Pronto } from "./passos/Pronto";

// ─── Orquestrador ────────────────────────────────────────────

const TIPOS: TipoUsuario[] = ["aluno", "responsavel", "aluno_responsavel"];

// localStorage pode lançar (modo privado, dados bloqueados): o rascunho é só conveniência.
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// Quem inscreve filhos tem sempre pelo menos um filho para preencher.
const comFilho = (filhos: FilhoT[], tipo: TipoUsuario | null) =>
  temFilhos(tipo) && filhos.length === 0 ? [filhoVazio()] : filhos;

export function CadastroForm() {
  const router = useRouter();
  const [passo, setPasso] = useState<PassoId | null>(null); // null até ler a sessão e o rascunho
  const [estado, setEstado] = useState<EstadoWizard>(ESTADO_VAZIO);
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [temSessao, setTemSessao] = useState(false);
  const [aguardaCodigo, setAguardaCodigo] = useState(false);
  // Índice no histórico do Rever que abriu um "Editar": o botão principal volta lá (history.go).
  const [reverIdx, setReverIdx] = useState<number | null>(null);
  const aEditar = reverIdx !== null;
  const [onboardingPendente, setOnboardingPendente] = useState(false);
  const [concluido, setConcluido] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<React.ReactNode>("");
  const [aviso, setAviso] = useState("");
  const [countdown, setCountdown] = useState(0);

  const mudar = useCallback((patch: Partial<EstadoWizard>) => setEstado((s) => ({ ...s, ...patch })), []);

  // Arranque: sessão em onboarding + rascunho do dispositivo decidem o primeiro ecrã.
  useEffect(() => {
    let vivo = true;
    (async () => {
      // Falha a ler a sessão = sem sessão (senão ficava o ecrã escuro vazio para sempre).
      const user = await createClient()
        .auth.getUser()
        .then((r) => r.data.user, () => null);
      const meta = user?.user_metadata;
      const s = storage();
      const email = user?.email ?? "";
      const tipoMeta = TIPOS.includes(meta?.tipo_cadastro) ? (meta?.tipo_cadastro as TipoUsuario) : null;
      // A prova de que a senha desta pessoa está na conta é a marca deste dispositivo, não o user_metadata.
      const sessao =
        user && meta?.onboarding === true
          ? { email, tipo: tipoMeta, senhaDefinida: senhaDefinidaNeste(s, email) }
          : null;
      const inicio = passoInicial({ sessao, rascunho: s ? lerRascunho(s) : null });
      if (!vivo) return;
      // passoInicial pode devolver ESTADO_VAZIO por referência: copiar antes de usar.
      const e = inicio.estado;
      const filhos = comFilho(categoriasDosFilhos(e.filhos, new Date()), e.tipo);
      const p = passoExistente(inicio.passo, e.tipo, filhos.length);
      setEstado({ ...e, filhos });
      setTemSessao(!!sessao);
      // Com sessão, "codigo" = senha por definir neste dispositivo (passoInicial): continua a aguardar.
      setAguardaCodigo(p === "codigo");
      setPasso(p);
      window.history.replaceState({ passo: p, idx: 0 }, "");
    })();
    return () => {
      vivo = false;
    };
  }, []);

  // Rascunho a cada mudança (sem a senha: guardarRascunho só grava as chaves de EstadoWizard).
  useEffect(() => {
    if (!passo || concluido) return;
    const s = storage();
    if (s) guardarRascunho(s, { versao: 1, passo, aguardaCodigo, estado });
  }, [passo, aguardaCodigo, estado, concluido]);

  // Voltar do browser/Android: recua um ecrã, nunca para conta/código com sessão,
  // nem para um filho já removido.
  const { tipo } = estado;
  const nFilhos = estado.filhos.length;
  useEffect(() => {
    function onPop(e: PopStateEvent) {
      const p = passoExistente(
        passoPermitido((e.state?.passo as PassoId | undefined) ?? "boas_vindas", temSessao, aguardaCodigo),
        tipo,
        nFilhos,
      );
      setErro("");
      setAviso("");
      setAguardaCodigo(p === "codigo");
      if (p === "rever") setReverIdx(null);
      setPasso(p);
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [temSessao, aguardaCodigo, tipo, nFilhos]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const passos = passosPara(estado.tipo, estado.filhos.length);

  function irPara(id: PassoId, substituir = false) {
    setErro("");
    setAviso("");
    if (id === "rever") setReverIdx(null);
    setPasso(id);
    const idx = (window.history.state?.idx ?? 0) + (substituir ? 0 : 1);
    if (substituir) window.history.replaceState({ passo: id, idx }, "");
    else window.history.pushState({ passo: id, idx }, "");
  }

  function anterior(p: PassoId): PassoId | null {
    if (p === "boas_vindas" || (temSessao && aguardaCodigo)) return null; // senha por definir: sem voltar
    if (p === "quem") return temSessao ? null : "boas_vindas";
    const i = passos.indexOf(p);
    return i <= 0 ? "quem" : passoPermitido(passos[i - 1], temSessao, aguardaCodigo);
  }

  // Seta da UI: history.back() quando há uma entrada nossa antes; senão substitui pela anterior.
  function voltar() {
    const a = passo && anterior(passo);
    if (!a) return;
    if ((window.history.state?.idx ?? 0) > 0) window.history.back();
    else irPara(a, true);
  }

  // Do "quem" o seguinte é sempre "conta", mesmo com o tipo acabado de escolher ainda por aplicar.
  function avancar() {
    if (!passo) return;
    if (reverIdx !== null) {
      // Volta à entrada do Rever em vez de empilhar outra: o voltar do Rever vai ao contrato.
      const atras = (window.history.state?.idx ?? 0) - reverIdx;
      return atras > 0 ? window.history.go(-atras) : irPara("rever");
    }
    let prox = passos[passos.indexOf(passo) + 1];
    if (temSessao && (prox === "conta" || prox === "codigo")) prox = "dados";
    if (prox) irPara(prox);
  }

  // Corre um pedido com o spinner ligado; o erro do ecrã anterior sai.
  async function comLoading<T>(pedido: () => Promise<T>): Promise<T> {
    setErro("");
    setLoading(true);
    try {
      return await pedido();
    } finally {
      setLoading(false);
    }
  }

  async function handleEnviarCodigo() {
    if (Object.keys(errosPasso("conta", estado, { senha, confirmar })).length > 0) return;
    const email = estado.email.trim().toLowerCase();
    const r = await comLoading(() => enviarCodigo(email, senha, estado.tipo));
    if ("erro" in r) return setErro(r.erro);
    mudar({ email });
    setAguardaCodigo(true);
    irPara("codigo");
    setAviso(r.aviso);
    setCountdown(60);
  }

  // O código só confirma o email; a conta pode ter sido criada por outra pessoa, com outra senha.
  // Só se avança com a senha desta pessoa na conta (aguardaCodigo fica true até lá, também no rascunho).
  async function handleVerificar(code: string) {
    if (Object.keys(errosPasso("codigo", estado, { senha, confirmar })).length > 0) return;
    const verificacao = resultadoVerificarCodigo(
      await comLoading(() => verificarCodigo(estado.email.trim().toLowerCase(), code)),
    );
    if ("erro" in verificacao) return setErro(verificacao.erro);
    // O histórico pode ter mudado durante o pedido. A senha continua obrigatória.
    setTemSessao(verificacao.temSessao);
    setAguardaCodigo(verificacao.aguardaCodigo);
    irPara(verificacao.passo, true);
    await handleDefinirSenha();
  }

  async function handleDefinirSenha() {
    if (Object.keys(errosPasso("codigo", estado, { senha, confirmar })).length > 0) return;
    const e = await comLoading(() => definirSenha(senha));
    if (e) return setErro(e);
    const s = storage();
    if (s) marcarSenhaDefinida(s, estado.email); // a única escrita da marca
    setAguardaCodigo(false);
    irPara(estado.tipo ? "dados" : "quem");
  }

  // Saída de quem fica preso na senha (updateUser sempre a falhar): sessão, rascunho e marca fora.
  async function handleSairERecomecar() {
    const { error } = await comLoading(() => createClient().auth.signOut().catch(() => ({ error: true })));
    if (error) return setErro("Não foi possível sair. Verifica a ligação e tenta outra vez.");
    const s = storage();
    if (s) apagarRascunho(s); // e a marca da senha
    window.location.assign("/cadastro");
  }

  async function handleReenviar() {
    const e = await comLoading(() => reenviarCodigo(estado.email.trim().toLowerCase()));
    if (e) setErro(e);
    else setCountdown(60);
  }

  async function handleConcluir() {
    const hoje = new Date();
    const estadoActual = { ...estado, filhos: categoriasDosFilhos(estado.filhos, hoje) };
    const semLigacao = { ok: false, erro: "Não foi possível concluir. Verifica a ligação e tenta novamente." };
    const result = await comLoading(() => concluirCadastro(paraConcluir(estadoActual, hoje)).catch(() => semLigacao));
    if (!result.ok) return setErro(result.erro ?? "Erro ao concluir registo.");
    // A inscrição já está gravada: se tirar o onboarding falhar, o Pronto tenta outra vez antes de entrar
    // (submeter de novo duplicava os filhos).
    setOnboardingPendente(!(await limparOnboarding()));
    const s = storage();
    if (s) apagarRascunho(s); // e a marca da senha
    setConcluido(true);
  }

  async function handleEntrar() {
    if (onboardingPendente && !(await comLoading(limparOnboarding))) {
      return setErro("Não foi possível entrar. Verifica a ligação e tenta outra vez.");
    }
    router.push("/perfil");
  }

  if (concluido) return <Pronto nome={estado.nome} onEntrar={handleEntrar} loading={loading} erro={erro} />;
  if (!passo) return <Shell escuro />;

  const comum = {
    estado,
    onMudar: mudar,
    onAvancar: avancar,
    onVoltar: anterior(passo) ? voltar : undefined,
    erros: errosPasso(passo, estado, { senha, confirmar }),
    progresso: progresso(passos, passo),
    editar: aEditar,
  };

  // Com a senha por definir só o código existe, venha o passo de onde vier.
  switch (temSessao && aguardaCodigo ? "codigo" : passo) {
    case "boas_vindas":
      return <Welcome key={passo} onAvancar={() => irPara("quem")} onLogin={() => router.push("/login")} />;
    case "quem":
      return <QuemTreina key={passo} {...comum} />;
    case "conta":
      return (
        <Conta
          key={passo}
          {...comum}
          onAvancar={handleEnviarCodigo}
          senha={senha}
          confirmar={confirmar}
          onSenha={setSenha}
          onConfirmar={setConfirmar}
          loading={loading}
          erro={erro}
        />
      );
    case "codigo":
      return (
        <Codigo
          key={passo}
          estado={estado}
          onVoltar={comum.onVoltar}
          progresso={comum.progresso}
          erros={errosPasso("codigo", estado, { senha, confirmar })}
          onVerificar={handleVerificar}
          onDefinirSenha={handleDefinirSenha}
          onReenviar={handleReenviar}
          onSair={handleSairERecomecar}
          onEnganei={() => {
            if (temSessao) return; // com sessão só se sai pela senha ou por "Sair e recomeçar"
            setAguardaCodigo(false);
            irPara("conta", true); // substitui: o voltar não regressa ao código do email errado
          }}
          codigoGasto={temSessao}
          senha={senha}
          confirmar={confirmar}
          onSenha={setSenha}
          onConfirmar={setConfirmar}
          countdown={countdown}
          loading={loading}
          erro={erro}
          aviso={aviso}
        />
      );
    case "dados":
      return (
        <Dados
          key={`dados-${estado.tipo}`} // remonta ao passar a responsável: foco no título novo, erros limpos
          {...comum}
          aviso={aviso}
          onMudarTipo={() => {
            setReverIdx(null);
            setEstado((e) => paraInscricaoDeFilho(e));
            irPara("dados", true);
            setAviso("Passámos estes dados para o teu filho. Agora preenche os teus, do pai ou mãe.");
          }}
        />
      );
    case "faixa":
      return <Faixa key={passo} {...comum} />;
    case "contrato":
      return <Contrato key={passo} {...comum} />;
    case "rever":
      return (
        <Rever
          key={passo}
          {...comum}
          onEditar={(id, voltarAoResumo) => {
            const idx = window.history.state?.idx ?? 0;
            irPara(id);
            setReverIdx(voltarAoResumo ? idx : null);
          }}
          onConcluir={handleConcluir}
          pendentes={passosPorPreencher(estado)}
          loading={loading}
          erro={erro}
        />
      );
    default: {
      const i = Number(passo.slice(6)); // filho-N (passoExistente garante que existe)
      // Ao remover, o filho sai antes de o popstate do history.back() mudar o passo: não renderizar nesse intervalo.
      if (!estado.filhos[i]) return null;
      const primeiroFilhoIncompleto = filhoPorPreencher(estado);
      return (
        <Filho
          key={passo}
          {...comum}
          indice={i}
          primeiroFilhoIncompleto={primeiroFilhoIncompleto}
          onAdicionar={() => {
            if (primeiroFilhoIncompleto !== null) {
              if (primeiroFilhoIncompleto !== i) irPara(`filho-${primeiroFilhoIncompleto}`);
              return;
            }
            // O App Router pode ter substituído o estado desta entrada ao actualizar a página.
            if (window.history.state?.passo !== passo) irPara(passo, true);
            mudar({ filhos: [...estado.filhos, filhoVazio()] });
            irPara(`filho-${estado.filhos.length}`);
          }}
          onRemover={
            i > 0
              ? () => {
                  mudar({ filhos: estado.filhos.filter((_, j) => j !== i) });
                  // Recua para a entrada anterior (o filho de antes ou o Rever): sem toques mortos no voltar.
                  if ((window.history.state?.idx ?? 0) > 0) window.history.back();
                  else irPara(passoAposRemoverFilho(i), true);
                }
              : undefined
          }
        />
      );
    }
  }
}
