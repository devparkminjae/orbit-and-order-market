import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, CircleAlert, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getTechnicalSystemStatus,
  setTechnicalPaymentAvailability,
} from "@/lib/technical-admin.functions";

export function TechnicalSettingsPage() {
  const queryClient = useQueryClient();
  const loadStatus = useServerFn(getTechnicalSystemStatus);
  const changePaymentAvailability = useServerFn(setTechnicalPaymentAvailability);
  const [changing, setChanging] = useState(false);
  const status = useQuery({
    queryKey: ["technicalSystemStatus"],
    queryFn: () => loadStatus(),
    refetchInterval: 30_000,
  });
  const paymentEnabled = status.data?.paymentEnabled === true;
  const paymentKnown = Boolean(status.data);

  async function togglePayment() {
    setChanging(true);
    try {
      const next = await changePaymentAvailability({ data: { enabled: !paymentEnabled } });
      queryClient.setQueryData(["technicalSystemStatus"], (current: typeof status.data) =>
        current ? { ...current, paymentEnabled: next.enabled, checkedAt: new Date().toISOString() } : current,
      );
      queryClient.setQueryData(["paymentAvailability"], next);
      toast.success(next.enabled ? "PayApp 결제를 켰습니다." : "PayApp 결제를 중단했습니다.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "설정을 변경하지 못했습니다.");
    } finally {
      setChanging(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
      <header className="border-b pb-8 lg:pb-10">
        <p className="font-mono text-sm font-semibold tracking-[0.12em] text-primary">SYSTEM</p>
        <h1 className="mt-3 text-3xl font-bold tracking-[-0.04em] sm:text-4xl">기술 설정</h1>
        <p className="mt-4 text-base text-muted-foreground">결제 연결과 서비스 상태를 관리합니다.</p>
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
              <span className={`h-2.5 w-2.5 rounded-full ${paymentKnown && paymentEnabled ? "bg-emerald-500" : "bg-muted-foreground"}`} />
              <div>
                <p className="font-semibold">{paymentKnown ? paymentEnabled ? "결제 사용 중" : "결제 중지됨" : "확인 중…"}</p>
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
            <p className="mt-4 text-sm font-medium text-destructive">결제 설정을 불러오지 못했습니다.</p>
          )}
        </div>
      </section>

      <section className="py-10 lg:py-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-[-0.02em]">연결 상태</h2>
            <p className="mt-3 text-base text-muted-foreground">비밀키 값은 표시하지 않고 설정 여부만 확인합니다.</p>
          </div>
          <Button type="button" variant="outline" disabled={status.isFetching} onClick={() => status.refetch()}>
            <RefreshCw aria-hidden="true" className={status.isFetching ? "animate-spin" : ""} />
            다시 확인
          </Button>
        </div>

        <dl className="mt-8 border-y">
          <StatusRow label="설정 DB" ready={status.data?.databaseReady} readyText="연결됨" />
          <StatusRow label="PayApp 인증 정보" ready={status.data?.payAppReady} readyText="설정됨" />
          <TextRow
            label="서비스 URL"
            value={status.data ? status.data.siteUrlMode === "fixed" ? "고정 주소 사용" : "현재 접속 주소 사용" : "확인 중…"}
          />
          <TextRow label="결제 통보 경로" value={status.data?.feedbackPath ?? "확인 중…"} mono />
          <TextRow
            label="마지막 확인"
            value={status.data?.checkedAt ? new Date(status.data.checkedAt).toLocaleString("ko-KR") : "확인 중…"}
          />
        </dl>
      </section>
    </main>
  );
}

function StatusRow({ label, ready, readyText }: { label: string; ready?: boolean; readyText: string }) {
  const known = typeof ready === "boolean";
  return (
    <div className="grid min-h-16 items-center gap-2 border-b py-4 last:border-b-0 sm:grid-cols-[minmax(12rem,1fr)_auto]">
      <dt className="font-medium">{label}</dt>
      <dd className={`flex items-center gap-2 font-semibold ${known && !ready ? "text-destructive" : "text-foreground"}`}>
        {known ? ready ? <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-600" /> : <CircleAlert aria-hidden="true" className="h-4 w-4" /> : null}
        {known ? ready ? readyText : "설정 필요" : "확인 중…"}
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
