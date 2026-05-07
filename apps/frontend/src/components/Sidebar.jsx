import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Settings, LogOut, Briefcase } from 'lucide-react';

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
    <div className="glass-panel" style={{ width: '250px', margin: '1rem', padding: '2rem 1rem', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '3rem', color: '#f8fafc', padding: '0 1rem' }}>
        <div style={{ background: 'var(--accent-gradient)', padding: '8px', borderRadius: '8px' }}>
          <Briefcase size={24} color="white" />
        </div>
        <h2 style={{ fontSize: '1.2rem', fontWeight: 'bold' }}>JobAgent OS</h2>
      </div>

      <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              style={{
                display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px',
                color: isActive ? 'white' : 'var(--text-secondary)',
                background: isActive ? 'rgba(255,255,255,0.05)' : 'transparent',
                borderRadius: '8px',
                textDecoration: 'none',
                transition: 'all 0.2s ease',
                fontWeight: isActive ? 600 : 400
              }}>
              
              {item.icon}
              {item.name}
            </Link>);

        })}
      </nav>

      <button
        onClick={handleLogout}
        style={{
          display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px',
          color: 'var(--danger)', background: 'transparent', border: 'none',
          borderRadius: '8px', cursor: 'pointer', textAlign: 'left', fontSize: '1rem'
        }}>
        
        <LogOut size={20} />
        Log Out
      </button>
    </div>);

};

export default Sidebar;