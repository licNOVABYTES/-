"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Star, Award, Zap } from "lucide-react";

interface BadgeRevealProps {
  badgeType: string;
  badgeLevel: "GOLD" | "SILVER" | "BRONZE";
  specName: string;
  onClose?: () => void;
}

const LEVEL_STYLES = {
  GOLD: {
    bg: "from-yellow-400 to-amber-500",
    text: "text-yellow-900",
    label: "골드",
    emoji: "🥇",
  },
  SILVER: {
    bg: "from-slate-300 to-slate-400",
    text: "text-slate-800",
    label: "실버",
    emoji: "🥈",
  },
  BRONZE: {
    bg: "from-orange-300 to-orange-400",
    text: "text-orange-900",
    label: "브론즈",
    emoji: "🥉",
  },
};

export function BadgeReveal({ badgeType, badgeLevel, specName, onClose }: BadgeRevealProps) {
  const [showParticles, setShowParticles] = useState(false);
  const style = LEVEL_STYLES[badgeLevel] || LEVEL_STYLES.BRONZE;

  useEffect(() => {
    setShowParticles(true);
    const timer = setTimeout(() => setShowParticles(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="bg-white rounded-2xl p-8 max-w-sm w-full text-center shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Animated badge */}
          <motion.div
            animate={{ scale: [1, 1.1, 1] }}
            transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
            className={`w-24 h-24 mx-auto rounded-full bg-gradient-to-br ${style.bg} flex items-center justify-center shadow-lg mb-4`}
          >
            <span className="text-4xl">{style.emoji}</span>
          </motion.div>

          {/* Particles */}
          {showParticles && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl">
              {Array.from({ length: 12 }).map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 1, y: 0, x: 0 }}
                  animate={{
                    opacity: 0,
                    y: -100 - Math.random() * 50,
                    x: (Math.random() - 0.5) * 200,
                  }}
                  transition={{ duration: 1.5, delay: i * 0.05 }}
                  className="absolute bottom-1/2 left-1/2 w-2 h-2 rounded-full"
                  style={{
                    background: ["#fbbf24", "#60a5fa", "#34d399", "#f87171"][i % 4],
                  }}
                />
              ))}
            </div>
          )}

          <h2 className="text-xl font-bold text-slate-800 mb-1">
            배지 획득! 🎉
          </h2>
          <p className={`text-lg font-semibold mb-2`}>
            {style.label} 레벨 인증 배지
          </p>
          <p className="text-slate-500 text-sm mb-2">
            <strong>{specName}</strong> 스펙이 인증되었습니다
          </p>
          <div className="flex items-center justify-center gap-1 text-yellow-600 text-sm font-medium mb-6">
            <Zap className="w-4 h-4" />
            +100 포인트 적립!
          </div>

          <button
            onClick={onClose}
            className="btn-primary w-full"
          >
            확인
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
