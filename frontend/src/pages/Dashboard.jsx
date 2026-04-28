import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Activity, Loader2, Zap, TrendingUp, CheckCircle, SkipForward } from 'lucide-react';
import toast from 'react-hot-toast';
import StatCard from '../components/dashboard/StatCard';
import JobsTable from '../components/dashboard/JobsTable';
import ActivityFeed from '../components/dashboard/ActivityFeed';
import api from '../api';
import { socketService } from '../socket';














const Dashboard = () => {
  const [stats, setStats] = useState({ total: 0, applied: 0, pending: 0, skipped: 0 });
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [triggering, setTriggering] = useState(false);
  const [isAgentRunning, setIsAgentRunning] = useState(false);

  // ── Initial data load ──────────────────────────────────────────────────────
  const fetchData = useCallback(async () => {
    try {
      const [statsRes, jobsRes] = await Promise.all([
      api.get('/api/stats'),
      api.get('/api/jobs')]
      );
      setStats(statsRes.data);
      setJobs(jobsRes.data);
    } catch (err) {
      console.error('Failed to fetch dashboard data', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();

    // ── Socket initialization ────────────────────────────────────────────────
    socketService.connect();

    // Listen for real-time updates
    const handleJobUpdate = (newJob) => {
      setJobs((prev) => {
        // Replace if exists, otherwise prepend
        const exists = prev.some((j) => j.id === newJob.id);
        if (exists) {
          return prev.map((j) => j.id === newJob.id ? newJob : j);
        }
        return [newJob, ...prev];
      });
    };

    const handleStatsUpdate = (newStats) => {
      setStats(newStats);
    };

    const handleAgentStart = () => {
      setIsAgentRunning(true);
      toast.success('Agent scan started!');
    };

    const handleAgentComplete = () => {
      setIsAgentRunning(false);
      fetchData(); // One final refresh to be sure
    };

    socketService.on('jobs:update', handleJobUpdate);
    socketService.on('stats:update', handleStatsUpdate);
    socketService.on('agent:start', handleAgentStart);
    socketService.on('agent:complete', handleAgentComplete);

    return () => {
      socketService.off('jobs:update', handleJobUpdate);
      socketService.off('stats:update', handleStatsUpdate);
      socketService.off('agent:start', handleAgentStart);
      socketService.off('agent:complete', handleAgentComplete);
    };
  }, [fetchData]);

  // ── Trigger manual scan ────────────────────────────────────────────────────
  const triggerRun = async () => {
    setTriggering(true);
    setIsAgentRunning(true);
    try {
      await api.post('/api/trigger');
      toast.success('Agent scan queued! Watch the live feed.');
    } catch (err) {
      console.error('Failed to trigger agent', err);
      toast.error(err.response?.data?.error || 'Could not queue agent');
      setIsAgentRunning(false);
    } finally {
      setTriggering(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="animate-spin text-primary" size={36} />
    </div>);


  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4 }}
      className="space-y-10">
      
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex justify-between items-start gap-4">
        <div>
          <h1 className="text-4xl font-extrabold mb-2 tracking-tight">Agent Dashboard</h1>
          <p className="text-gray-400 text-sm">
            AI finds the best matches. You apply — with a personalised pitch ready to copy.
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          className="btn-primary flex items-center gap-2 whitespace-nowrap"
          onClick={triggerRun}
          disabled={triggering || isAgentRunning}>
          
          {triggering || isAgentRunning ?
          <><Loader2 className="animate-spin" size={18} /> {triggering ? 'Queuing…' : 'Running…'}</> :
          <><Zap size={18} /> Trigger Scan</>}
        </motion.button>
      </div>

      {/* ── Stat Cards ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard label="Total Scanned" value={stats.total} color="#3b82f6" icon={<Activity size={16} />} />
        <StatCard label="Hot Matches" value={stats.pending} color="#a855f7" icon={<TrendingUp size={16} />} />
        <StatCard label="Applied by You" value={stats.applied} color="#22c55e" icon={<CheckCircle size={16} />} />
        <StatCard label="Skipped (Low fit)" value={stats.skipped} color="#64748b" icon={<SkipForward size={16} />} />
      </div>

      {/* ── Two-column layout: Jobs table + Live Feed ────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
        <div className="xl:col-span-2">
          <JobsTable jobs={jobs} onRefresh={fetchData} />
        </div>
        <div>
          <ActivityFeed
            isRunning={isAgentRunning}
            onRunningChange={setIsAgentRunning} />
          
        </div>
      </div>
    </motion.div>);

};

export default Dashboard;