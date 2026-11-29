import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { LoginScreen } from "@/components/sim/LoginScreen";
import { TradeApp, type Account } from "@/components/sim/TradeApp";
import { LANGS, LangContext, type Lang } from "@/lib/i18n";
import { useServerFn } from "@tanstack/react-start";
import { detectCountry } from "@/lib/country.functions";
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { requirePlayerAccount } from '@/lib/account-loading';
import { useT } from '@/lib/i18n';

export const Route = createFileRoute("/")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    view?: "trade" | "market";
    sort?: "value" | "volume" | "rising" | "market";
    stock?: string | undefined;
  } => ({
    view: search["view"] === "market" ? "market" : "trade",
    sort:
      search["sort"] === "volume" || search["sort"] === "rising" || search["sort"] === "market"
        ? search["sort"]
        : "value",
    stock: typeof search["stock"] === "string" ? search["stock"] : undefined,
  }),
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "모의주식 — SISC 온라인 주식 게임" },
      {
        name: "description",
        content:
          "SISC 모의주식 게임. 가상 자금 $5,000로 시작하고 전 세계 플레이어 및 AI와 같은 시장에서 거래하세요. 주문 체결로 움직이는 주가와 닉네임 재산 순위를 만나보세요.",
      },
      { property: "og:title", content: "모의주식 — SISC 온라인 주식 게임" },
      {
        property: "og:description",
        content:
          "가상 $5,000로 시작하는 SISC 모의주식 게임. 플레이어와 AI가 함께 거래하는 공유시장과 닉네임 재산 순위.",
      },
      { property: "og:url", content: "https://orbit-and-order-market.lovable.app/" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://orbit-and-order-market.lovable.app/" }],
  }),
  component: Index,
});

function Index() {
  const search = Route.useSearch();
  const t = useT();
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session)).catch(() => setSession(null));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  const detectPlayerCountry = useServerFn(detectCountry);
  useEffect(() => {
    if (!uid) return;
    // Detect for every player, not only administrators opening company tools.
    void detectPlayerCountry().catch(() => undefined);
  }, [uid, detectPlayerCountry]);
  const accountQuery = useQuery({
    queryKey: ['playerAccount', uid],
    enabled: !!uid,
    retry: 1,
    queryFn: async () => {
      if (!uid) throw new Error('account_missing');
      const result = await supabase.from('accounts')
        .select('id, username, cash, language, currency, country, plan, plan_expires_at')
        .eq('id', uid).abortSignal(AbortSignal.timeout(15000)).maybeSingle();
      const data = requirePlayerAccount(result);
      return { ...data, cash: Number(data.cash) } as Account;
    },
  });
  const account = accountQuery.data;
  const refreshAccount = useCallback(() => { void accountQuery.refetch(); }, [accountQuery.refetch]);

  if (session === undefined) return <LoginScreen />;
  if (!session) return <LoginScreen />;
  if (!account && accountQuery.isError) return <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
    <h1 className="text-2xl font-bold">SISC</h1>
    <p role="alert" className="text-muted-foreground">{t('accountLoadFailed')}</p>
    <div className="flex flex-wrap justify-center gap-2">
      <Button variant="outline" onClick={refreshAccount} disabled={accountQuery.isFetching}>{t('retry')}</Button>
      <Button onClick={() => { void supabase.auth.signOut({ scope: 'local' }).finally(() => setSession(null)); }}>{t('logout')}</Button>
    </div>
  </main>;
  if (!account) return <div className="p-10 text-muted-foreground" role="status">{t('loading')}</div>;

  if (!account.language) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="w-full max-w-md rounded-xl border bg-card p-8">
          <h1 className="mb-6 text-xl font-bold">
            어떤 언어로 플레이할까요? · Choose your language
          </h1>
          <div className="grid grid-cols-2 gap-2">
            {LANGS.map((l) => (
              <button
                key={l.code}
                onClick={async () => {
                  await supabase.rpc("set_prefs", {
                    p_language: l.code,
                    p_currency: null as unknown as string,
                  });
                  refreshAccount();
                }}
                className="rounded-lg border px-4 py-3 text-left font-semibold hover:border-primary hover:text-primary"
              >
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
      <TradeApp
        account={account}
        refreshAccount={refreshAccount}
        view={search.view ?? "trade"}
        marketSort={search.sort ?? "value"}
        selectedStock={search.stock}
      />
    </LangContext.Provider>
  );
}
