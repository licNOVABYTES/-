"use client";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Plus, Upload, Trash2, Award, Star, Coins } from "lucide-react";
import { RootState } from "@/lib/store";
import { userApi, aiApi } from "@/lib/api/client";
import { BadgeReveal } from "@/components/gamification/BadgeReveal";
import { CoinAnimation, useCoinAnimation } from "@/components/gamification/CoinAnimation";

const SPEC_TYPES = [
  { id: "GPA", label: "학점" },
  { id: "LANGUAGE", label: "어학 점수" },
  { id: "AWARD", label: "수상 이력" },
  { id: "CERTIFICATE", label: "자격증" },
  { id: "ACTIVITY", label: "대외활동" },
  { id: "PROJECT", label: "프로젝트" },
];

interface Spec {
  specId: string;
  specType: string;
  specName: string;
  numericValue?: number;
  organization?: string;
  grade?: string;
  verificationStatus: string;
  imageUrl?: string;
}

interface Badge {
  badgeId: string;
  badgeType: string;
  badgeLevel: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const { userId, nickname, totalPoints, planType } = useSelector((s: RootState) => s.auth);
  const [specs, setSpecs] = useState<Spec[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newBadge, setNewBadge] = useState<Badge | null>(null);
  const { coins, spawnCoins } = useCoinAnimation();

  const [form, setForm] = useState({
    specType: "AWARD",
    specName: "",
    numericValue: "",
    organization: "",
    grade: "",
  });
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  useEffect(() => {
    if (!userId) { router.push("/login"); return; }
    loadData();
  }, [userId]);

  const loadData = async () => {
    if (!userId) return;
    const [specsRes, badgesRes] = await Promise.all([
      userApi.getSpecs(userId),
      userApi.getBadges(userId),
    ]);
    setSpecs(specsRes.data);
    setBadges(badgesRes.data);
  };

  const handleAddSpec = async () => {
    if (!userId || !form.specName) return;

    let imageUrl;
    let ocrText;

    // Run OCR if file uploaded
    if (uploadFile) {
      const fd = new FormData();
      fd.append("file", uploadFile);
      try {
        const ocrRes = await aiApi.extractOcr(fd);
        ocrText = ocrRes.data.full_text;
        toast.success("OCR 텍스트 추출 완료");
      } catch {
        toast.error("OCR 처리 실패 - 스펙은 등록됩니다");
      }
    }

    try {
      await userApi.addSpec(userId, {
        specType: form.specType,
        specName: form.specName,
        numericValue: form.numericValue ? parseFloat(form.numericValue) : null,
        organization: form.organization,
        grade: form.grade,
        imageUrl,
      });

      // Simulate verification for demo (in production this happens after admin/AI review)
      if (uploadFile) {
        spawnCoins(100);
        setNewBadge({
          badgeId: "new",
          badgeType: form.specType,
          badgeLevel: form.organization?.includes("정부") ? "GOLD" : "SILVER",
        });
      }

      toast.success("스펙이 등록되었습니다!");
      setShowAddForm(false);
      setForm({ specType: "AWARD", specName: "", numericValue: "", organization: "", grade: "" });
      setUploadFile(null);
      loadData();
    } catch {
      toast.error("등록에 실패했습니다");
    }
  };

