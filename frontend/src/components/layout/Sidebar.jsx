import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LayoutDashboard, Settings, LogOut, Zap } from 'lucide-react';

const Sidebar = () => {
  const location = useLocation();

  const handleLogout = () => {
    localStorage.removeItem('token');
    window.location.href = '/login';
  };

  const navItems = [
  { name: 'Dashboard', path: '/', icon: <LayoutDashboard size={20} /> },
  { name: 'Profile & Resumes', path: '/settings', icon: <Settings size={20} /> }];


  return (
    <motion.aside
      initial={{ x: -100, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      className="glass-panel w-72 m-6 p-10 flex flex-col h-[calc(100vh-3rem)] sticky top-6">
      
      <div className="flex items-center gap-3 mb-14 px-2">
        <div className="bg-primary p-2 rounded-xl shadow-[0_4px_15px_rgba(59,130,246,0.4)]">
          <Zap size={24} className="text-white fill-white" />
        </div>
        <h2 className="text-xl font-extrabold tracking-tighter">JobAI Pro</h2>
      </div>

      <nav className="flex-1 flex flex-col gap-3">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 font-medium border ${
              isActive ?
              'text-white bg-white/10 border-white/10' :
              'text-gray-400 border-transparent hover:text-white hover:bg-white/5'}`
              }>
              
              {item.icon}
              {item.name}
            </Link>);

        })}
      </nav>

      <button
        onClick={handleLogout}
        className="flex items-center gap-3 px-4 py-3 text-danger bg-danger/5 rounded-xl cursor-pointer font-medium mt-auto transition-colors hover:bg-danger/10">
        
        <LogOut size={20} />
        Log Out
      </button>
    </motion.aside>);

};

export default Sidebar;