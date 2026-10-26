import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { LoginScreen } from "@/components/sim/LoginScreen";
import { TradeApp, type Account } from "@/components/sim/TradeApp";
import { LANGS, LangContext, type Lang } from "@/lib/i18n";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SISC Exchange — 모의주식 거래소" },
      { name: "description", content: "Trade simulated stocks with players worldwide and AI traders. Real order-book price moves." },
      { property: "og:title", content: "SISC Exchange — 모의주식 거래소" },
      { property: "og:description", content: "A global mock stock exchange driven by a live order book." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  const refreshAccount = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase.from("accounts").select("*").eq("id", uid).maybeSingle();
    if (data) {
      const { data: admin } = await supabase.rpc("is_admin", { _uid: uid });
      setAccount({ ...data, cash: Number(data.cash), is_admin: admin === true } as Account);
    }
  }, [uid]);

  useEffect(() => {
    setAccount(null);
    refreshAccount();
  }, [refreshAccount]);

  if (session === undefined) return null;
  if (!session) return <LoginScreen />;
  if (!account) return <div className="p-10 text-muted-foreground">…</div>;

  if (!account.language) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl border bg-card p-8">
          <h1 className="mb-6 text-xl font-bold">어떤 언어로 플레이할까요? · Choose your language</h1>
          <div className="grid grid-cols-2 gap-2">
            {LANGS.map((l) => (
              <button key={l.code}
                onClick={async () => { await supabase.rpc("set_prefs", { p_language: l.code, p_currency: null as unknown as string }); refreshAccount(); }}
                className="rounded-lg border px-4 py-3 text-left font-semibold hover:border-primary hover:text-primary">
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <LangContext.Provider value={account.language as Lang}>
      <TradeApp account={account} refreshAccount={refreshAccount} />
    </LangContext.Provider>
  );
}
