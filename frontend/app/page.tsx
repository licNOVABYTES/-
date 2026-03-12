import Link from "next/link";
import { Trophy, Target, Star, TrendingUp, Shield, Zap } from "lucide-react";

export default function HomePage() {
  return (
    <main className="min-h-screen">
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-primary-600 via-primary-700 to-blue-900 text-white">
        <div className="max-w-6xl mx-auto px-6 py-24">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 bg-white/10 rounded-full px-4 py-1.5 text-sm mb-6">
              <Zap className="w-4 h-4" />
              AI 기반 합격 예측 플랫폼
            </div>
            <h1 className="text-5xl md:text-6xl font-bold mb-6 leading-tight">
              당신의 스펙으로<br />
              <span className="text-yellow-300">합격 확률</span>을 예측하세요
            </h1>
            <p className="text-xl text-blue-100 mb-10 max-w-2xl mx-auto">
              공모전·대외활동 큐레이션부터 AI 합격 예측, 맞춤 추천까지.
              당신의 스펙에 딱 맞는 공모전을 찾아드립니다.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/register" className="btn-primary bg-yellow-400 hover:bg-yellow-300 text-slate-900 text-lg px-8 py-3">
                무료로 시작하기
              </Link>
              <Link href="/contests" className="btn-secondary bg-white/10 hover:bg-white/20 border-white/30 text-white text-lg px-8 py-3">
                공모전 둘러보기
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold text-center mb-12 text-slate-800">
          왜 스펙업인가요?
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <FeatureCard
            icon={<Target className="w-8 h-8 text-primary-600" />}
            title="AI 합격 예측"
            description="학점, 어학 점수, 수상 이력 등 스펙을 입력하면 LightGBM 기반 AI가 합격 확률을 퍼센트로 계산해드립니다."
          />
          <FeatureCard
            icon={<Star className="w-8 h-8 text-yellow-500" />}
            title="맞춤 큐레이션"
            description="KeyBERT + 하이브리드 추천 알고리즘으로 당신의 관심사와 스펙에 최적화된 공모전을 추천합니다."
          />
          <FeatureCard
            icon={<Shield className="w-8 h-8 text-green-600" />}
            title="안전한 공모전 정보"
            description="KoBERT + SHAP 기반 AI가 위장 포교나 다단계 사기 공고를 자동으로 필터링합니다."
          />
          <FeatureCard
            icon={<Trophy className="w-8 h-8 text-orange-500" />}
            title="스펙 인증 배지"
            description="상장을 업로드하면 OCR로 자동 인증 후 골드/실버 배지가 부여됩니다."
          />
          <FeatureCard
            icon={<TrendingUp className="w-8 h-8 text-purple-600" />}
            title="레베뉴 쉐어"
            description="공모전을 등록하고 트래픽이 쌓이면 코인이 실시간으로 적립됩니다."
          />
          <FeatureCard
            icon={<Zap className="w-8 h-8 text-blue-500" />}
            title="심층 분석 리포트"
            description="프리미엄 회원은 약점 분석 레이더 차트와 개선 로드맵을 제공받습니다."
          />
        </div>
      </section>

      {/* CTA */}
      <section className="bg-slate-900 text-white py-20">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h2 className="text-4xl font-bold mb-4">지금 바로 시작하세요</h2>
          <p className="text-slate-400 text-lg mb-8">
            기본 합격 예측은 무료. 스펙을 등록하고 첫 예측을 받아보세요.
          </p>
          <Link href="/register" className="btn-primary text-lg px-10 py-4 bg-primary-500 hover:bg-primary-400">
            무료 회원가입
          </Link>
        </div>
      </section>
    </main>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="card hover:shadow-md transition-shadow">
      <div className="mb-4">{icon}</div>
      <h3 className="text-lg font-semibold mb-2 text-slate-800">{title}</h3>
      <p className="text-slate-600 text-sm leading-relaxed">{description}</p>
    </div>
  );
}
