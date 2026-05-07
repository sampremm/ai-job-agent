import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, CheckCircle2, AlertTriangle, Info, Wifi, WifiOff } from 'lucide-react';
import { socketService } from '../../socket';














const levelStyles = {
  info: { icon: <Info size={12} />, color: 'text-blue-400', dot: 'bg-blue-400' },
  success: { icon: <CheckCircle2 size={12} />, color: 'text-emerald-400', dot: 'bg-emerald-400' },
  warn: { icon: <AlertTriangle size={12} />, color: 'text-amber-400', dot: 'bg-amber-400' },
  error: { icon: <AlertTriangle size={12} />, color: 'text-red-400', dot: 'bg-red-400' }
};

const ActivityFeed = ({ isRunning, onRunningChange }) => {
  const [logs, setLogs] = useState([]);
  const [connected, setConnected] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    socketService.connect();

    const handleLog = (entry) => {
      setLogs((prev) => {
        const merged = [...prev, entry];
        return merged.slice(-100); // keep last 100
      });

      // Auto-scroll logic
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

      // Detect cycle completion
      if (entry.message.includes('Cycle complete') || entry.message.includes('Fatal error')) {
        onRunningChange(false);
      }
    };

    const handleHistory = (history) => {
      setLogs(history.slice(-100));
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    };

    const handleEvent = (event) => {
      const levelMap = {
        scraping: 'info', scoring: 'info', applying: 'warn', applied: 'success', failed: 'error', skipped: 'info', info: 'info'
      };
      const entry = {
        id: event.ts + Math.random(),
        timestamp: parseInt(event.ts),
        level: levelMap[event.type] || 'info',
        source: 'Agent',
        message: event.message
      };
      
      setLogs((prev) => {
        const merged = [...prev, entry];
        return merged.slice(-100);
      });
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

      if (event.message.includes('Cycle complete') || event.message.includes('Fatal error')) {
        onRunningChange(false);
      }
    };

    socketService.on('activity:log', handleLog);
    socketService.on('activity:history', handleHistory);
    socketService.on('agent:event', handleEvent);

    // Check connection status periodically or listen to socket events
    const checkConn = setInterval(() => {
      setConnected(!!socketService.socket?.connected);
    }, 1000);

    return () => {
      socketService.off('activity:log', handleLog);
      socketService.off('activity:history', handleHistory);
      socketService.off('agent:event', handleEvent);
      clearInterval(checkConn);
    };
  }, [onRunningChange]);

  return (
    <div className="glass-panel flex flex-col" style={{ height: '560px' }}>
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Activity size={16} className="text-primary" />
          <span className="text-sm font-bold">Live Agent Feed</span>
        </div>
        <div className="flex items-center gap-2">
          {isRunning &&
          <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Scanning
            </span>
          }
          <span className={`text-[10px] flex items-center gap-1 ${connected ? 'text-gray-400' : 'text-red-400'}`}>
            {connected ? <Wifi size={10} /> : <WifiOff size={10} />}
            {connected ? 'Live' : 'Offline'}
          </span>
        </div>
      </div>

      {/* Log entries */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 font-mono text-[11px]">
        <AnimatePresence initial={false}>
          {logs.length === 0 ?
          <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-500">
              <Activity size={32} className="opacity-20" />
              <p className="text-center text-xs">No recent activity.<br />Trigger a scan to see the live feed.</p>
            </div> :

          logs.map((entry) => {
            const style = levelStyles[entry.level] || levelStyles.info;
            const time = new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            return (
              <motion.div
                key={entry.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="flex gap-2 items-start group">
                
                  <span className="text-gray-600 shrink-0 mt-0.5">{time}</span>
                  <span className={`shrink-0 mt-0.5 ${style.color}`}>{style.icon}</span>
                  <div className="flex-1 min-w-0">
                    <span className="text-gray-500 mr-1">[{entry.source}]</span>
                    <span className={entry.level === 'error' ? 'text-red-300' : entry.level === 'success' ? 'text-emerald-300' : 'text-gray-300'}>
                      {entry.message}
                    </span>
                  </div>
                </motion.div>);

          })
          }
        </AnimatePresence>
        <div ref={bottomRef} />
      </div>

      {/* Footer */}
      <div className="px-6 py-3 border-t border-white/5 text-[10px] text-gray-600 flex justify-between">
        <span>{logs.length} log entries</span>
        <button
          onClick={() => setLogs([])}
          className="hover:text-gray-400 transition-colors">
          
          Clear
        </button>
      </div>
    </div>);

};

export default ActivityFeed;