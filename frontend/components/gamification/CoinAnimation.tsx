"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Coin {
  id: number;
  x: number;
  points: number;
}

export function useCoinAnimation() {
  const [coins, setCoins] = useState<Coin[]>([]);
  let counter = 0;

  const spawnCoins = useCallback((points: number, containerRef?: React.RefObject<HTMLElement>) => {
    const newCoins: Coin[] = Array.from({ length: Math.min(points / 10, 5) }).map(() => ({
      id: ++counter,
      x: Math.random() * 80 + 10, // 10-90% horizontal position
      points,
    }));
    setCoins((prev) => [...prev, ...newCoins]);
    setTimeout(() => {
      setCoins((prev) => prev.filter((c) => !newCoins.find((n) => n.id === c.id)));
    }, 2000);
  }, []);

  return { coins, spawnCoins };
}

interface CoinAnimationProps {
  coins: Coin[];
}

export function CoinAnimation({ coins }: CoinAnimationProps) {
  return (
    <div className="fixed bottom-8 right-8 pointer-events-none z-40">
      <AnimatePresence>
        {coins.map((coin) => (
          <motion.div
            key={coin.id}
            initial={{ opacity: 1, y: 0, x: 0, scale: 1 }}
            animate={{ opacity: 0, y: -120, scale: 0.6 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: "easeOut" }}
            className="absolute bottom-0 flex items-center gap-1 bg-yellow-400 text-yellow-900 font-bold text-sm px-2.5 py-1 rounded-full shadow-lg"
            style={{ left: `${coin.x - 50}%` }}
          >
            🪙 +{coin.points}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
