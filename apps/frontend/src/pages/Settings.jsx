import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Save, User, ShieldCheck, Key, CheckCircle, Loader2, FileText, Upload, Trash2, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api';








const Settings = () => {
  const [profile, setProfile] = useState({
    name: '',
    location: '',
    targetRoles: [],
    skills: [],
    geminiKey: ''
  });
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [profileRes, resumesRes] = await Promise.all([
      api.get('/api/profile'),
      api.get('/api/resumes')]
      );

      setProfile({
        ...profileRes.data,
        targetRoles: profileRes.data.targetRoles || [],
        skills: profileRes.data.skills || [],
        geminiKey: ''
      });
      setResumes(resumesRes.data);
    } catch (err) {
      console.error('Failed to fetch settings data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/profile', {
        name: profile.name,
        location: profile.location,
        targetRoles: profile.targetRoles,
        skills: profile.skills
      });

      if (profile.geminiKey) {
        await api.put('/api/profile/gemini-key', { gemini_key: profile.geminiKey });
      }

      setSaved(true);
      toast.success('Profile updated successfully!');
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error('Failed to save profile', err);
      toast.error('Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const label = prompt("Label for this resume (e.g. Backend Focus)?", file.name);
    const tags = prompt("Tags (comma separated, e.g. python, cloud)?", "");

    const formData = new FormData();
    formData.append('resume', file);
    if (label) formData.append('label', label);
    if (tags) formData.append('tags', tags);

    setUploading(true);
    try {
      await api.post('/api/resumes/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('Resume uploaded successfully!');
      await fetchData();
    } catch (err) {
      console.error('Upload failed', err);
      toast.error('Only PDF files allowed (Max 5MB)');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const deleteResume = async (id) => {
    toast((t) =>
    <div className="flex flex-col gap-2">
        <span className="font-semibold text-sm">Delete this resume?</span>
        <div className="flex gap-2">
          <button
          onClick={async () => {toast.dismiss(t.id);try {await api.delete(`/api/resumes/${id}`);setResumes(resumes.filter((r) => r.id !== id));toast.success('Resume deleted.');} catch {toast.error('Failed to delete.');}}}
          className="bg-red-500/20 text-red-400 border border-red-500/30 px-3 py-1 rounded-lg text-xs font-bold">
          Delete</button>
          <button onClick={() => toast.dismiss(t.id)} className="bg-white/10 px-3 py-1 rounded-lg text-xs">Cancel</button>
        </div>
      </div>,
    { duration: Infinity, style: { background: '#1a1d24', color: '#f1f5f9', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '12px' } });
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Loader2 className="animate-spin text-primary" size={32} />
    </div>);


  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-5xl">
      
      <div className="mb-10">
        <h1 className="text-4xl font-extrabold mb-2 tracking-tight">Profile & Workspace</h1>
        <p className="text-gray-400 font-medium">Fine-tune your identity and provide the assets your AI agent needs.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 flex flex-col gap-8">
          {/* Identity Section */}
          <form onSubmit={handleSaveProfile} className="glass-panel p-10">
            <h2 className="text-xl mb-8 flex items-center gap-3 font-bold">
              <User size={22} className="text-primary" /> Identity & Targets
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
              <div>
                <label className="block mb-3 text-gray-400 font-medium text-sm text-uppercase tracking-wider">Full Name</label>
                <input className="input-field" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="Thalla Sam Prem Kumar" />
              </div>
              <div>
                <label className="block mb-3 text-gray-400 font-medium text-sm text-uppercase tracking-wider">Current Location</label>
                <input className="input-field" value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} placeholder="Hyderabad, India" />
              </div>
            </div>

            <div className="mb-8">
              <label className="block mb-3 text-gray-400 font-medium text-sm text-uppercase tracking-wider">Target Job Roles</label>
              <input
                className="input-field"
                value={Array.isArray(profile.targetRoles) ? profile.targetRoles.join(', ') : profile.targetRoles}
                onChange={(e) => setProfile({ ...profile, targetRoles: e.target.value.split(',').map((s) => s.trim()) })}
                placeholder="Backend Developer, AI Engineer" />
              
            </div>

            <div className="mb-10">
              <label className="block mb-3 text-gray-400 font-medium text-sm text-uppercase tracking-wider">Skills Stack</label>
              <textarea
                className="input-field min-h-[140px]"
                value={Array.isArray(profile.skills) ? profile.skills.join(', ') : profile.skills}
                onChange={(e) => setProfile({ ...profile, skills: e.target.value.split(',').map((s) => s.trim()) })}
                placeholder="Node.js, TypeScript, PostgreSQL..." />
              
            </div>

            {/* AI Config Section - Moved Inside Form */}
            <div className="p-8 rounded-2xl bg-primary/5 border border-primary/10 mb-10">
              <h2 className="text-xl mb-2 flex items-center gap-3 font-bold">
                <ShieldCheck size={22} className="text-purple-400" /> AI Gateway (BYOK)
              </h2>
              <p className="text-gray-400 text-sm mb-6">
                Connect Gemini (AIza...), OpenAI (sk-...), or Claude (sk-ant...) for agent intelligence. AES-256 encrypted.
              </p>

              <div className="relative">
                <Key size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
                <input
                  type="password"
                  className="input-field pl-10"
                  value={profile.geminiKey}
                  onChange={(e) => setProfile({ ...profile, geminiKey: e.target.value })}
                  placeholder="Paste your AI Provider Key..." />
                
              </div>
            </div>

            <div className="flex gap-4 justify-end items-center pt-6 border-t border-white/5">
              {saved &&
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-success text-sm font-semibold flex items-center gap-2">
                  <CheckCircle size={16} /> Saved
                </motion.span>
              }
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" className="btn-primary flex items-center gap-3 px-8" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                Update Profile
              </motion.button>
            </div>
          </form>
        </div>

        <div className="flex flex-col gap-8">
          {/* Resume Management Section */}
          <div className="glass-panel p-8">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <FileText size={20} className="text-blue-400" /> Resumes
              </h2>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 hover:bg-white/5 rounded-lg transition-colors text-primary"
                disabled={uploading}>
                
                {uploading ? <Loader2 className="animate-spin" size={20} /> : <Upload size={20} />}
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
                accept=".pdf" />
              
            </div>

            <div className="flex flex-col gap-4">
              {resumes.map((resume) =>
              <div key={resume.id} className="p-4 rounded-xl bg-white/5 border border-white/5 flex flex-col gap-3 group">
                  <div className="flex justify-between items-start">
                    <span className="font-semibold text-sm truncate pr-2">{resume.label}</span>
                    <button
                    onClick={() => deleteResume(resume.id)}
                    className="text-gray-500 hover:text-danger opacity-0 group-hover:opacity-100 transition-all">
                    
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {resume.tags.map((tag) =>
                  <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full bg-primary/20 text-primary uppercase font-bold tracking-wider flex items-center gap-1">
                        <Tag size={8} /> {tag}
                      </span>
                  )}
                  </div>
                </div>
              )}
              {resumes.length === 0 &&
              <div className="py-10 text-center border-2 border-dashed border-white/10 rounded-2xl">
                  <p className="text-gray-500 text-sm">No resumes uploaded yet.</p>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </motion.div>);

};

export default Settings;