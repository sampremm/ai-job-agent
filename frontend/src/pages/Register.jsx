import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Zap, Mail, Lock, User, ArrowRight, Loader2 } from 'lucide-react';
import api from '../api';

const Register = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.post('/auth/register', { name, email, password });
      localStorage.setItem('token', res.data.token);
      navigate('/');
    } catch (err) {
      console.error('Registration failed', err);
      if (err.response?.status === 409) {
        setError('Email already exists. Please try logging in.');
      } else {
        setError(err.response?.data?.error || 'Registration failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="glass-panel p-10 w-full max-w-lg">
        
        <div className="flex justify-center mb-10">
          <div className="bg-primary p-4 rounded-2xl shadow-[0_8px_30px_rgba(59,130,246,0.5)]">
            <Zap size={36} className="text-white fill-current" />
          </div>
        </div>

        <h1 className="text-center mb-3 text-3xl font-extrabold tracking-tight">Create Account</h1>
        <p className="text-center text-gray-400 mb-10">
          Join JobAI Pro and start applying autonomously.
        </p>
        
        {error &&
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          className="text-danger bg-danger/10 p-4 rounded-xl mb-6 text-center text-sm border border-danger/20">
          
            {error}
          </motion.div>
        }
        
        <form onSubmit={handleRegister} className="flex flex-col gap-6">
          <div>
            <label className="block mb-2 text-gray-400 font-medium text-sm">Full Name</label>
            <div className="relative">
              <User size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                className="input-field pl-10"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                required />
              
            </div>
          </div>

          <div>
            <label className="block mb-2 text-gray-400 font-medium text-sm">Email Address</label>
            <div className="relative">
              <Mail size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="email"
                className="input-field pl-10"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required />
              
            </div>
          </div>

          <div>
            <label className="block mb-2 text-gray-400 font-medium text-sm">Create Password</label>
            <div className="relative">
              <Lock size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="password"
                className="input-field pl-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required />
              
            </div>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit"
            className="btn-primary w-full flex items-center justify-center gap-3 mt-4"
            disabled={loading}>
            
            {loading ? <Loader2 className="animate-spin" size={20} /> : <ArrowRight size={20} />}
            {loading ? 'Creating Account...' : 'Get Started'}
          </motion.button>

          <p className="text-center text-gray-400 text-sm mt-4">
            Already have an account? <Link to="/login" className="text-primary hover:underline font-semibold">Sign In</Link>
          </p>
        </form>
      </motion.div>
    </div>);

};

export default Register;