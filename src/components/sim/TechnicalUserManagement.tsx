import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Ban, CircleDollarSign, LogIn, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import {
  blockTechnicalAccount,
  createTechnicalImpersonation,
  getTechnicalAccountAssets,
  setTechnicalAccountCash,
  setTechnicalAccountHolding,
  unblockTechnicalAccount,
} from "@/lib/technical-admin.functions";

type ManagedAccount = {
  id: string;
  username: string;
  cash: number;
  currency: string;
  blocked_until: string | null;
  blocked_reason: string | null;
};

type PendingAction = {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  run: (password: string) => Promise<void>;
};

function localInputValue(date: Date) {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function isExpiredAccessError(error: unknown) {
  return error instanceof Error && error.message.includes("기술 설정 잠금이 만료");
}

export function TechnicalUserManagement({
  accessToken,
  account,
  onClose,
  onChanged,
  onAccessExpired,
}: {
  accessToken: string;
  account: ManagedAccount;
  onClose: () => void;
  onChanged: () => void;
  onAccessExpired: () => void;
}) {
  const queryClient = useQueryClient();
  const loadAssets = useServerFn(getTechnicalAccountAssets);
  const changeCash = useServerFn(setTechnicalAccountCash);
  const changeHolding = useServerFn(setTechnicalAccountHolding);
  const blockAccount = useServerFn(blockTechnicalAccount);
  const unblockAccount = useServerFn(unblockTechnicalAccount);
  const impersonate = useServerFn(createTechnicalImpersonation);
  const [cash, setCash] = useState("");
  const [stockId, setStockId] = useState("");
  const [qty, setQty] = useState("");
  const [blockedUntil, setBlockedUntil] = useState(() =>
    localInputValue(new Date(Date.now() + 86_400_000)),
  );
  const [blockReason, setBlockReason] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const assets = useQuery({
    queryKey: ["technicalAccountAssets", account?.id],
    queryFn: () => loadAssets({ data: { accessToken, userId: account.id } }),
    retry: false,
  });

  useEffect(() => {
    if (isExpiredAccessError(assets.error)) onAccessExpired();
  }, [assets.error, onAccessExpired]);

  useEffect(() => {
    if (!assets.data) return;
    setCash(String(Number(assets.data.account.cash)));
    const firstOwned = assets.data.stocks.find((stock) => Number(stock.qty) > 0);
    const nextStock = firstOwned ?? assets.data.stocks[0];
    setStockId(nextStock?.id ?? "");
    setQty(String(Number(nextStock?.qty ?? 0)));
  }, [assets.data]);

  const selectedStock = useMemo(
    () => assets.data?.stocks.find((stock) => stock.id === stockId),
    [assets.data, stockId],
  );
  const isBlocked = Boolean(
    account?.blocked_until && new Date(account.blocked_until).getTime() > Date.now(),
  );

  async function refreshUser() {
    await queryClient.invalidateQueries({ queryKey: ["technicalAccountAssets", account.id] });
    onChanged();
  }

  function requestCashChange() {
    const nextCash = Number(cash);
    if (!Number.isFinite(nextCash) || nextCash < 0) {
      toast.error("현금 잔액은 0 이상의 숫자로 입력하세요.");
      return;
    }
    setPendingAction({
      title: "현금 잔액 변경",
      description: `${account.username}의 사용 가능 현금을 ${nextCash.toLocaleString("ko-KR")} ${account.currency}로 설정합니다.`,
      confirmLabel: "잔액 변경",
      run: async (password) => {
        await changeCash({ data: { accessToken, password, userId: account.id, cash: nextCash } });
        await refreshUser();
        toast.success("현금 잔액을 변경했습니다.");
      },
    });
  }

  function requestHoldingChange() {
    const nextQty = Number(qty);
    if (!stockId || !Number.isSafeInteger(nextQty) || nextQty < 0) {
      toast.error("보유 수량은 0 이상의 정수로 입력하세요.");
      return;
    }
    setPendingAction({
      title: "보유 주식 변경",
      description: `${account.username}의 ${selectedStock?.symbol ?? "선택 종목"} 사용 가능 수량을 ${nextQty.toLocaleString("ko-KR")}주로 설정합니다.`,
      confirmLabel: "수량 변경",
      run: async (password) => {
        await changeHolding({
          data: { accessToken, password, userId: account.id, stockId, qty: nextQty },
        });
        await refreshUser();
        toast.success("보유 주식 수량을 변경했습니다.");
      },
    });
  }

  function requestBlock() {
    const until = new Date(blockedUntil);
    if (!Number.isFinite(until.getTime()) || until.getTime() <= Date.now() + 5 * 60_000) {
      toast.error("차단 종료 시각은 지금부터 5분 이후로 설정하세요.");
      return;
    }
    setPendingAction({
      title: "사용자 차단",
      description: `${account.username}의 로그인을 ${until.toLocaleString("ko-KR")}까지 차단합니다.`,
      confirmLabel: "차단 적용",
      destructive: true,
      run: async (password) => {
        await blockAccount({
          data: {
            accessToken,
            password,
            userId: account.id,
            blockedUntil: until.toISOString(),
            reason: blockReason.trim(),
          },
        });
        await refreshUser();
        toast.success("사용자를 차단했습니다.");
      },
    });
  }

  function requestUnblock() {
    setPendingAction({
      title: "차단 해제",
      description: `${account.username}이 다시 로그인할 수 있도록 차단을 해제합니다.`,
      confirmLabel: "차단 해제",
      run: async (password) => {
        await unblockAccount({ data: { accessToken, password, userId: account.id } });
        await refreshUser();
        toast.success("차단을 해제했습니다.");
      },
    });
  }

  function requestImpersonation() {
    setPendingAction({
      title: "사용자 계정으로 전환",
      description: `${account.username} 계정으로 로그인합니다. 현재 기술 관리자 세션은 종료되며, 돌아오려면 다시 로그인해야 합니다.`,
      confirmLabel: "계정 전환",
      destructive: true,
      run: async (password) => {
        const result = await impersonate({
          data: { accessToken, password, userId: account.id },
        });
        const { error } = await supabase.auth.verifyOtp({
          type: "magiclink",
          token_hash: result.tokenHash,
        });
        if (error) throw new Error("사용자 계정으로 전환하지 못했습니다.");
        window.location.assign("/");
      },
    });
  }

  return (
    <div className="mt-12 border-t pt-10">
      <header className="flex flex-wrap items-start justify-between gap-5 border-b pb-7">
        <div className="min-w-0">
          <h3 className="break-words text-2xl font-bold tracking-[-0.025em]">{account.username}</h3>
          <p className="mt-2 break-all font-mono text-xs text-muted-foreground">{account.id}</p>
        </div>
        <Button type="button" variant="ghost" onClick={onClose}>
          <X aria-hidden="true" />
          관리 닫기
        </Button>
      </header>

      {assets.isPending ? (
        <p className="border-b py-8 text-muted-foreground">사용자 재산 정보를 불러오는 중…</p>
      ) : assets.isError ? (
        <div className="flex flex-wrap items-center gap-3 border-b py-6">
          <p className="font-medium text-destructive">재산 정보를 불러오지 못했습니다.</p>
          <Button type="button" variant="outline" onClick={() => assets.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <div className="grid border-b lg:grid-cols-2">
          <section className="border-b py-8 lg:border-b-0 lg:border-r lg:pe-10">
            <div className="flex items-center gap-3">
              <CircleDollarSign aria-hidden="true" className="h-5 w-5 text-primary" />
              <h4 className="text-lg font-bold">재산 관리</h4>
            </div>
            <div className="mt-6 space-y-6">
              <div className="space-y-2">
                <label htmlFor="managed-cash" className="font-medium">
                  사용 가능 현금
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="managed-cash"
                    type="number"
                    min="0"
                    max="1000000000000000"
                    step="0.0001"
                    value={cash}
                    onChange={(event) => setCash(event.target.value)}
                  />
                  <Button type="button" variant="outline" onClick={requestCashChange}>
                    변경
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <label htmlFor="managed-stock" className="font-medium">
                  보유 주식
                </label>
                <select
                  id="managed-stock"
                  className="flex h-10 w-full border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={stockId}
                  onChange={(event) => {
                    const nextId = event.target.value;
                    setStockId(nextId);
                    setQty(
                      String(
                        Number(assets.data?.stocks.find((stock) => stock.id === nextId)?.qty ?? 0),
                      ),
                    );
                  }}
                >
                  {assets.data?.stocks.map((stock) => (
                    <option key={stock.id} value={stock.id}>
                      {stock.symbol} · {stock.name}
                      {stock.delisted ? " · 상장폐지" : ""}
                    </option>
                  ))}
                </select>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    aria-label="사용 가능 보유 수량"
                    type="number"
                    min="0"
                    max="9000000000000000"
                    step="1"
                    value={qty}
                    onChange={(event) => setQty(event.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!stockId}
                    onClick={requestHoldingChange}
                  >
                    변경
                  </Button>
                </div>
                <p className="text-sm leading-6 text-muted-foreground">
                  주문에 묶이지 않은 사용 가능 수량입니다. 평균 매입가는 기존 값을 유지합니다.
                </p>
              </div>
            </div>
          </section>

          <section className="py-8 lg:ps-10">
            <div className="flex items-center gap-3">
              <Ban aria-hidden="true" className="h-5 w-5 text-primary" />
              <h4 className="text-lg font-bold">접근 관리</h4>
            </div>
            {isBlocked ? (
              <div className="mt-6 border-y py-5">
                <p className="font-semibold text-destructive">
                  {new Date(account.blocked_until!).toLocaleString("ko-KR")}까지 차단됨
                </p>
                {account.blocked_reason && (
                  <p className="mt-2 text-sm text-muted-foreground">{account.blocked_reason}</p>
                )}
                <Button className="mt-5" type="button" variant="outline" onClick={requestUnblock}>
                  차단 해제
                </Button>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="space-y-2">
                  <label htmlFor="blocked-until" className="font-medium">
                    차단 종료
                  </label>
                  <Input
                    id="blocked-until"
                    type="datetime-local"
                    value={blockedUntil}
                    onChange={(event) => setBlockedUntil(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="block-reason" className="font-medium">
                    사유
                  </label>
                  <Input
                    id="block-reason"
                    maxLength={200}
                    placeholder="선택 입력"
                    value={blockReason}
                    onChange={(event) => setBlockReason(event.target.value)}
                  />
                </div>
                <Button type="button" variant="destructive" onClick={requestBlock}>
                  기간 차단
                </Button>
              </div>
            )}

            <div className="mt-8 border-t pt-7">
              <div className="flex items-start gap-3">
                <LogIn aria-hidden="true" className="mt-0.5 h-5 w-5 text-primary" />
                <div>
                  <h4 className="font-bold">사용자로 로그인</h4>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    비밀번호를 바꾸지 않고 해당 사용자의 화면을 확인합니다. 현재 관리자 로그인은
                    종료됩니다.
                  </p>
                </div>
              </div>
              <Button
                className="mt-5"
                type="button"
                variant="outline"
                disabled={isBlocked}
                onClick={requestImpersonation}
              >
                이 사용자로 로그인
              </Button>
            </div>
          </section>
        </div>
      )}

      <PasswordConfirmation
        action={pendingAction}
        onClose={() => setPendingAction(null)}
        onAccessExpired={onAccessExpired}
      />
    </div>
  );
}

function PasswordConfirmation({
  action,
  onClose,
  onAccessExpired,
}: {
  action: PendingAction | null;
  onClose: () => void;
  onAccessExpired: () => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!action) {
      setPassword("");
      setError("");
      setBusy(false);
    }
  }, [action]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!action || !password || busy) return;
    setBusy(true);
    setError("");
    try {
      await action.run(password);
      setPassword("");
      onClose();
    } catch (caught) {
      if (isExpiredAccessError(caught)) {
        onAccessExpired();
        return;
      }
      setError(caught instanceof Error ? caught.message : "작업을 완료하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={Boolean(action)} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="mb-2 flex items-center gap-3">
            <ShieldCheck aria-hidden="true" className="h-5 w-5 text-primary" />
            <DialogTitle>{action?.title}</DialogTitle>
          </div>
          <DialogDescription className="text-base leading-7">
            {action?.description}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit}>
          <label className="block space-y-2 font-medium" htmlFor="technical-action-password">
            <span>기술 관리자 비밀번호</span>
            <Input
              id="technical-action-password"
              type="password"
              autoComplete="off"
              maxLength={128}
              required
              autoFocus
              value={password}
              disabled={busy}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            기술 설정이 잠금 해제된 상태여도 이 작업에는 비밀번호 재확인이 필요합니다.
          </p>
          {error && (
            <p role="alert" className="mt-4 text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <DialogFooter className="mt-7">
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              취소
            </Button>
            <Button
              type="submit"
              variant={action?.destructive ? "destructive" : "default"}
              disabled={!password || busy}
            >
              {busy ? "처리 중…" : action?.confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
