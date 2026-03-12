"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  Building2, Calendar, Trophy, Eye, Target, ArrowRight, Lock,
} from "lucide-react";
import { RadialBarChart, RadialBar, ResponsiveContainer, Cell } from "recharts";
import { RootState } from "@/lib/store";
import { contestApi, userApi, aiApi } from "@/lib/api/client";

interface Contest {
  contestId: string;
  title: string;
  description: string;
  category: string;
  organizer: string;
  organizerType: string;
  prize: string;
  deadline: string;
  viewCount: number;
  externalUrl: string;
  requiredSpecs: Record<string, any>;
}

interface PredictionResult {
  probability: number;
  isColdStart: boolean;
  dimensionScores: Record<string, number>;
  message?: string;
}

export default function ContestDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { userId, planType } = useSelector((s: RootState) => s.auth);
  const [contest, setContest] = useState<Contest | null>(null);
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [loadingPrediction, setLoadingPrediction] = useState(false);

  useEffect(() => {
    if (!id) return;
    contestApi.getById(id as string).then((res) => setContest(res.data));
  }, [id]);

  const runPrediction = async () => {
    if (!userId || !contest) {
      toast.error("로그인 후 이용 가능합니다");
      return;
    }
    setLoadingPrediction(true);
    try {
      const specsRes = await userApi.getSpecs(userId);
      const predRes = await aiApi.predictAcceptance({
        user_id: userId,
        contest_id: contest.contestId,
        user_specs: specsRes.data,
        contest_required_specs: contest.requiredSpecs,
      });
      setPrediction(predRes.data);
    } catch (err: any) {
      toast.error("예측 중 오류가 발생했습니다");
    } finally {
      setLoadingPrediction(false);
    }
  };

  if (!contest) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-slate-200 rounded w-3/4" />
          <div className="h-4 bg-slate-200 rounded w-1/2" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main content */}
        <div className="lg:col-span-2 space-y-6">
          <div>
            <span className="text-xs font-medium bg-primary-100 text-primary-700 px-2.5 py-0.5 rounded-full">
              {contest.category}
            </span>
            <h1 className="text-2xl font-bold text-slate-800 mt-3 leading-tight">
              {contest.title}
            </h1>
          </div>

          <div className="flex flex-wrap gap-4 text-sm text-slate-600">
            <span className="flex items-center gap-1.5">
              <Building2 className="w-4 h-4" /> {contest.organizer}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" /> {contest.deadline || "미정"}
            </span>
            {contest.prize && (
              <span className="flex items-center gap-1.5 text-amber-600 font-medium">
                <Trophy className="w-4 h-4" /> {contest.prize}
              </span>
            )}
            <span className="flex items-center gap-1.5 text-slate-400">
              <Eye className="w-4 h-4" /> {contest.viewCount.toLocaleString()}회
            </span>
          </div>

          <div className="card">
            <h2 className="font-semibold text-slate-700 mb-3">공모전 소개</h2>
            <p className="text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">
              {contest.description}
            </p>
          </div>

          {contest.externalUrl && (
            <a
              href={contest.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary inline-flex items-center gap-2"
            >
              공식 사이트 방문 <ArrowRight className="w-4 h-4" />
            </a>
          )}
        </div>

        {/* Sidebar: prediction */}
        <div className="space-y-4">
          <div className="card">
            <div className="flex items-center gap-2 mb-4">
              <Target className="w-5 h-5 text-primary-600" />
              <h2 className="font-semibold text-slate-700">AI 합격 예측</h2>
            </div>

            {prediction ? (
              <PredictionDisplay prediction={prediction} isPremium={planType === "PREMIUM"} />
            ) : (
              <div className="text-center">
                <p className="text-sm text-slate-500 mb-4">
                  내 스펙 기반으로 합격 확률을 예측해드립니다
                </p>
                <button
                  onClick={runPrediction}
                  disabled={loadingPrediction}
                  className="btn-primary w-full"
                >
                  {loadingPrediction ? "분석 중..." : "합격 예측 시작"}
                </button>
                {!userId && (
                  <p className="text-xs text-slate-400 mt-2">
                    <Link href="/login" className="text-primary-600 hover:underline">로그인</Link> 후 이용 가능
                  </p>
                )}
              </div>
            )}
          </div>

          {prediction && (
            <div className="card text-center bg-primary-50 border-primary-200">
              <p className="text-xs text-primary-700 font-medium">
                {prediction.isColdStart
                  ? "※ 역량 적합도 기반 추정 (데이터 축적 중)"
                  : "※ LightGBM 기반 합격 예측 결과"}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PredictionDisplay({
  prediction,
  isPremium,
}: {
  prediction: PredictionResult;
  isPremium: boolean;
}) {
  const gaugeData = [{ value: prediction.probability }];
  const color =
    prediction.probability >= 70 ? "#22c55e"
    : prediction.probability >= 40 ? "#f59e0b"
    : "#ef4444";

  return (
    <div>
      {/* Gauge chart */}
      <div className="h-36 -mb-4">
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            cx="50%"
            cy="80%"
            innerRadius="60%"
            outerRadius="100%"
            barSize={12}
            data={gaugeData}
            startAngle={180}
            endAngle={0}
          >
            <RadialBar
              background={{ fill: "#e2e8f0" }}
              dataKey="value"
              cornerRadius={6}
            >
              <Cell fill={color} />
            </RadialBar>
          </RadialBarChart>
        </ResponsiveContainer>
      </div>

      <div className="text-center mb-4">
        <span className="text-4xl font-bold" style={{ color }}>
          {prediction.probability}%
        </span>
        <p className="text-xs text-slate-500 mt-1">합격 예측 확률</p>
      </div>

      {/* Dimension scores (Premium only) */}
      {isPremium ? (
        <div className="space-y-2">
          {Object.entries(prediction.dimensionScores).map(([key, val]) => (
            <div key={key}>
              <div className="flex justify-between text-xs text-slate-600 mb-1">
                <span>{DIMENSION_LABELS[key] || key}</span>
                <span className="font-medium">{val}%</span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full">
                <div
                  className="h-full bg-primary-500 rounded-full transition-all"
                  style={{ width: `${val}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative mt-3">
          <div className="blur-sm pointer-events-none space-y-2">
            {Object.entries(prediction.dimensionScores).map(([key, val]) => (
              <div key={key} className="flex justify-between text-xs">
                <span>{DIMENSION_LABELS[key] || key}</span>
                <span>{val}%</span>
              </div>
            ))}
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 rounded">
            <Lock className="w-5 h-5 text-slate-400 mb-1" />
            <p className="text-xs text-slate-600 font-medium">프리미엄 전용</p>
            <Link
              href="/upgrade"
              className="text-xs text-primary-600 hover:underline mt-0.5"
            >
              업그레이드
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

const DIMENSION_LABELS: Record<string, string> = {
  gpa: "학점",
  language: "어학",
  awards: "수상 이력",
  activities: "대외활동",
  certificates: "자격증",
};
