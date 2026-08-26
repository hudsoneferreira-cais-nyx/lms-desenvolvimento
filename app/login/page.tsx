"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, isConfigured } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/";

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setInfo("");

    if (!isConfigured) {
      router.push("/");
      return;
    }

    setBusy(true);
    const supabase = createClient();

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) {
        setError(
          error.message === "Invalid login credentials"
            ? "E-mail ou senha incorretos."
            : error.message,
        );
        return;
      }
      router.push(next);
      router.refresh();
      return;
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setInfo("Conta criada. Confirme o e-mail e depois entre.");
    setMode("signin");
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <div className="brand">
          <span className="brand-mark">D</span>
          <span>
            desenvolve<em>.</em>
          </span>
        </div>

        <p className="drawer-kicker">ACESSO À PLATAFORMA</p>
        <h1>{mode === "signin" ? "Entrar" : "Criar conta"}</h1>
        <p className="auth-lead">
          {mode === "signin"
            ? "Use o e-mail cadastrado pela sua empresa."
            : "Cadastre-se para acompanhar sua jornada de desenvolvimento."}
        </p>

        {!isConfigured && (
          <div className="auth-demo">
            <strong>Modo demonstração</strong>
            <p>
              Supabase ainda não configurado. Entre para navegar com dados de exemplo —
              nada é salvo.
            </p>
          </div>
        )}

        <form className="create-form" onSubmit={submit}>
          {mode === "signup" && (
            <label>
              Nome completo
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Como você quer ser chamado"
              />
            </label>
          )}
          <label>
            E-mail
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@empresa.com"
            />
          </label>
          <label>
            Senha
            <input
              required
              type="password"
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo de 6 caracteres"
            />
          </label>

          {error && <p className="auth-error">{error}</p>}
          {info && <p className="auth-info">{info}</p>}

          <button className="primary full" type="submit" disabled={busy}>
            {busy ? "Aguarde…" : mode === "signin" ? "Entrar" : "Criar conta"}
          </button>
        </form>

        <button
          className="auth-switch"
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError("");
            setInfo("");
          }}
        >
          {mode === "signin"
            ? "Ainda não tem acesso? Criar conta"
            : "Já tenho conta. Entrar"}
        </button>
      </section>

      <aside className="auth-art">
        <span className="orbit one" />
        <span className="orbit two" />
        <p className="quote-mark">&ldquo;</p>
        <p>Quem desenvolve pessoas constrói resultados que duram.</p>
      </aside>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="auth-shell" />}>
      <LoginForm />
    </Suspense>
  );
}