  const handleDeleteSpec = async (specId: string) => {
    if (!userId) return;
    await userApi.deleteSpec(userId, specId);
    setSpecs((prev) => prev.filter((s) => s.specId !== specId));
    toast.success("삭제되었습니다");
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      <CoinAnimation coins={coins} />

      {newBadge && (
        <BadgeReveal
          badgeType={newBadge.badgeType}
          badgeLevel={newBadge.badgeLevel as any}
          specName={form.specName}
          onClose={() => setNewBadge(null)}
        />
      )}

      {/* Profile header */}
      <div className="card mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">{nickname || "사용자"}</h1>
            <div className="flex items-center gap-3 mt-1">
              <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                planType === "PREMIUM"
                  ? "bg-purple-100 text-purple-700"
                  : "bg-slate-100 text-slate-600"
              }`}>
                {planType === "PREMIUM" ? "💎 프리미엄" : "무료 플랜"}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1.5 text-yellow-600 font-bold text-lg">
              🪙 {totalPoints?.toLocaleString() || 0}
            </div>
            <p className="text-xs text-slate-400">누적 포인트</p>
          </div>
        </div>

        {/* Badges */}
        {badges.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-medium text-slate-500 mb-2">획득 배지</p>
            <div className="flex flex-wrap gap-2">
              {badges.map((badge) => (
                <span
                  key={badge.badgeId}
                  className={
                    badge.badgeLevel === "GOLD" ? "badge-gold"
                    : badge.badgeLevel === "SILVER" ? "badge-silver"
                    : "badge-bronze"
                  }
                >
                  {badge.badgeLevel === "GOLD" ? "🥇" : badge.badgeLevel === "SILVER" ? "🥈" : "🥉"}
                  {badge.badgeType}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Specs section */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-semibold text-slate-800">내 스펙</h2>
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="btn-primary flex items-center gap-2 text-sm py-1.5 px-3"
          >
            <Plus className="w-4 h-4" /> 스펙 추가
          </button>
        </div>

        {/* Add spec form */}
        {showAddForm && (
          <div className="border border-primary-200 bg-primary-50 rounded-xl p-4 mb-4">
            <h3 className="font-medium text-slate-700 mb-3">새 스펙 등록</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-600">스펙 종류</label>
                <select
                  value={form.specType}
                  onChange={(e) => setForm({ ...form, specType: e.target.value })}
                  className="input-field mt-1"
                >
                  {SPEC_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">스펙명</label>
                <input
                  value={form.specName}
                  onChange={(e) => setForm({ ...form, specName: e.target.value })}
                  className="input-field mt-1"
                  placeholder="예: 삼성 청년 공모전 최우수상"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">수치값 (선택)</label>
                <input
                  type="number"
                  value={form.numericValue}
                  onChange={(e) => setForm({ ...form, numericValue: e.target.value })}
                  className="input-field mt-1"
                  placeholder="예: 3.8 (학점)"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">주최 기관 (선택)</label>
                <input
                  value={form.organization}
                  onChange={(e) => setForm({ ...form, organization: e.target.value })}
                  className="input-field mt-1"
                  placeholder="예: 삼성전자"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">수상 등급 (선택)</label>
                <input
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value })}
                  className="input-field mt-1"
                  placeholder="예: 최우수상, 1등"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">
                  증빙 파일 (OCR 자동 인증)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="input-field mt-1 py-1"
                />
                {uploadFile && (
                  <p className="text-xs text-green-600 mt-1">
                    ✓ {uploadFile.name} — OCR 자동 인증 예정
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={handleAddSpec} className="btn-primary">등록</button>
              <button onClick={() => setShowAddForm(false)} className="btn-secondary">취소</button>
            </div>
          </div>
        )}

        {/* Spec list */}
        {specs.length === 0 ? (
          <div className="text-center py-10 text-slate-400">
            <Award className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">아직 등록된 스펙이 없습니다</p>
            <p className="text-xs mt-1">스펙을 추가하면 합격 예측 정확도가 높아집니다</p>
          </div>
        ) : (
          <div className="space-y-3">
            {specs.map((spec) => (
              <div key={spec.specId} className="flex items-center justify-between py-3 border-b border-slate-100 last:border-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary-100 flex items-center justify-center">
                    <Star className="w-4 h-4 text-primary-600" />
                  </div>
                  <div>
                    <p className="font-medium text-slate-700 text-sm">{spec.specName}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-xs text-slate-400">
                        {SPEC_TYPES.find((t) => t.id === spec.specType)?.label || spec.specType}
                      </span>
                      <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                        spec.verificationStatus === "VERIFIED"
                          ? "bg-green-100 text-green-700"
                          : spec.verificationStatus === "PENDING"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-red-100 text-red-700"
                      }`}>
                        {spec.verificationStatus === "VERIFIED" ? "✓ 인증됨"
                         : spec.verificationStatus === "PENDING" ? "검토 중"
                         : "인증 거부"}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => handleDeleteSpec(spec.specId)}
                  className="p-1.5 text-slate-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
