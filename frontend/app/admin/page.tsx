"use client";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Shield, CheckCircle, XCircle, AlertTriangle } from "lucide-react";
import { RootState } from "@/lib/store";
import { contestApi } from "@/lib/api/client";

interface Contest {
  contestId: string;
  title: string;
  organizer: string;
  status: string;
  aiFraudScore: number;
  shapHighlights?: Array<{ text: string; weight: number }>;
  createdAt: string;
}

export default function AdminDashboard() {
  const router = useRouter();
  const { role } = useSelector((s: RootState) => s.auth);
  const [pending, setPending] = useState<Contest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (role !== "ADMIN") {
      router.push("/");
      return;
    }
    loadPending();
  }, [role]);

  const loadPending = async () => {
    setLoading(true);
    try {
      const res = await contestApi.listPending();
      setPending(res.data.content || []);
    } catch {
      toast.error("데이터를 불러오지 못했습니다");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (contestId: string) => {
    await contestApi.approve(contestId);
    setPending((prev) => prev.filter((c) => c.contestId !== contestId));
    toast.success("승인되었습니다");
  };

  const handleReject = async (contestId: string) => {
    await contestApi.reject(contestId);
    setPending((prev) => prev.filter((c) => c.contestId !== contestId));
    toast.success("거부되었습니다");
  };

  const fraudColor = (score: number) => {
    if (score >= 0.6) return "text-red-600 bg-red-50";
    if (score >= 0.3) return "text-yellow-600 bg-yellow-50";
    return "text-green-600 bg-green-50";
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      <div className="flex items-center gap-3 mb-8">
        <Shield className="w-7 h-7 text-primary-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-800">관리자 대시보드</h1>
          <p className="text-slate-500 text-sm">공모전 검토 및 유해성 분석</p>
        </div>
        <div className="ml-auto bg-primary-100 text-primary-700 text-sm font-medium px-3 py-1 rounded-full">
          검토 대기 {pending.length}건
        </div>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card animate-pulse">
              <div className="h-5 bg-slate-200 rounded w-3/4 mb-3" />
              <div className="h-4 bg-slate-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : pending.length === 0 ? (
        <div className="text-center py-20">
          <CheckCircle className="w-12 h-12 text-green-400 mx-auto mb-3" />
          <p className="text-slate-500">검토 대기 중인 공모전이 없습니다</p>
        </div>
      ) : (
        <div className="space-y-4">
          {pending.map((contest) => (
            <div key={contest.contestId} className="card">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-semibold text-slate-800">{contest.title}</h3>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${fraudColor(contest.aiFraudScore || 0)}`}>
                      위험도 {((contest.aiFraudScore || 0) * 100).toFixed(0)}%
                    </span>
                  </div>
                  <p className="text-sm text-slate-500">{contest.organizer}</p>
                </div>
                <div className="flex gap-2 ml-4">
                  <button
                    onClick={() => handleApprove(contest.contestId)}
                    className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <CheckCircle className="w-4 h-4" /> 승인
                  </button>
                  <button
                    onClick={() => handleReject(contest.contestId)}
                    className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
                  >
                    <XCircle className="w-4 h-4" /> 거부
                  </button>
                </div>
              </div>

              {/* SHAP highlights */}
              {contest.shapHighlights && contest.shapHighlights.length > 0 && (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                  <div className="flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                    <span className="text-xs font-semibold text-amber-700">AI 의심 키워드</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {contest.shapHighlights.map((highlight, i) => {
                      const opacity = Math.min(highlight.weight * 2, 1);
                      const hue = opacity > 0.5 ? 0 : 30; // red for high weight, orange for medium
                      return (
                        <span
                          key={i}
                          className="text-xs font-medium px-2 py-0.5 rounded border"
                          style={{
                            backgroundColor: `hsla(${hue}, 90%, 95%, ${opacity})`,
                            borderColor: `hsla(${hue}, 80%, 75%, ${opacity})`,
                            color: `hsla(${hue}, 70%, 30%, 1)`,
                          }}
                          title={`SHAP weight: ${highlight.weight.toFixed(3)}`}
                        >
                          {highlight.text}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-2 text-xs text-slate-400">
                등록일: {new Date(contest.createdAt).toLocaleString("ko-KR")}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
