import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  KeyRound,
  LockKeyhole,
  Settings2,
  RefreshCw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getTechnicalSystemStatus,
  listTechnicalAccounts,
  setTechnicalPaymentAvailability,
  unlockTechnicalConsole,
} from "@/lib/technical-admin.functions";
import { TechnicalUserManagement } from "@/components/sim/TechnicalUserManagement";

type ConsoleAccess = { accessToken: string; expiresAt: string };

export function TechnicalSettingsPage() {
  const queryClient = useQueryClient();
  const [access, setAccess] = useState<ConsoleAccess | null>(null);

  const lock = useCallback(() => {
    setAccess(null);
    queryClient.removeQueries({ queryKey: ["technicalSystemStatus"] });
    queryClient.removeQueries({ queryKey: ["technicalAccounts"] });
  }, [queryClient]);

  useEffect(() => {
    if (!access) return;
    const remaining = new Date(access.expiresAt).getTime() - Date.now();
    if (remaining <= 0) {
      lock();
      return;
    }
    const timer = window.setTimeout(lock, remaining);
    return () => window.clearTimeout(timer);
  }, [access, lock]);

  if (!access) return <TechnicalUnlock onUnlocked={setAccess} />;
  return <TechnicalConsole accessToken={access.accessToken} onLock={lock} />;
}

function TechnicalUnlock({ onUnlocked }: { onUnlocked: (access: ConsoleAccess) => void }) {
  const unlock = useServerFn(unlockTechnicalConsole);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      const access = await unlock({ data: { password } });
      setPassword("");
      onUnlocked(access);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "잠금을 해제하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 lg:px-10 lg:py-24">
      <section className="max-w-xl border-y py-10">
        <KeyRound aria-hidden="true" className="h-7 w-7 text-primary" />
        <h1 className="mt-6 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">기술 설정 잠금</h1>
        <p className="mt-4 max-w-lg text-base leading-7 text-muted-foreground">
          로그인 비밀번호가 아닌 별도의 기술 관리자 비밀번호를 입력하세요.
        </p>
        <form className="mt-8 space-y-4" onSubmit={submit}>
          <label className="block space-y-2 font-medium" htmlFor="technical-console-password">
            <span>기술 관리자 비밀번호</span>
            <Input
              id="technical-console-password"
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
          {error && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={!password || busy}>
            <LockKeyhole aria-hidden="true" />
            {busy ? "확인 중…" : "잠금 해제"}
          </Button>
        </form>
      </section>
    </main>
  );
}

