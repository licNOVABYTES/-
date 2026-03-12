"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { contestApi } from "@/lib/api/client";
import { Search, Filter, Calendar, Building2, Trophy } from "lucide-react";

const CATEGORIES = [
  { id: "", label: "전체" },
  { id: "it", label: "IT/개발" },
  { id: "design", label: "디자인" },
  { id: "marketing", label: "마케팅" },
  { id: "entrepreneurship", label: "창업" },
  { id: "science", label: "이공/과학" },
  { id: "arts", label: "예술/문화" },
];

interface Contest {
  contestId: string;
  title: string;
  category: string;
  organizer: string;
  deadline: string;
  prize: string;
  viewCount: number;
}

export default function ContestsPage() {
  const [contests, setContests] = useState<Contest[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  useEffect(() => {
    const fetchContests = async () => {
      setLoading(true);
      try {
        const res = await contestApi.list({ category: category || undefined, page, size: 20 });
        setContests(res.data.content);
        setTotalPages(res.data.totalPages);
      } catch {
        // fallback to empty
      } finally {
        setLoading(false);
      }
    };
    fetchContests();
  }, [category, page]);

  const filteredContests = search
    ? contests.filter((c) =>
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.organizer.toLowerCase().includes(search.toLowerCase())
      )
    : contests;

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-800 mb-2">공모전 탐색</h1>
        <p className="text-slate-500">AI가 추천하는 맞춤 공모전을 찾아보세요</p>
      </div>

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="공모전 검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 mb-6">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => { setCategory(cat.id); setPage(0); }}
            className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
              category === cat.id
                ? "bg-primary-600 text-white"
                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Contest Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card animate-pulse">
              <div className="h-4 bg-slate-200 rounded w-3/4 mb-3" />
              <div className="h-3 bg-slate-200 rounded w-1/2 mb-2" />
              <div className="h-3 bg-slate-200 rounded w-2/3" />
            </div>
          ))}
        </div>
      ) : filteredContests.length === 0 ? (
        <div className="text-center py-20 text-slate-400">
          <Trophy className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>해당하는 공모전이 없습니다</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredContests.map((contest) => (
            <ContestCard key={contest.contestId} contest={contest} />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center gap-2 mt-8">
          {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => (
            <button
              key={i}
              onClick={() => setPage(i)}
              className={`w-9 h-9 rounded-lg text-sm font-medium ${
                page === i ? "bg-primary-600 text-white" : "bg-white text-slate-600 border border-slate-200"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ContestCard({ contest }: { contest: Contest }) {
  const daysLeft = contest.deadline
    ? Math.ceil((new Date(contest.deadline).getTime() - Date.now()) / 86400000)
    : null;

  return (
    <Link href={`/contests/${contest.contestId}`}>
      <div className="card hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer h-full">
        <div className="flex items-start justify-between mb-3">
          <span className="text-xs font-medium bg-primary-100 text-primary-700 px-2.5 py-0.5 rounded-full">
            {contest.category}
          </span>
          {daysLeft !== null && (
            <span className={`text-xs font-medium ${daysLeft <= 7 ? "text-red-500" : "text-slate-400"}`}>
              D-{daysLeft}
            </span>
          )}
        </div>

        <h3 className="font-semibold text-slate-800 mb-2 line-clamp-2 leading-snug">
          {contest.title}
        </h3>

        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
          <Building2 className="w-3.5 h-3.5" />
          {contest.organizer}
        </div>

        {contest.prize && (
          <div className="flex items-center gap-1.5 text-xs text-amber-600 font-medium mt-2">
            <Trophy className="w-3.5 h-3.5" />
            {contest.prize}
          </div>
        )}

        <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-3">
          <Calendar className="w-3.5 h-3.5" />
          {contest.deadline || "마감일 미정"}
        </div>
      </div>
    </Link>
  );
}
