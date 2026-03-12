"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import toast from "react-hot-toast";
import { RootState } from "@/lib/store";
import { userApi } from "@/lib/api/client";
import { CheckCircle } from "lucide-react";

const CATEGORIES = [
  { id: "it", label: "IT/개발", emoji: "💻" },
  { id: "design", label: "디자인/영상", emoji: "🎨" },
  { id: "marketing", label: "마케팅/홍보", emoji: "📣" },
  { id: "entrepreneurship", label: "창업/스타트업", emoji: "🚀" },
  { id: "science", label: "이공/과학", emoji: "🔬" },
  { id: "humanities", label: "인문/사회", emoji: "📚" },
  { id: "arts", label: "예술/문화", emoji: "🎭" },
  { id: "environment", label: "환경/사회공헌", emoji: "🌱" },
  { id: "finance", label: "금융/경제", emoji: "💰" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { userId } = useSelector((s: RootState) => s.auth);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const toggle = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleComplete = async () => {
    if (!userId) return;
    if (selected.length === 0) {
      toast.error("관심 분야를 1개 이상 선택해주세요");
      return;
    }

    setLoading(true);
    try {
      await userApi.completeOnboarding(userId);
      toast.success("완료! 맞춤 공모전을 추천드릴게요 🎉");
      router.push("/contests");
    } catch {
      toast.error("오류가 발생했습니다");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-blue-50 flex items-center justify-center px-4">
      <div className="card w-full max-w-2xl">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-slate-800 mb-2">관심 분야를 선택하세요</h1>
          <p className="text-slate-500">
            선택한 분야를 기반으로 맞춤 공모전을 추천해드립니다. (복수 선택 가능)
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-8">
          {CATEGORIES.map((cat) => {
            const isSelected = selected.includes(cat.id);
            return (
              <button
                key={cat.id}
                onClick={() => toggle(cat.id)}
                className={`relative p-4 rounded-xl border-2 text-center transition-all ${
                  isSelected
                    ? "border-primary-500 bg-primary-50 shadow-sm"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                {isSelected && (
                  <CheckCircle className="absolute top-2 right-2 w-4 h-4 text-primary-500" />
                )}
                <div className="text-2xl mb-1">{cat.emoji}</div>
                <div className="text-sm font-medium text-slate-700">{cat.label}</div>
              </button>
            );
          })}
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => router.push("/contests")}
            className="btn-secondary flex-1"
          >
            나중에 설정
          </button>
          <button
            onClick={handleComplete}
            disabled={loading || selected.length === 0}
            className="btn-primary flex-1 py-3"
          >
            {loading ? "저장 중..." : `선택 완료 (${selected.length}개)`}
          </button>
        </div>
      </div>
    </div>
  );
}
