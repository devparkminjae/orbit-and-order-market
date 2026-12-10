import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { nameToEmail, toAuthPassword } from "@/lib/money";

export function LoginScreen({ compact = false }: { compact?: boolean }) {
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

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
      if (/banned|ban|blocked/i.test(error.message)) {
        setErr("차단된 계정입니다. 차단 기간이 끝난 뒤 다시 시도해 주세요.");
        setBusy(false);
        return;
      }
      const { data, error: e2 } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { username: n } },
      });
      if (e2 || !data.session)
        setErr("이 이름의 비밀번호가 틀렸습니다 / Wrong password for this name");
    }
    setBusy(false);
  }

  return (
    <main className={compact ? "w-full" : "min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(28rem,0.65fr)]"}>
      {!compact && <section className="flex min-h-[48vh] flex-col bg-background text-foreground lg:min-h-dvh">
        <header className="border-b border-foreground/20 px-7 py-7 sm:px-12 lg:px-16 xl:px-20">
          <strong className="tracking-[-0.02em]">SISC EXCHANGE</strong>
        </header>

        <div className="flex flex-1 items-center px-7 py-20 sm:px-12 lg:px-16 xl:px-20">
          <h1 className="max-w-4xl text-[2.75rem] font-bold leading-[0.98] tracking-[-0.04em] sm:text-7xl lg:text-[clamp(4rem,6.5vw,6rem)]">
            <span className="whitespace-nowrap">모의주식 투자</span>{" "}
            <span className="whitespace-nowrap">플랫폼</span>
            <br />
            <span className="text-primary">SISC</span>
          </h1>
        </div>
      </section>}

      <form
        onSubmit={submit}
        className={compact ? "bg-background py-4" : "flex min-h-[52vh] flex-col justify-center bg-background px-7 py-12 sm:px-12 sm:py-16 lg:min-h-dvh lg:border-l lg:px-16 xl:px-20"}
      >
        <div className="mx-auto w-full max-w-md">
          <div className="mb-10 border-b-2 border-foreground pb-5 sm:mb-14">
            <h2 className="text-3xl font-bold tracking-[-0.03em]">ENTER</h2>
          </div>

          <div className="space-y-8 sm:space-y-9">
            <div className="space-y-2">
              <label htmlFor="player-name" className="font-semibold">
                이름 · Name
              </label>
              <Input
                id="player-name"
                placeholder="2–24 characters"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="username"
                minLength={2}
                maxLength={24}
                required
                className="h-12 border-foreground bg-card px-4"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="player-password" className="font-semibold">
                비밀번호 · Password
              </label>
              <Input
                id="player-password"
                type="password"
                placeholder="4+ characters"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                autoComplete="current-password"
                minLength={4}
                maxLength={64}
                required
                className="h-12 border-foreground bg-card px-4"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="null space" className="font-semibold">
                Blank Placeholder- fill in anything(for the dev team
              </label>
              <Input
                id="null"
                type="null_type"
                placeholder="아무거나 써도 됡고야"
                value={nu}
                className="h-12 border-foreground bg-card px-4"
              />
            </div>
          </div>

          {err && (
            <p
              role="alert"
              className="mt-5 border border-destructive bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {err}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="mt-10 h-14 w-full text-base font-bold"
            disabled={busy}
          >
            {busy ? "입장 중…" : "시장에 입장하기 →"}
          </Button>
          <button
            type="button"
            aria-expanded={helpOpen}
            aria-controls="new-player-help"
            className="mx-auto mt-5 block min-h-11 px-3 text-sm italic underline decoration-foreground/45 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            onClick={() => setHelpOpen((open) => !open)}
          >
            처음 오셨나요?
          </button>
          {helpOpen && (
            <div
              id="new-player-help"
              className="mt-3 border-t border-foreground/20 pt-5 text-sm leading-6 text-muted-foreground"
            >
              회원가입과 로그인이 따로 나뉘어 있지 않아요. 위의 <b className="text-foreground">이름</b>과{" "}
              <b className="text-foreground">비밀번호</b> 칸을 채운 뒤 <b className="text-foreground">시장에 입장하기</b>를
              누르세요. 처음 쓰는 이름이면 새 계정이 만들어지고, 이미 사용중인 이름일 경우 틀린 비밀번호라고 표시됩니다. 추후에 로그인할때도 같은 창에서 로그인하면 됩니다.
            </div>
          )}
        </div>
      </form>
    </main>
  );
}
