import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { LoginScreen } from "@/components/sim/LoginScreen";
import { TradeApp, type Account } from "@/components/sim/TradeApp";
import { LANGS, LangContext, type Lang } from "@/lib/i18n";
import { useServerFn } from "@tanstack/react-start";
import { detectCountry } from "@/lib/country.functions";
import { useQuery, queryOptions } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { requirePlayerAccount } from '@/lib/account-loading';
import { useT } from '@/lib/i18n';

import { getSpectatorSnapshot } from '@/lib/spectator.functions';
import { SpectatorContext } from '@/lib/spectator';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const spectatorOptions = (stock?: string) => queryOptions({
  queryKey: ['spectatorSnapshot', stock ?? 'default'],
  queryFn: () => getSpectatorSnapshot({ data: stock ? { stock } : {} }),
  staleTime: 10000,
});
const spectatorAccount: Account = { id: '', username: '', cash: 0, language: 'ko', currency: 'USD', plan: 'free', plan_expires_at: null };

export const Route = createFileRoute("/")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    view?: "trade" | "market" | "technical";
    sort?: "value" | "volume" | "rising" | "market";
    stock?: string | undefined;
  } => ({
    view:
      search["view"] === "market" || search["view"] === "technical"
        ? search["view"]
        : "trade",
    sort:
      search["sort"] === "volume" || search["sort"] === "rising" || search["sort"] === "market"
        ? search["sort"]
        : "value",
    stock: typeof search["stock"] === "string" ? search["stock"] : undefined,
  }),
  staticData: { sitemap: true },
  loaderDeps: ({ search }) => ({ stock: search.stock }),
  loader: ({ deps }) => getSpectatorSnapshot({ data: deps.stock ? { stock: deps.stock } : {} }),
  head: () => ({
    meta: [
      { title: "모의주식 — SISC 온라인 주식 게임" },
      {
        name: "description",
        content:
          "SISC 모의주식 시장의 종목, 차트, 호가와 세계 뉴스를 로그인 없이 관전하세요. 로그인하면 가상 자금 $5,000로 플레이어 및 AI와 거래할 수 있습니다.",
      },
      { property: "og:title", content: "모의주식 — SISC 온라인 주식 게임" },
      {
        property: "og:description",
        content:
          "로그인 없이 보는 SISC 모의주식 시장, 종목 차트와 세계 뉴스. 로그인하면 가상 $5,000로 거래를 시작할 수 있습니다.",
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
  const [loginOpen, setLoginOpen] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState<{ until: string; reason: string | null } | null>(null);
  const initialSnapshot = Route.useLoaderData();
  // The router carries the server snapshot to the browser, so both render identical market data.
  const snapshot = useQuery({ ...spectatorOptions(search.stock), initialData: initialSnapshot, enabled: session === null, refetchInterval: 10000 });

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
  useEffect(() => {
    if (!uid) return;
    const recordVisit = () => {
      void supabase.rpc("record_account_visit").then(({ error }) => {
        if (error) console.warn("최근 접속일을 기록하지 못했습니다.");
      });
    };
    recordVisit();
    const timer = window.setInterval(recordVisit, 15 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [uid]);
  const accountQuery = useQuery({
    queryKey: ['playerAccount', uid],
    enabled: !!uid,
    retry: 1,
    queryFn: async () => {
      if (!uid) throw new Error('account_missing');
      const result = await supabase.from('accounts')
        .select('id, username, cash, language, currency, country, plan, plan_expires_at, blocked_until, blocked_reason')
        .eq('id', uid).abortSignal(AbortSignal.timeout(15000)).maybeSingle();
      const data = requirePlayerAccount(result);
      return { ...data, cash: Number(data.cash) } as Account & { blocked_until: string | null; blocked_reason: string | null };
    },
  });
  const account = accountQuery.data;
  const refreshAccount = useCallback(() => { void accountQuery.refetch(); }, [accountQuery.refetch]);

  useEffect(() => {
    if (!account?.blocked_until || new Date(account.blocked_until).getTime() <= Date.now()) return;
    setBlockedNotice({ until: account.blocked_until, reason: account.blocked_reason });
    void supabase.auth.signOut({ scope: 'local' }).finally(() => setSession(null));
  }, [account?.blocked_until, account?.blocked_reason]);

  if (blockedNotice) return <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
    <h1 className="text-3xl font-bold tracking-[-0.03em]">로그인이 차단되었습니다</h1>
    <p className="mt-5 text-base leading-7 text-muted-foreground">
      {new Date(blockedNotice.until).toLocaleString('ko-KR')}까지 이 계정으로 로그인할 수 없습니다.
    </p>
    {blockedNotice.reason && <p className="mt-3 border-y py-4 font-medium">사유: {blockedNotice.reason}</p>}
    <Button className="mt-8 w-fit" type="button" onClick={() => setBlockedNotice(null)}>시장 관전으로 돌아가기</Button>
  </main>;

  if (!session) return <LangContext.Provider value="ko"><SpectatorContext.Provider value={snapshot.data}>
    <TradeApp account={spectatorAccount} refreshAccount={() => {}} view={search.view ?? 'trade'} marketSort={search.sort ?? 'value'} selectedStock={search.stock} onLogin={() => setLoginOpen(true)} />
    <Dialog open={loginOpen} onOpenChange={setLoginOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>로그인해서 거래하기</DialogTitle></DialogHeader><LoginScreen compact /></DialogContent></Dialog>
  </SpectatorContext.Provider></LangContext.Provider>;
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
