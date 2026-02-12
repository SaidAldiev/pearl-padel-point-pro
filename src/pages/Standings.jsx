import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion } from 'framer-motion';
import { ArrowLeft, Trophy, Users, RefreshCw } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import LeaderboardRow from '@/components/standings/LeaderboardRow';
import DetailedStats from '@/components/standings/DetailedStats';

export default function Standings() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const urlParams = new URLSearchParams(window.location.search);
  const initialSport = urlParams.get('sport') || 'all';
  const [sportFilter, setSportFilter] = useState(initialSport);
  const [user, setUser] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullStartY, setPullStartY] = useState(0);
  const [pullDistance, setPullDistance] = useState(0);
  const contentRef = useRef(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: matches, isLoading: matchesLoading, refetch } = useQuery({
    queryKey: ['completedMatches', sportFilter],
    queryFn: async () => {
      if (sportFilter === 'all') {
        return base44.entities.Match.filter({ status: 'completed' });
      }
      return base44.entities.Match.filter({ status: 'completed', sport: sportFilter });
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    if (navigator.vibrate) navigator.vibrate(30);
    await refetch();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  // Pull to refresh handlers
  useEffect(() => {
    const handleTouchStart = (e) => {
      if (contentRef.current?.scrollTop === 0) {
        setPullStartY(e.touches[0].clientY);
      }
    };

    const handleTouchMove = (e) => {
      if (pullStartY > 0 && contentRef.current?.scrollTop === 0) {
        const distance = e.touches[0].clientY - pullStartY;
        if (distance > 0 && distance < 150) {
          setPullDistance(distance);
        }
      }
    };

    const handleTouchEnd = () => {
      if (pullDistance > 80) {
        handleRefresh();
      }
      setPullStartY(0);
      setPullDistance(0);
    };

    const ref = contentRef.current;
    if (ref) {
      ref.addEventListener('touchstart', handleTouchStart);
      ref.addEventListener('touchmove', handleTouchMove);
      ref.addEventListener('touchend', handleTouchEnd);
    }

    return () => {
      if (ref) {
        ref.removeEventListener('touchstart', handleTouchStart);
        ref.removeEventListener('touchmove', handleTouchMove);
        ref.removeEventListener('touchend', handleTouchEnd);
      }
    };
  }, [pullStartY, pullDistance]);

  // Calculate leaderboard and detailed stats from matches
  const calculateLeaderboard = () => {
    if (!matches) return [];

    const playerStats = {};

    // Sort matches by date
    const sortedMatches = [...matches].sort((a, b) => 
      new Date(a.created_date) - new Date(b.created_date)
    );

    sortedMatches.forEach(match => {
      const allPlayers = [
        ...(match.team1_players || []).map(p => ({ name: p, team: 'team1' })),
        ...(match.team2_players || []).map(p => ({ name: p, team: 'team2' }))
      ];

      allPlayers.forEach(({ name, team }) => {
        if (!name) return;
        
        const key = name.toLowerCase().trim();
        if (!playerStats[key]) {
          playerStats[key] = {
            nickname: name,
            full_name: name,
            matches_played: 0,
            matches_won: 0,
            total_points_scored: 0,
            biggestWin: null,
            currentStreak: 0,
            longestWinStreak: 0,
            longestUnbeatenRun: 0,
            tempWinStreak: 0,
            tempUnbeatenStreak: 0,
            weeklyWins: 0,
            weeklyLosses: 0,
            results: []
          };
        }

        const stats = playerStats[key];
        stats.matches_played += 1;
        
        const won = match.winner === team;
        const draw = !match.winner;
        
        stats.results.push(won ? 'W' : draw ? 'D' : 'L');

        if (won) {
          stats.matches_won += 1;
          stats.tempWinStreak += 1;
          stats.tempUnbeatenStreak += 1;
          
          const scoreDiff = team === 'team1' 
            ? match.team1_sets - match.team2_sets 
            : match.team2_sets - match.team1_sets;
          
          if (!stats.biggestWin || scoreDiff > stats.biggestWin) {
            stats.biggestWin = `${scoreDiff}-0`;
          }

          // Weekly stats (last 7 days)
          const matchDate = new Date(match.created_date);
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);
          if (matchDate >= weekAgo) {
            stats.weeklyWins += 1;
          }
        } else if (!draw) {
          stats.tempWinStreak = 0;
          stats.tempUnbeatenStreak = 0;

          const matchDate = new Date(match.created_date);
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);
          if (matchDate >= weekAgo) {
            stats.weeklyLosses += 1;
          }
        } else {
          stats.tempWinStreak = 0;
          stats.tempUnbeatenStreak += 1;
        }

        if (stats.tempWinStreak > stats.longestWinStreak) {
          stats.longestWinStreak = stats.tempWinStreak;
        }
        if (stats.tempUnbeatenStreak > stats.longestUnbeatenRun) {
          stats.longestUnbeatenRun = stats.tempUnbeatenStreak;
        }

        if (team === 'team1') {
          stats.total_points_scored += match.total_points_team1 || 0;
        } else {
          stats.total_points_scored += match.total_points_team2 || 0;
        }
      });
    });

    // Calculate current streak
    Object.values(playerStats).forEach(stats => {
      const results = stats.results;
      let currentStreak = 0;
      for (let i = results.length - 1; i >= 0; i--) {
        if (results[i] === 'W') currentStreak++;
        else if (results[i] === 'L') currentStreak--;
        else break;
      }
      stats.currentStreak = currentStreak;
    });

    return Object.values(playerStats)
      .sort((a, b) => {
        if (b.matches_won !== a.matches_won) {
          return b.matches_won - a.matches_won;
        }
        const aRate = a.matches_played > 0 ? a.matches_won / a.matches_played : 0;
        const bRate = b.matches_played > 0 ? b.matches_won / b.matches_played : 0;
        return bRate - aRate;
      });
  };

  const leaderboard = calculateLeaderboard();

  // Get current user's detailed stats
  const userStats = user ? leaderboard.find(p => 
    p.nickname.toLowerCase().includes(user.email?.toLowerCase()) ||
    p.nickname.toLowerCase().includes(user.nickname?.toLowerCase())
  ) : null;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-lime-950 text-white"
      ref={contentRef}
    >
      {/* Pull to refresh indicator */}
      {pullDistance > 0 && (
        <div 
          className="absolute top-0 left-0 right-0 flex justify-center items-center z-50 transition-all"
          style={{ 
            height: `${Math.min(pullDistance, 80)}px`,
            opacity: pullDistance / 80
          }}
        >
          <RefreshCw className={`w-6 h-6 text-lime-400 ${pullDistance > 80 ? 'animate-spin' : ''}`} />
        </div>
      )}
      
      <div className="max-w-lg mx-auto px-4 py-6 pb-24" style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top))' }}>
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate(-1)}
            className="text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-2xl font-bold flex-1">Standings</h1>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="text-slate-400 hover:text-white"
          >
            <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        {/* Filters */}
        <div className="mb-6">
          <Tabs value={sportFilter} onValueChange={setSportFilter}>
            <TabsList className="bg-slate-800/50 border border-slate-700/50 p-1 w-full">
              <TabsTrigger value="all" className="flex-1 data-[state=active]:bg-slate-700">All</TabsTrigger>
              <TabsTrigger value="padel" className="flex-1 data-[state=active]:bg-slate-700">🎾 Padel</TabsTrigger>
              <TabsTrigger value="mini_football" className="flex-1 data-[state=active]:bg-slate-700">⚽</TabsTrigger>
              <TabsTrigger value="basketball_3x3" className="flex-1 data-[state=active]:bg-slate-700">🏀</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* Your Detailed Stats */}
        {userStats && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6"
          >
            <h3 className="text-sm font-semibold text-slate-400 mb-3">Your Performance</h3>
            <DetailedStats playerStats={userStats} />
          </motion.div>
        )}

        {/* Ad Space */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="mb-6 h-20 bg-slate-800/30 rounded-2xl border border-slate-700/50 flex items-center justify-center shadow-lg"
        >
          <span className="text-slate-600 text-sm">Ad Space</span>
        </motion.div>

        {/* Leaderboard */}
        {matchesLoading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => (
              <Skeleton key={i} className="h-20 rounded-2xl bg-slate-800/50" />
            ))}
          </div>
        ) : leaderboard.length > 0 ? (
          <motion.div 
            className="space-y-3"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {leaderboard.map((player, idx) => (
              <LeaderboardRow 
                key={player.nickname} 
                rank={idx + 1} 
                player={player}
                index={idx}
              />
            ))}
          </motion.div>
        ) : (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-8 h-8 text-slate-600" />
            </div>
            <p className="text-slate-400 mb-2">No standings yet</p>
            <p className="text-slate-500 text-sm">Complete some matches to build the leaderboard!</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}