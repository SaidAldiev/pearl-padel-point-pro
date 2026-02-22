import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useNavigate, Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { motion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { 
  ArrowLeft, 
  MapPin,
  Play,
  UserPlus,
  Trophy
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function NewMatch() {
  const navigate = useNavigate();
  const urlParams = new URLSearchParams(window.location.search);
  const initialSport = urlParams.get('sport') || 'padel';
  const [sport, setSport] = useState(initialSport);
  const [mode, setMode] = useState('match'); // 'match' | 'tournament'
  const [setsToWin, setSetsToWin] = useState(1);
  const [location, setLocation] = useState('');
  const [team1Name, setTeam1Name] = useState('');
  const [team2Name, setTeam2Name] = useState('');
  const [team1Players, setTeam1Players] = useState(['', '']);
  const [team2Players, setTeam2Players] = useState(['', '']);
  const [isCreating, setIsCreating] = useState(false);
  
  // Lock sport selection if passed from Home
  const sportLocked = !!urlParams.get('sport');

  const { data: players = [] } = useQuery({
    queryKey: ['players'],
    queryFn: () => base44.entities.Player.list('name'),
  });

  const sportOptions = [
    { value: 'padel', label: 'Padel', emoji: '🎾' },
    { value: 'mini_football', label: 'Football', emoji: '⚽' },
    { value: 'basketball_3x3', label: 'Basketball', emoji: '🏀' },
  ];

  // Build player refs: match saved Player by name, snapshot id + name_at_time
  const buildPlayerRefs = (nameList) => {
    return nameList.map(name => {
      const found = players.find(p => p.name.toLowerCase() === name.toLowerCase());
      return {
        player_id: found?.id || null,
        name_at_time: name
      };
    });
  };

  const handleCreateMatch = async () => {
    const t1Players = team1Players.filter(p => p.trim());
    const t2Players = team2Players.filter(p => p.trim());

    if (t1Players.length === 0 || t2Players.length === 0) {
      toast.error('Please select at least one player per team');
      return;
    }

    const allSelected = [...t1Players, ...t2Players];
    const uniquePlayers = new Set(allSelected.map(p => p.toLowerCase()));
    if (allSelected.length !== uniquePlayers.size) {
      toast.error('A player cannot be on both teams');
      return;
    }

    setIsCreating(true);

    const matchData = {
      sport,
      sets_to_win: setsToWin,
      location,
      team1_name: team1Name || t1Players.join(' & '),
      team2_name: team2Name || t2Players.join(' & '),
      team1_players: t1Players,
      team2_players: t2Players,
      // Immutable identity snapshots — never updated after creation
      team1_player_refs: buildPlayerRefs(t1Players),
      team2_player_refs: buildPlayerRefs(t2Players),
      status: 'live',
      team1_sets: 0,
      team2_sets: 0,
      team1_games: 0,
      team2_games: 0,
      team1_points: '0',
      team2_points: '0',
      total_points_team1: 0,
      total_points_team2: 0,
      set_history: []
    };

    const newMatch = await base44.entities.Match.create(matchData);
    toast.success('Match started!');
    navigate(createPageUrl('LiveMatch') + `?id=${newMatch.id}`);
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="min-h-screen bg-gradient-to-br from-emerald-950 via-slate-900 to-lime-950 text-white"
    >
      <div className="max-w-lg mx-auto px-4 py-6 pb-24">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button 
            variant="ghost" 
            size="icon"
            onClick={() => navigate(-1)}
            className="text-slate-400 hover:text-white"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-2xl font-bold">New Match</h1>
        </div>

        <div className="space-y-6">
          {/* Mode Selection */}
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="grid grid-cols-2 gap-3">
              <motion.button
                onClick={() => setMode('match')}
                whileTap={{ scale: 0.95 }}
                className={`p-4 rounded-2xl border-2 transition-all text-left ${
                  mode === 'match'
                    ? 'border-lime-400 bg-lime-400/10'
                    : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                }`}
              >
                <Play className="w-6 h-6 mb-2 text-lime-300" />
                <p className="font-semibold">Single Match</p>
                <p className="text-xs text-slate-400 mt-0.5">2 teams, one game</p>
              </motion.button>
              <motion.button
                onClick={() => navigate(createPageUrl('NewTournament') + `?sport=${sport}`)}
                whileTap={{ scale: 0.95 }}
                className="p-4 rounded-2xl border-2 border-slate-700 bg-slate-800/50 hover:border-slate-600 transition-all text-left"
              >
                <Trophy className="w-6 h-6 mb-2 text-yellow-400" />
                <p className="font-semibold">Tournament</p>
                <p className="text-xs text-slate-400 mt-0.5">Multiple players, auto schedule</p>
              </motion.button>
            </div>
          </motion.div>

          {/* Sport Selection */}
          {!sportLocked && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Label className="text-slate-300 mb-3 block">Sport</Label>
              <div className="grid grid-cols-3 gap-3">
                {sportOptions.map(option => (
                  <motion.button
                    key={option.value}
                    onClick={() => setSport(option.value)}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className={`p-4 rounded-2xl border-2 transition-all shadow-lg ${
                      sport === option.value 
                        ? 'border-lime-400 bg-lime-400/10' 
                        : 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-3xl mb-2">{option.emoji}</div>
                    <div className="text-sm font-medium">{option.label}</div>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}
          
          {sportLocked && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-800/50 rounded-2xl p-4 border border-slate-700/50 flex items-center justify-center"
            >
              <span className="text-3xl mr-3">{sportOptions.find(s => s.value === sport)?.emoji}</span>
              <span className="text-lg font-semibold">{sportOptions.find(s => s.value === sport)?.label}</span>
            </motion.div>
          )}

          {/* Sets to Win */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Label className="text-slate-300 mb-3 block">Sets to Win</Label>
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map(n => (
                <motion.button
                  key={n}
                  onClick={() => setSetsToWin(n)}
                  whileTap={{ scale: 0.95 }}
                  className={`py-4 rounded-2xl border-2 transition-all font-bold text-xl ${
                    setsToWin === n
                      ? 'border-lime-400 bg-lime-400/10 text-lime-300'
                      : 'border-slate-700 bg-slate-800/50 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {n}
                  <p className="text-xs font-normal text-slate-500 mt-0.5">
                    {n === 1 ? 'Best of 1' : n === 2 ? 'Best of 3' : 'Best of 5'}
                  </p>
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Location */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <Label className="text-slate-300 mb-3 block">Location (optional)</Label>
            <div className="relative">
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Central Padel Club"
                className="pl-12 h-14 bg-slate-800/50 border-slate-700/50 text-white placeholder:text-slate-500 rounded-2xl"
              />
            </div>
          </motion.div>

          {/* Team 1 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-emerald-500/10 border border-emerald-400/30 rounded-2xl p-5"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="w-3 h-3 bg-emerald-400 rounded-full" />
              <Label className="text-emerald-300 font-semibold">Team 1</Label>
            </div>
            <Input
              value={team1Name}
              onChange={(e) => setTeam1Name(e.target.value)}
              placeholder="Team name (optional)"
              className="mb-3 bg-slate-900/50 border-slate-700/50 text-white placeholder:text-slate-500 rounded-xl"
            />
            <datalist id="players-list-t1">
              {players.map(p => <option key={p.id} value={p.name} />)}
            </datalist>
            <div className="space-y-2">
              {team1Players.map((player, idx) => (
                <Input
                  key={idx}
                  value={player}
                  onChange={(e) => {
                    const newPlayers = [...team1Players];
                    newPlayers[idx] = e.target.value;
                    setTeam1Players(newPlayers);
                  }}
                  list="players-list-t1"
                  placeholder={`Player ${idx + 1} name`}
                  className="bg-slate-900/50 border-slate-700/50 text-white placeholder:text-slate-500 rounded-xl"
                />
              ))}
            </div>
          </motion.div>

          {/* Team 2 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="bg-lime-400/10 border border-lime-400/30 rounded-2xl p-5"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="w-3 h-3 bg-lime-400 rounded-full" />
              <Label className="text-lime-300 font-semibold">Team 2</Label>
            </div>
            <Input
              value={team2Name}
              onChange={(e) => setTeam2Name(e.target.value)}
              placeholder="Team name (optional)"
              className="mb-3 bg-slate-900/50 border-slate-700/50 text-white placeholder:text-slate-500 rounded-xl"
            />
            <datalist id="players-list-t2">
              {players.map(p => <option key={p.id} value={p.name} />)}
            </datalist>
            <div className="space-y-2">
              {team2Players.map((player, idx) => (
                <Input
                  key={idx}
                  value={player}
                  onChange={(e) => {
                    const newPlayers = [...team2Players];
                    newPlayers[idx] = e.target.value;
                    setTeam2Players(newPlayers);
                  }}
                  list="players-list-t2"
                  placeholder={`Player ${idx + 1} name`}
                  className="bg-slate-900/50 border-slate-700/50 text-white placeholder:text-slate-500 rounded-xl"
                />
              ))}
            </div>
          </motion.div>

          {/* Manage Players Link */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.28 }}
          >
            <Link to={createPageUrl('Players')}>
              <Button
                variant="outline"
                className="w-full border-slate-700 hover:bg-slate-800 text-slate-300"
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Manage Players
              </Button>
            </Link>
          </motion.div>

          {/* Start Button */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Button
              onClick={handleCreateMatch}
              disabled={isCreating}
              className="w-full h-16 bg-gradient-to-r from-lime-400 to-emerald-500 hover:from-lime-300 hover:to-emerald-400 text-slate-900 text-lg font-semibold rounded-2xl shadow-lg shadow-lime-400/30"
            >
              <Play className="w-6 h-6 mr-2" />
              {isCreating ? 'Starting...' : 'Start Match'}
            </Button>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}