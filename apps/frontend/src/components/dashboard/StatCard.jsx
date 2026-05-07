import React from 'react';
import { motion } from 'framer-motion';








const StatCard = ({ label, value, color, icon }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ scale: 1.02 }}
      className="glass-panel p-6 relative overflow-hidden">
      
      <div className="relative z-10">
        <p className="text-gray-400 text-sm mb-2 flex items-center gap-2">
          {icon} {label}
        </p>
        <h3 className="text-4xl font-bold" style={{ color: color }}>{value}</h3>
      </div>
      <div
        className="absolute -top-[10%] -right-[10%] w-24 h-24 opacity-[0.05] rounded-full blur-[30px]"
        style={{ background: color }} />
      
    </motion.div>);

};

export default StatCard;