import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { nameToEmail, toAuthPassword } from "@/lib/money";

export function LoginScreen() {
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const n = name.trim();
    if (n.length < 2 || n.length > 24 || pw.length < 4 || pw.length > 64) {
      setErr("이름은 2~24자, 비밀번호는 4자 이상 / Name 2–24 chars, password 4+ chars");
      return;
    }
    setBusy(true);
    const email = nameToEmail(n);
    const password = toAuthPassword(pw);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const { data, error: e2 } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username: n } },
      });
      if (e2 || !data.session) setErr("이 이름의 비밀번호가 틀렸습니다 / Wrong password for this name");
    }
    setBusy(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-6 rounded-xl border bg-card p-8 shadow-2xl">
        <div>
          <div className="num text-xs tracking-[0.3em] text-primary">SISC · EXCHANGE</div>
          <h1 className="mt-2 text-2xl font-bold">이제부터 사용할 이름과 비밀번호를 입력하시오</h1>
          <p className="mt-1 text-sm text-muted-foreground">Enter the name and password you'll use from now on.</p>
        </div>
        <div className="space-y-3">
          <Input placeholder="Name / 이름" value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" />
          <Input type="password" placeholder="Password / 비밀번호" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "…" : "입장 / Enter"}
        </Button>
        <p className="text-xs text-muted-foreground">신규 플레이어는 $5,000로 시작합니다 · New players start with $5,000</p>
      </form>
    </div>
  );
}