function TechnicalConsole({ accessToken, onLock }: { accessToken: string; onLock: () => void }) {
  const queryClient = useQueryClient();
  const loadStatus = useServerFn(getTechnicalSystemStatus);
  const changePaymentAvailability = useServerFn(setTechnicalPaymentAvailability);
  const [changing, setChanging] = useState(false);
  const status = useQuery({
    queryKey: ["technicalSystemStatus"],
    queryFn: () => loadStatus({ data: { accessToken } }),
    refetchInterval: 30_000,
    retry: false,
  });
  const paymentEnabled = status.data?.paymentEnabled === true;
  const paymentKnown = Boolean(status.data);

  useEffect(() => {
    if (isExpiredAccessError(status.error)) onLock();
  }, [status.error, onLock]);

  async function togglePayment() {
    setChanging(true);
    try {
      const next = await changePaymentAvailability({
        data: { accessToken, enabled: !paymentEnabled },
      });
      queryClient.setQueryData(["technicalSystemStatus"], (current: typeof status.data) =>
        current
          ? { ...current, paymentEnabled: next.enabled, checkedAt: new Date().toISOString() }
          : current,
      );
      queryClient.setQueryData(["paymentAvailability"], next);
      toast.success(next.enabled ? "PayApp 결제를 켰습니다." : "PayApp 결제를 중단했습니다.");
    } catch (error) {
      if (isExpiredAccessError(error)) onLock();
      else toast.error(error instanceof Error ? error.message : "설정을 변경하지 못했습니다.");
    } finally {
      setChanging(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
      <header className="flex flex-wrap items-start justify-between gap-6 border-b pb-8 lg:pb-10">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] sm:text-4xl">기술 설정</h1>
          <p className="mt-4 text-base text-muted-foreground">
            결제 연결과 사용자 DB 상태를 관리합니다.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onLock}>
          <LockKeyhole aria-hidden="true" />
          잠금
        </Button>
      </header>

      <section className="grid gap-8 border-b py-10 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,28rem)] lg:gap-16 lg:py-14">
        <div>
          <h2 className="text-xl font-bold tracking-[-0.02em]">PayApp 결제</h2>
          <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            끄면 새 결제 요청만 중단됩니다. 이미 완료된 결제와 이용 중인 요금제는 유지됩니다.
          </p>
        </div>
        <div className="border-y py-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span
                className={`h-2.5 w-2.5 rounded-full ${paymentKnown && paymentEnabled ? "bg-emerald-500" : "bg-muted-foreground"}`}
              />
              <div>
                <p className="font-semibold">
                  {paymentKnown ? (paymentEnabled ? "결제 사용 중" : "결제 중지됨") : "확인 중…"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">PayApp 신규 결제</p>
              </div>
            </div>
            <Button
              type="button"
              variant={paymentEnabled ? "destructive" : "default"}
              disabled={changing || status.isPending || status.isError}
              onClick={togglePayment}
            >
              {changing ? "변경 중…" : paymentEnabled ? "결제 끄기" : "결제 켜기"}
            </Button>
          </div>
          {status.isError && (
            <p className="mt-4 text-sm font-medium text-destructive">
              결제 설정을 불러오지 못했습니다.
            </p>
          )}
        </div>
      </section>

      <TechnicalAccounts accessToken={accessToken} onAccessExpired={onLock} />

      <section className="py-10 lg:py-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-[-0.02em]">연결 상태</h2>
            <p className="mt-3 text-base text-muted-foreground">
              비밀키 값은 표시하지 않고 설정 여부만 확인합니다.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={status.isFetching}
            onClick={() => status.refetch()}
          >
            <RefreshCw aria-hidden="true" className={status.isFetching ? "animate-spin" : ""} />
            다시 확인
          </Button>
        </div>

        <dl className="mt-8 border-y">
          <StatusRow label="설정 DB" ready={status.data?.databaseReady} readyText="연결됨" />
          <StatusRow label="PayApp 인증 정보" ready={status.data?.payAppReady} readyText="설정됨" />
          <TextRow
            label="서비스 URL"
            value={
              status.data
                ? status.data.siteUrlMode === "fixed"
                  ? "고정 주소 사용"
                  : "현재 접속 주소 사용"
                : "확인 중…"
            }
          />
          <TextRow label="결제 통보 경로" value={status.data?.feedbackPath ?? "확인 중…"} mono />
          <TextRow
            label="마지막 확인"
            value={
              status.data?.checkedAt
                ? new Date(status.data.checkedAt).toLocaleString("ko-KR")
                : "확인 중…"
            }
          />
        </dl>
      </section>
    </main>
  );
}

function TechnicalAccounts({
  accessToken,
  onAccessExpired,
}: {
  accessToken: string;
  onAccessExpired: () => void;
}) {
  const loadAccounts = useServerFn(listTechnicalAccounts);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const accounts = useQuery({
    queryKey: ["technicalAccounts", filter, page],
    queryFn: () => loadAccounts({ data: { accessToken, search: filter, page } }),
    retry: false,
  });

  useEffect(() => {
    if (isExpiredAccessError(accounts.error)) onAccessExpired();
  }, [accounts.error, onAccessExpired]);

  const totalPages = Math.max(1, Math.ceil((accounts.data?.total ?? 0) / 25));
  const selectedAccount =
    accounts.data?.accounts.find((account) => account.id === selectedUserId) ?? null;
  return (
    <section className="border-b py-10 lg:py-14">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 className="text-xl font-bold tracking-[-0.02em]">사용자 DB 조회</h2>
          <p className="mt-3 text-base text-muted-foreground">
            사용자 계정과 역할, 요금제 정보를 조회합니다.
          </p>
        </div>
        <form
          className="flex w-full max-w-md gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setFilter(search.trim());
            setPage(0);
          }}
        >
          <Input
            aria-label="사용자 이름 검색"
            placeholder="사용자 이름"
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Button type="submit" variant="outline">
            <Search aria-hidden="true" />
            검색
          </Button>
        </form>
      </div>

      {accounts.isError ? (
        <div className="mt-8 flex flex-wrap items-center gap-3 border-y py-5">
          <p className="font-medium text-destructive">사용자 DB를 조회하지 못했습니다.</p>
          <Button type="button" variant="outline" onClick={() => accounts.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : accounts.isPending ? (
        <p className="mt-8 border-y py-6 text-muted-foreground">사용자 정보를 불러오는 중…</p>
      ) : accounts.data.accounts.length === 0 ? (
        <p className="mt-8 border-y py-6 text-muted-foreground">조건에 맞는 사용자가 없습니다.</p>
      ) : (
        <div className="mt-8 overflow-x-auto border-y">
          <table className="w-full min-w-[1360px] border-collapse text-left">
            <thead className="border-b bg-muted/40 text-sm">
              <tr>
                <th className="px-4 py-3 font-semibold">사용자</th>
                <th className="px-4 py-3 font-semibold">역할</th>
                <th className="px-4 py-3 font-semibold">요금제</th>
                <th className="px-4 py-3 text-right font-semibold">잔액</th>
                <th className="px-4 py-3 font-semibold">국가</th>
                <th className="px-4 py-3 font-semibold">상태</th>
                <th className="px-4 py-3 font-semibold">최근 접속</th>
                <th className="px-4 py-3 font-semibold">생성일</th>
                <th className="px-4 py-3 text-right font-semibold">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {accounts.data.accounts.map((account) => (
                <tr key={account.id} className="align-top hover:bg-muted/30">
                  <td className="px-4 py-4">
                    <p className="max-w-56 break-words font-semibold">{account.username}</p>
                    <p className="mt-1 font-mono text-xs text-muted-foreground">{account.id}</p>
                  </td>
                  <td className="px-4 py-4">
                    {account.roles.length ? account.roles.map(roleLabel).join(", ") : "사용자"}
                  </td>
                  <td className="px-4 py-4 uppercase">{account.plan}</td>
                  <td className="px-4 py-4 text-right tabular-nums">
                    {Number(account.cash).toLocaleString("ko-KR")} {account.currency}
                  </td>
                  <td className="px-4 py-4">{account.country ?? "—"}</td>
                  <td className="px-4 py-4">
                    {account.blocked_until &&
                    new Date(account.blocked_until).getTime() > Date.now() ? (
                      <span className="font-semibold text-destructive">
                        {new Date(account.blocked_until).toLocaleString("ko-KR")}까지 차단
                      </span>
                    ) : (
                      "정상"
                    )}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    {account.last_seen_at
                      ? new Date(account.last_seen_at).toLocaleString("ko-KR")
                      : "기록 없음"}
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    {new Date(account.created_at).toLocaleDateString("ko-KR")}
                  </td>
                  <td className="px-4 py-4 text-right">
                    <Button
                      type="button"
                      variant={selectedUserId === account.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSelectedUserId(account.id)}
                    >
                      <Settings2 aria-hidden="true" />
                      관리
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {accounts.data && (
        <div className="mt-5 flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            총 {accounts.data.total.toLocaleString("ko-KR")}명 · {page + 1}/{totalPages}페이지
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="이전 페이지"
              disabled={page === 0}
              onClick={() => setPage((current) => current - 1)}
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="다음 페이지"
              disabled={(page + 1) * 25 >= accounts.data.total}
              onClick={() => setPage((current) => current + 1)}
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}

      {selectedAccount && (
        <TechnicalUserManagement
          accessToken={accessToken}
          account={selectedAccount}
          onClose={() => setSelectedUserId(null)}
          onChanged={() => void accounts.refetch()}
          onAccessExpired={onAccessExpired}
        />
      )}
    </section>
  );
}

function roleLabel(role: string) {
  if (role === "technical_admin") return "기술 관리자";
  if (role === "admin") return "관리자";
  if (role === "deputy") return "부관리자";
  return role;
}

function isExpiredAccessError(error: unknown) {
  return error instanceof Error && error.message.includes("기술 설정 잠금이 만료");
}

function StatusRow({
  label,
  ready,
  readyText,
}: {
  label: string;
  ready: boolean | undefined;
  readyText: string;
}) {
  const known = typeof ready === "boolean";
  return (
    <div className="grid min-h-16 items-center gap-2 border-b py-4 last:border-b-0 sm:grid-cols-[minmax(12rem,1fr)_auto]">
      <dt className="font-medium">{label}</dt>
      <dd
        className={`flex items-center gap-2 font-semibold ${known && !ready ? "text-destructive" : "text-foreground"}`}
      >
        {known ? (
          ready ? (
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-600" />
          ) : (
            <CircleAlert aria-hidden="true" className="h-4 w-4" />
          )
        ) : null}
        {known ? (ready ? readyText : "설정 필요") : "확인 중…"}
      </dd>
    </div>
  );
}

function TextRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid min-h-16 items-center gap-2 border-b py-4 last:border-b-0 sm:grid-cols-[minmax(12rem,1fr)_auto]">
      <dt className="font-medium">{label}</dt>
      <dd className={mono ? "break-all font-mono text-sm" : "font-semibold"}>{value}</dd>
    </div>
  );
}
