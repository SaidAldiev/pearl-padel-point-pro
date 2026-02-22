import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion } from 'framer-motion';
import { 
  ArrowLeft, 
  Trophy, 
  Target, 
  TrendingUp, 
  Flame,
  Award,
  Zap
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import StatCard from '@/components/stats/StatCard';

export default function Statistics() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
  }, []);

  const { data: matches, isLoading } = useQuery({
    queryKey: ['allMatches'],
    queryFn: () => base44.entities.Match.filter({ status: 'completed' }),
  });

  const { data: playerProfile } = useQuery({
    queryKey: ['myPlayerProfile', user?.email],
    queryFn: () => base44.entities.Player.filter({ email: user.email }),
    enabled: !!user?.email,
    select: (res) => res?.[0] || null,
  });

  // Calculate user stats
  const calculateStats = () => {
    if (!matches || !user) return null;

    let wins = 0;
    let losses = 0;
    let gamePointsWon = 0;
    let gamePointsConceded = 0;

    // Identity checks: prefer player_id match, fallback to name/email string
    const myPlayerId = playerProfile?.id;
    const userIdentifiers = [
      user.email?.toLowerCase(),
      user.full_name?.toLowerCase(),
    ].filter(Boolean);

    const teamContainsMe = (refs, nameFallback) => {
      // Primary: check player_id in refs
      if (myPlayerId && refs?.some(r => r.player_id === myPlayerId)) return true;
      // Fallback: name string matching (for older matches without refs)
      return (nameFallback || []).some(n =>
        userIdentifiers.some(id => n.toLowerCase().includes(id))
      );
    };

    matches.forEach(match => {
      const isTeam1 = teamContainsMe(match.team1_player_refs, match.team1_players);
      const isTeam2 = teamContainsMe(match.team2_player_refs, match.team2_players);
      if (!isTeam1 && !isTeam2) return;

      if (isTeam1) {
        if (match.winner === 'team1') wins++;
        else if (match.winner === 'team2') losses++;
      } else {
        if (match.winner === 'team2') wins++;
        else if (match.winner === 'team1') losses++;
      }

      if (match.point_log?.length) {
        match.point_log.forEach(entry => {
          const myTeam = isTeam1 ? 'team1' : 'team2';
          if (entry.team === myTeam) gamePointsWon++;
          else gamePointsConceded++;
        });
      } else {
        if (isTeam1) {
          gamePointsWon += match.total_points_team1 || 0;
          gamePointsConceded += match.total_points_team2 || 0;
        } else {
          gamePointsWon += match.total_points_team2 || 0;
          gamePointsConceded += match.total_points_team1 || 0;
        }
      }
    });

    const totalMatches = wins + losses;
    const winRate = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;

    return { wins, losses, totalMatches, winRate, gamePointsWon, gamePointsConceded, pointDifferential: gamePointsWon - gamePointsConceded };
  };

  const stats = calculateStats();

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-lime-950 text-white">
      <div className="max-w-lg mx-auto px-4 py-6 pb-24">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate(createPageUrl('Home'))}
            className="text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-2xl font-bold">Your Statistics</h1>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-4">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <Skeleton key={i} className="h-32 rounded-2xl bg-slate-800/50" />
            ))}
          </div>
        ) : stats ? (
          <div className="space-y-4">
            {/* Main Stats */}
            <div className="grid grid-cols-2 gap-4">
              <StatCard
                icon={Trophy}
                label="Matches Won"
                value={stats.wins}
                color="green"
                delay={0}
              />
              <StatCard
                icon={Target}
                label="Matches Played"
                value={stats.totalMatches}
                color="blue"
                delay={0.05}
              />
              <StatCard
                icon={TrendingUp}
                label="Win Rate"
                value={`${stats.winRate}%`}
                color={stats.winRate >= 50 ? "lime" : "yellow"}
                delay={0.1}
              />
              <StatCard
                icon={Flame}
                label="Losses"
                value={stats.losses}
                color="yellow"
                delay={0.15}
              />
            </div>

            {/* Points Stats */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700/50"
            >
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Zap className="w-5 h-5 text-yellow-400" />
                Points Breakdown
              </h3>
              <div className="grid grid-cols-3 gap-4 text-center mb-4">
                <div>
                  <p className="text-2xl font-bold text-emerald-300">{stats.gamePointsWon}</p>
                  <p className="text-xs text-slate-500">Won</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-red-400">{stats.gamePointsConceded}</p>
                  <p className="text-xs text-slate-500">Conceded</p>
                </div>
                <div>
                  <p className={`text-2xl font-bold ${stats.pointDifferential >= 0 ? 'text-lime-300' : 'text-red-400'}`}>
                    {stats.pointDifferential >= 0 ? '+' : ''}{stats.pointDifferential}
                  </p>
                  <p className="text-xs text-slate-500">Differential</p>
                </div>
              </div>
              {stats.gamePointsWon + stats.gamePointsConceded > 0 && (
                <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-emerald-400 to-lime-400 h-2 rounded-full transition-all"
                    style={{ width: `${Math.round((stats.gamePointsWon / (stats.gamePointsWon + stats.gamePointsConceded)) * 100)}%` }}
                  />
                </div>
              )}
              {stats.gamePointsWon + stats.gamePointsConceded > 0 && (
                <p className="text-center text-xs text-slate-500 mt-1">
                  {Math.round((stats.gamePointsWon / (stats.gamePointsWon + stats.gamePointsConceded)) * 100)}% game points win rate
                </p>
              )}
            </motion.div>

            {/* Performance Badge */}
            {stats.totalMatches >= 5 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.3 }}
                className={`p-6 rounded-2xl text-center ${
                  stats.winRate >= 60 
                    ? 'bg-gradient-to-br from-lime-400/20 to-emerald-500/10 border border-lime-400/30'
                    : stats.winRate >= 40
                    ? 'bg-gradient-to-br from-emerald-500/20 to-green-500/10 border border-emerald-500/30'
                    : 'bg-gradient-to-br from-slate-500/20 to-slate-500/10 border border-slate-500/30'
                }`}
              >
                <Award className={`w-12 h-12 mx-auto mb-3 ${
                  stats.winRate >= 60 ? 'text-lime-300' : 
                  stats.winRate >= 40 ? 'text-emerald-300' : 'text-slate-400'
                }`} />
                <p className="font-semibold text-white">
                  {stats.winRate >= 60 ? 'Champion Player!' : 
                   stats.winRate >= 40 ? 'Rising Star' : 'Keep Practicing!'}
                </p>
                <p className="text-sm text-slate-400 mt-1">
                  Based on {stats.totalMatches} matches
                </p>
              </motion.div>
            )}
          </div>
        ) : (
          <div className="text-center py-16">
            <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Target className="w-8 h-8 text-slate-600" />
            </div>
            <p className="text-slate-400 mb-2">No stats yet</p>
            <p className="text-slate-500 text-sm">Play some matches to see your statistics!</p>
          </div>
        )}
      </div>
    </div>
  );
}