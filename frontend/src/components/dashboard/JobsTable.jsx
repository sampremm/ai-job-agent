import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, ExternalLink, AlertCircle, Clock, Copy, ChevronDown, ChevronUp, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api';



















const SOURCE_COLORS = {
  linkedin: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
  indeed: 'bg-violet-500/15 text-violet-400 border-violet-500/20',
  naukri: 'bg-orange-500/15 text-orange-400 border-orange-500/20'
};

const JobCard = ({ job, onRefresh, index }) => {
  const [expanded, setExpanded] = useState(false);
  const [marking, setMarking] = useState(false);

  const scoreColor = job.relevanceScore >= 0.85 ?
  'text-emerald-400 border-emerald-400/30 bg-emerald-400/10' :
  job.relevanceScore >= 0.7 ?
  'text-blue-400 border-blue-400/30 bg-blue-400/10' :
  'text-amber-400 border-amber-400/30 bg-amber-400/10';

  const copyToClipboard = (text, label) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied!`);
  };

  const markApplied = async () => {
    setMarking(true);
    try {
      await api.post(`/api/jobs/${job.id}/applied`);
      toast.success(`Marked "${job.title}" as applied ✓`);
      onRefresh();
    } catch {
      toast.error('Failed to mark as applied.');
    } finally {
      setMarking(false);
    }
  };

  const markSkipped = async () => {
    setMarking(true);
    try {
      await api.post(`/api/jobs/${job.id}/skip`);
      toast.success(`Ignored "${job.title}"`);
      onRefresh();
    } catch {
      toast.error('Failed to dismiss job.');
    } finally {
      setMarking(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className={`glass-panel overflow-hidden transition-all duration-300 ${
      job.status === 'applied' ? 'border-emerald-500/20' : ''}`
      }>
      
      {/* ── Card header ──────────────────────────────────────────────────── */}
      <div className="p-5 flex items-start gap-4">
        {/* Score ring */}
        <div className={`shrink-0 text-center px-3 py-2 rounded-xl border font-bold text-sm ${scoreColor}`}>
          <div className="text-lg leading-none">{(job.relevanceScore * 100).toFixed(0)}</div>
          <div className="text-[9px] uppercase tracking-wider opacity-70">%</div>
        </div>

        {/* Title + meta */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h3 className="font-bold text-white text-sm truncate">{job.title}</h3>
            {job.status === 'applied' &&
            <span className="text-[10px] flex items-center gap-1 text-emerald-400 bg-emerald-400/10 border border-emerald-400/20 px-2 py-0.5 rounded-full font-bold shrink-0">
                <CheckCircle size={9} /> Applied
              </span>
            }
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-400 flex-wrap">
            <span className="font-medium text-gray-300">{job.company}</span>
            <span className="text-gray-600">·</span>
            <span className={`text-[10px] px-2 py-0.5 rounded-full border capitalize font-semibold ${SOURCE_COLORS[job.source] || 'bg-gray-500/10 text-gray-400 border-gray-500/20'}`}>
              {job.source}
            </span>
            {job.appliedAt &&
            <>
                <span className="text-gray-600">·</span>
                <span className="text-gray-500 flex items-center gap-1">
                  <Clock size={10} /> {new Date(job.appliedAt).toLocaleDateString()}
                </span>
              </>
            }
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={job.link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-[11px] font-bold bg-primary hover:bg-blue-600 text-white px-3 py-1.5 rounded-lg transition-all"
            style={{ boxShadow: '0 2px 10px rgba(59,130,246,0.3)' }}>
            
            Apply <ExternalLink size={11} />
          </a>
          <button
            onClick={() => setExpanded((e) => !e)}
            className="p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded-lg transition-colors">
            
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {/* ── Expanded AI insights ───────────────────────────────────────── */}
      <AnimatePresence>
        {expanded &&
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="overflow-hidden">
          
            <div className="border-t border-white/5 p-5 space-y-4">
              {job.aiPitch ?
            <>
                  {/* AI Pitch */}
                  <div className="rounded-xl bg-primary/5 border border-primary/10 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles size={13} className="text-primary" />
                      <span className="text-xs font-bold text-primary uppercase tracking-wider">Why You're a Great Fit</span>
                    </div>
                    <p className="text-sm text-gray-300 leading-relaxed">{job.aiPitch}</p>
                  </div>

                  {/* Apply Line */}
                  {job.applyLine &&
              <div className="rounded-xl bg-emerald-500/5 border border-emerald-500/10 p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Copy size={13} className="text-emerald-400" />
                          <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Copy-Ready Apply Hook</span>
                        </div>
                        <button
                    onClick={() => copyToClipboard(job.applyLine, 'Apply hook')}
                    className="text-[10px] bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/20 px-2 py-1 rounded-lg font-bold transition-all">
                    
                          Copy
                        </button>
                      </div>
                      <p className="text-sm text-gray-300 leading-relaxed italic">"{job.applyLine}"</p>
                    </div>
              }

                  {/* Actions Row */}
                  {job.status !== 'applied' &&
              <div className="flex justify-end gap-3 mt-4">
                      {job.status !== 'skipped' &&
                <button
                  onClick={markSkipped}
                  disabled={marking}
                  className="text-xs flex items-center gap-1.5 text-gray-500 hover:text-red-400 hover:bg-red-400/10 border border-transparent hover:border-red-400/20 px-3 py-1.5 rounded-lg transition-all">
                  
                          <X size={12} />
                          {marking ? '...' : "Not interested"}
                        </button>
                }
                      
                      <button
                  onClick={markApplied}
                  disabled={marking}
                  className="text-xs flex items-center gap-1.5 text-gray-400 hover:text-emerald-400 border border-white/10 hover:bg-emerald-400/10 hover:border-emerald-400/30 px-3 py-1.5 rounded-lg transition-all">
                  
                        <CheckCircle size={12} />
                        {marking ? 'Saving…' : "I've applied — mark as done"}
                      </button>
                    </div>
              }
                </> :

            <div className="text-xs text-gray-500 italic text-center py-2">
                  No AI pitch yet — this job scored below the match threshold.
                </div>
            }
            </div>
          </motion.div>
        }
      </AnimatePresence>
    </motion.div>);

};

const JobsTable = ({ jobs, onRefresh }) => {
  const [filter, setFilter] = useState('all');
  const [sortBy, setSortBy] = useState('latest');

  const filtered = jobs.filter((j) =>
  filter === 'all' ? true : j.status === filter
  );

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === 'score') return b.relevanceScore - a.relevanceScore;
    return b.id - a.id; // fallback to chronological via ID
  });

  return (
    <div className="space-y-4">
      {/* Header + filter tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="text-lg font-bold">Job Match Insights</h2>
        
        <div className="flex items-center gap-3">
          {/* Sorting */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="bg-white/5 border border-white/10 text-xs px-3 py-1.5 rounded-xl font-semibold text-gray-300 outline-none focus:border-white/20">
            
            <option value="latest" className="bg-gray-900">Latest First</option>
            <option value="score" className="bg-gray-900">Best Match</option>
          </select>

          {/* Filters */}
          <div className="flex gap-1 bg-white/5 p-1 rounded-xl border border-white/5">
          {['all', 'pending', 'applied', 'skipped'].map((f) =>
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`text-xs px-3 py-1.5 rounded-lg font-semibold capitalize transition-all ${
              filter === f ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-gray-300'}`
              }>
              
              {f}
            </button>
            )}
        </div>
      </div>
    </div>

      {/* Cards */}
      <div className="space-y-3">
        <AnimatePresence>
          {sorted.length > 0 ?
          sorted.map((job, i) =>
          <JobCard key={job.id} job={job} onRefresh={onRefresh} index={i} />
          ) :

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="glass-panel p-16 text-center">
            
              <AlertCircle size={36} className="mx-auto mb-4 text-gray-600" />
              <p className="text-gray-400 font-medium">No matches found yet.</p>
              <p className="text-gray-600 text-sm mt-1">Trigger a scan above — results will appear here in real time.</p>
            </motion.div>
          }
        </AnimatePresence>
      </div>
    </div>);

};

export default JobsTable;