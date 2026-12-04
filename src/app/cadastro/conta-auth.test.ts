import { describe, it, expect, vi, beforeEach } from "vitest";

const auth = { updateUser: vi.fn(), signOut: vi.fn() };
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ auth }) }));
vi.mock("./cadastro-actions", () => ({ estadoEmail: vi.fn() }));
vi.mock("next/link", () => ({ default: () => null }));

const { definirSenha } = await import("./conta-auth");

describe("definirSenha", () => {
  beforeEach(() => {
    auth.updateUser.mockReset().mockResolvedValue({ error: null });
    auth.signOut.mockReset().mockResolvedValue({ error: null });
  });
  it("põe a senha escrita na conta e fecha as outras sessões", async () => {
    expect(await definirSenha("Abcdefg1")).toBeNull();
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "Abcdefg1" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "others" });
  });
  it("same_password conta como definida", async () => {
    auth.updateUser.mockResolvedValue({ error: { code: "same_password" } });
    expect(await definirSenha("Abcdefg1")).toBeNull();
    expect(auth.signOut).toHaveBeenCalled();
  });
  it("falhas não deixam avançar", async () => {
    auth.updateUser.mockResolvedValue({ error: { code: "unexpected_failure" } });
    expect(await definirSenha("Abcdefg1")).toMatch(/guardar a senha/);
    expect(auth.signOut).not.toHaveBeenCalled();
    auth.updateUser.mockResolvedValue({ error: null });
    auth.signOut.mockResolvedValue({ error: { code: "x" } });
    expect(await definirSenha("Abcdefg1")).toMatch(/guardar a senha/);
    auth.updateUser.mockRejectedValue(new Error("rede"));
    expect(await definirSenha("Abcdefg1")).toMatch(/Sem ligação/);
  });
});
