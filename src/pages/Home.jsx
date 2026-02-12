import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { 
  Plus, 
  History, 
  Trophy, 
  BarChart3, 
  Zap,
  ChevronRight,
  Users,
  UserPlus,
  LogIn,
  Play,
  TrendingUp,
  Calendar
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import MatchCard from '@/components/match/MatchCard';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export default function Home() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [selectedSport, setSelectedSport] = useState('padel');

  useEffect(() => {
    base44.auth.me().then(u => {
      setUser(u);
      setSelectedSport(u?.favorite_sport || 'padel');
    }).catch(() => {});
  }, []);

  const { data: recentMatches, isLoading } = useQuery({
    queryKey: ['recentMatches', selectedSport],
    queryFn: () => base44.entities.Match.filter({ sport: selectedSport, status: 'completed' }, '-created_date', 3),
  });

  const { data: liveMatches } = useQuery({
    queryKey: ['liveMatches', selectedSport],
    queryFn: () => base44.entities.Match.filter({ status: 'live', sport: selectedSport }),
  });

  const { data: userMatches } = useQuery({
    queryKey: ['userMatches', selectedSport],
    queryFn: () => base44.entities.Match.filter({ sport: selectedSport, status: 'completed' }),
    enabled: !!user,
  });

  const sportOptions = [
    { value: 'padel', label: 'Padel', emoji: '🎾' },
    { value: 'mini_football', label: 'Football', emoji: '⚽' },
    { value: 'basketball_3x3', label: 'Basketball', emoji: '🏀' },
  ];

  // Calculate quick stats
  const calculateQuickStats = () => {
    if (!userMatches || !user) return { wins: 0, losses: 0, totalGames: 0 };
    
    let wins = 0;
    let losses = 0;

    userMatches.forEach(match => {
      const isTeam1 = match.team1_players?.some(p => 
        p.toLowerCase().includes(user.email?.toLowerCase()) ||
        p.toLowerCase().includes(user.nickname?.toLowerCase())
      );
      const isTeam2 = match.team2_players?.some(p => 
        p.toLowerCase().includes(user.email?.toLowerCase()) ||
        p.toLowerCase().includes(user.nickname?.toLowerCase())
      );

      if (isTeam1 && match.winner === 'team1') wins++;
      else if (isTeam2 && match.winner === 'team2') wins++;
      else if ((isTeam1 || isTeam2) && match.winner) losses++;
    });

    return { wins, losses, totalGames: wins + losses };
  };

  const stats = calculateQuickStats();
  const winRate = stats.totalGames > 0 ? Math.round((stats.wins / stats.totalGames) * 100) : 0;

  const currentSport = sportOptions.find(s => s.value === selectedSport);

  const handleInvite = async () => {
    const email = prompt('Enter email to invite:');
    if (email) {
      await base44.users.inviteUser(email, 'user');
      alert('Invitation sent!');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-lime-950 text-white">
      <div className="max-w-lg mx-auto px-4 pb-24" style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top))' }}>
        {/* Top Bar */}
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="flex items-center justify-between mb-6"
        >
          {/* Sport Selector */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="text-2xl hover:bg-slate-800/50 px-3 transition-all duration-200">
                {currentSport?.emoji} <ChevronRight className="w-4 h-4 ml-1 rotate-90" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="bg-slate-800 border-slate-700">
              {sportOptions.map(sport => (
                <DropdownMenuItem 
                  key={sport.value}
                  onClick={() => setSelectedSport(sport.value)}
                  className="text-white hover:bg-slate-700 cursor-pointer"
                >
                  <span className="mr-2">{sport.emoji}</span> {sport.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {user ? (
              <Button 
                variant="ghost" 
                size="icon"
                onClick={handleInvite}
                className="text-lime-300 hover:bg-slate-800/50"
              >
                <UserPlus className="w-5 h-5" />
              </Button>
            ) : (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => base44.auth.redirectToLogin()}
                className="text-lime-300 hover:bg-slate-800/50"
              >
                <LogIn className="w-4 h-4 mr-2" />
                Login
              </Button>
            )}
          </div>
        </motion.div>

        {/* Ad Space */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="mb-6 h-20 bg-slate-800/30 rounded-2xl border border-slate-700/50 flex items-center justify-center shadow-lg"
        >
          <span className="text-slate-600 text-sm">Ad Space</span>
        </motion.div>

        {/* Live Match Alert */}
        <AnimatePresence>
          {liveMatches?.length > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="mb-6"
            >
              <Link to={createPageUrl('LiveMatch') + `?id=${liveMatches[0].id}`}>
                <div className="bg-gradient-to-r from-lime-400/20 to-emerald-400/20 border border-lime-400/40 rounded-2xl p-4 flex items-center gap-4">
                  <div className="w-12 h-12 bg-lime-400/20 rounded-xl flex items-center justify-center">
                    <Zap className="w-6 h-6 text-lime-300 animate-pulse" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-lime-300">Live Match</p>
                    <p className="text-sm text-slate-400">
                      {liveMatches[0].team1_name || 'Team 1'} vs {liveMatches[0].team2_name || 'Team 2'}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-lime-300" />
                </div>
              </Link>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Stats */}
        {user && stats.totalGames > 0 && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="grid grid-cols-3 gap-3 mb-6"
          >
            <motion.div 
              whileHover={{ scale: 1.02 }}
              className="bg-slate-800/50 rounded-2xl p-4 border border-slate-700/50 shadow-lg"
            >
              <p className="text-slate-400 text-xs mb-1">Games</p>
              <p className="text-2xl font-bold text-white">{stats.totalGames}</p>
            </motion.div>
            <motion.div 
              whileHover={{ scale: 1.02 }}
              className="bg-emerald-500/10 rounded-2xl p-4 border border-emerald-400/30 shadow-lg"
            >
              <p className="text-emerald-400 text-xs mb-1">Wins</p>
              <p className="text-2xl font-bold text-emerald-300">{stats.wins}</p>
            </motion.div>
            <motion.div 
              whileHover={{ scale: 1.02 }}
              className="bg-lime-400/10 rounded-2xl p-4 border border-lime-400/30 shadow-lg"
            >
              <p className="text-lime-400 text-xs mb-1">Win Rate</p>
              <p className="text-2xl font-bold text-lime-300">{winRate}%</p>
            </motion.div>
          </motion.div>
        )}

        {/* Last Game */}
        {recentMatches && recentMatches.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-6"
          >
            <h3 className="text-sm font-semibold text-slate-400 mb-3">Last Game</h3>
            <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}>
              <Link to={createPageUrl('LiveMatch') + `?id=${recentMatches[0].id}`}>
                <MatchCard match={recentMatches[0]} />
              </Link>
            </motion.div>
          </motion.div>
        )}

        {/* Ad Space */}
        <div className="mb-6 h-16 bg-slate-800/30 rounded-2xl border border-slate-700/50 flex items-center justify-center">
          <span className="text-slate-600 text-sm">Ad Space</span>
        </div>

        {/* New Match Button */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="fixed bottom-20 right-4 z-40"
        >
          <Button
            onClick={() => navigate(createPageUrl('NewMatch') + `?sport=${selectedSport}`)}
            className="h-16 w-16 rounded-full bg-gradient-to-r from-lime-400 to-emerald-500 hover:from-lime-300 hover:to-emerald-400 shadow-lg shadow-lime-400/30"
          >
            <Plus className="w-8 h-8 text-slate-900" />
          </Button>
        </motion.div>

      </div>
    </div>
  );
}