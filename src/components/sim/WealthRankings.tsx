import { useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Trophy, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { LangContext, useT } from "@/lib/i18n";
import { fmtMoney, type Currency } from "@/lib/money";
import { totalWealth } from "@/lib/wealth-rules";
import { countryFlag } from "@/lib/country-flag";

export function WealthRankings({ currency, userId }: { currency: Currency; userId: string }) {
  const t = useT();
  const lang = useContext(LangContext);
  const countryNames = new Intl.DisplayNames([lang], { type: "region" });
  const flag = (country: string | null) => {
    const symbol = countryFlag(country);
    const label = symbol === "🌐" ? t("globalFallback") : countryNames.of(country?.toUpperCase() ?? "") ?? country ?? "";
    return <span role="img" aria-label={label} title={label} className="ml-1 inline-block whitespace-nowrap align-middle text-base leading-none">{symbol}</span>;
  };
  const [open, setOpen] = useState(false);
  const rankings = useQuery({
    queryKey: ["wealthRankings", "country", userId],
    refetchInterval: 15000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("player_wealth_leaderboard_with_country");
      if (error) throw error;
      return data ?? [];
    },
  });
  const own = rankings.data?.find((row) => row.is_self);
  return <>
    <Button variant="outline" size="sm" className="h-auto min-h-9 max-w-full border-primary py-2 text-primary" onClick={() => setOpen(true)}>
      <Trophy className="size-4 shrink-0" />
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span>{t("wealthRankings")}</span>
        {own && <span className="num font-semibold">#{own.rank}</span>}
        {own && <span className="num break-all text-xs text-foreground">{fmtMoney(totalWealth({ cash: Number(own.cash), reserved_cash: Number(own.reserved_cash), stock_value: Number(own.stock_value) }), currency)}</span>}
      </span>
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Trophy className="size-5 text-primary" />{t("wealthRankings")}</DialogTitle></DialogHeader>
        <div className="flex flex-wrap items-center gap-2 border-b pb-3">
          {own && <div className="min-w-0 flex-1 text-sm"><span className="font-semibold">{t("you")} · #{own.rank}</span><span className="num ml-3 break-all text-primary">{fmtMoney(totalWealth({ cash: Number(own.cash), reserved_cash: Number(own.reserved_cash), stock_value: Number(own.stock_value) }), currency)}</span></div>}
          <Button variant="outline" size="icon" className="ml-auto shrink-0" title={t("aiRestore")} aria-label={t("aiRestore")} disabled={rankings.isFetching} onClick={() => rankings.refetch()}><RefreshCw className={`size-4 ${rankings.isFetching ? "motion-safe:animate-spin" : ""}`} /></Button>
        </div>
        {rankings.isPending ? <p className="py-6 text-center text-muted-foreground">{t("loading")}</p> : rankings.isError ? <p role="alert" className="py-6 text-center text-destructive">{t("actionFailed")}</p> : !rankings.data?.length ? <p className="py-6 text-center text-muted-foreground">{t("noPlayers")}</p> :
          <div className="max-h-[60vh] overflow-auto">
            <table className="w-full table-fixed text-sm">
              <thead className="sticky top-0 bg-background text-xs text-muted-foreground"><tr><th className="w-14 py-2 text-left font-medium">{t("rank")}</th><th className="py-2 text-left font-medium">{t("nickname")}</th><th className="w-[45%] py-2 text-right font-medium">{t("totalWealth")} ({currency})</th></tr></thead>
              <tbody className="divide-y">{rankings.data.map((row, index) => <tr key={`${row.username}-${index}`} aria-current={row.is_self ? "true" : undefined} className={row.is_self ? "bg-primary/10" : ""}>
                <td className="num py-3 align-top font-semibold text-primary">{row.rank}</td>
                <td className="break-all py-3 pr-2 align-top font-medium">{row.username}{flag(row.country)}{row.is_self && <span className="ml-1 text-xs text-primary">({t("you")})</span>}</td>
                <td className="num break-all py-3 text-right align-top font-semibold">{fmtMoney(row.is_self ? totalWealth({ cash: Number(row.cash), reserved_cash: Number(row.reserved_cash), stock_value: Number(row.stock_value) }) : Number(row.total_wealth), currency)}</td>
              </tr>)}</tbody>
            </table>
          </div>}
      </DialogContent>
    </Dialog>
  </>;
}