import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../../lib/auth';
import { professionService, Profession } from '../../lib/supabase';
import { User, Briefcase, Mail, Phone, MapPin, Calendar, Settings, Lock, Plus, Search } from 'lucide-react';

const SignupForm: React.FC = () => {
  const navigate = useNavigate();
  const [userType, setUserType] = useState<'user' | 'worker'>('user');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [contactType, setContactType] = useState<'email' | 'phone'>('email');
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [showCustomProfession, setShowCustomProfession] = useState(false);
  const [professionSearch, setProfessionSearch] = useState('');
  const [filteredProfessions, setFilteredProfessions] = useState<Profession[]>([]);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    password: '',
    confirmPassword: '',
    // Worker specific fields
    experience: 0,
    speciality: '',
    customProfession: ''
  });

  useEffect(() => {
    if (userType === 'worker') {
      loadProfessions();
    }
  }, [userType]);

  useEffect(() => {
    if (professionSearch) {
      const filtered = professions.filter(prof => 
        prof.name.toLowerCase().includes(professionSearch.toLowerCase())
      );
      setFilteredProfessions(filtered);
    } else {
      setFilteredProfessions(professions);
    }
  }, [professionSearch, professions]);

  const loadProfessions = async () => {
    try {
      const data = await professionService.getAllProfessions();
      setProfessions(data);
      setFilteredProfessions(data);
    } catch (error) {
      console.error('Error loading professions:', error);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleProfessionSelect = (professionName: string) => {
    setFormData(prev => ({ ...prev, speciality: professionName }));
    setShowCustomProfession(false);
    setProfessionSearch('');
  };

  const handleCustomProfessionToggle = () => {
    setShowCustomProfession(true);
    setFormData(prev => ({ ...prev, speciality: '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters long');
      setLoading(false);
      return;
    }

    if (contactType === 'email' && !formData.email) {
      setError('Email is required');
      setLoading(false);
      return;
    }

    if (contactType === 'phone' && !formData.phone) {
      setError('Phone number is required');
      setLoading(false);
      return;
    }

    try {
      let result;
      if (userType === 'user') {
        result = await authService.signupUser({
          name: formData.name,
          email: contactType === 'email' ? formData.email : undefined,
          phone: contactType === 'phone' ? formData.phone : undefined,
          address: formData.address,
          password: formData.password
        });
      } else {
        // For workers, determine the profession to use
        const professionToUse = showCustomProfession && formData.customProfession 
          ? formData.customProfession 
          : formData.speciality;

        if (!professionToUse) {
          setError('Please select or enter a profession');
          setLoading(false);
          return;
        }

        result = await authService.signupWorker({
          name: formData.name,
          email: contactType === 'email' ? formData.email : undefined,
          phone: contactType === 'phone' ? formData.phone : undefined,
          address: formData.address,
          experience: formData.experience,
          speciality: professionToUse,
          password: formData.password
        });
      }

      if (result.success) {
        navigate(userType === 'user' ? '/user-dashboard' : '/worker-dashboard');
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError('Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-purple-900 to-violet-900 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md mx-auto bg-black bg-opacity-40 backdrop-blur-lg rounded-2xl border border-purple-700 p-8">
        <div className="text-center mb-8">
          <div className="bg-gradient-to-r from-violet-600 to-purple-600 p-3 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
            {userType === 'user' ? (
              <User className="h-8 w-8 text-white" />
            ) : (
              <Briefcase className="h-8 w-8 text-white" />
            )}
          </div>
          <h2 className="text-3xl font-bold text-white mb-2">Create Account</h2>
          <p className="text-purple-200">Join WorkerConnect today</p>
        </div>

        {/* User Type Selection */}
        <div className="mb-6">
          <div className="flex bg-purple-900 bg-opacity-50 rounded-lg p-1 border border-purple-600">
            <button
              type="button"
              onClick={() => setUserType('user')}
              className={`flex-1 flex items-center justify-center py-2 px-4 rounded-md transition-all ${
                userType === 'user' 
                  ? 'bg-violet-600 text-white shadow-sm' 
                  : 'text-purple-300 hover:text-white'
              }`}
            >
              <User className="h-4 w-4 mr-2" />
              Customer
            </button>
            <button
              type="button"
              onClick={() => setUserType('worker')}
              className={`flex-1 flex items-center justify-center py-2 px-4 rounded-md transition-all ${
                userType === 'worker' 
                  ? 'bg-violet-600 text-white shadow-sm' 
                  : 'text-purple-300 hover:text-white'
              }`}
            >
              <Briefcase className="h-4 w-4 mr-2" />
              Worker
            </button>
          </div>
        </div>

        {/* Contact Type Selection */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-purple-200 mb-2">
            How would you like to sign up?
          </label>
          <div className="flex bg-purple-900 bg-opacity-50 rounded-lg p-1 border border-purple-600">
            <button
              type="button"
              onClick={() => setContactType('email')}
              className={`flex-1 flex items-center justify-center py-2 px-4 rounded-md transition-all ${
                contactType === 'email' 
                  ? 'bg-violet-600 text-white shadow-sm' 
                  : 'text-purple-300 hover:text-white'
              }`}
            >
              <Mail className="h-4 w-4 mr-2" />
              Email
            </button>
            <button
              type="button"
              onClick={() => setContactType('phone')}
              className={`flex-1 flex items-center justify-center py-2 px-4 rounded-md transition-all ${
                contactType === 'phone' 
                  ? 'bg-violet-600 text-white shadow-sm' 
                  : 'text-purple-300 hover:text-white'
              }`}
            >
              <Phone className="h-4 w-4 mr-2" />
              Phone
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="bg-red-900 bg-opacity-50 border border-red-600 text-red-300 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">Full Name</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              required
              className="w-full px-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
              placeholder="Enter your full name"
            />
          </div>

          {contactType === 'email' ? (
            <div>
              <label className="block text-sm font-medium text-purple-200 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                  placeholder="Enter your email"
                />
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-purple-200 mb-1">Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  required
                  className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                  placeholder="Enter your phone number"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">Address</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-3 h-4 w-4 text-purple-400" />
              <textarea
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                required
                rows={3}
                className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none text-white placeholder-purple-300"
                placeholder="Enter your complete address"
              />
            </div>
          </div>

          {userType === 'worker' && (
            <>
              <div>
                <label className="block text-sm font-medium text-purple-200 mb-1">Experience (Years)</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                  <input
                    type="number"
                    name="experience"
                    value={formData.experience}
                    onChange={handleInputChange}
                    required
                    min="0"
                    max="50"
                    className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                    placeholder="Years of experience"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-purple-200 mb-1">Profession</label>
                
                {!showCustomProfession ? (
                  <div className="space-y-3">
                    {/* Search existing professions */}
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                      <input
                        type="text"
                        value={professionSearch}
                        onChange={(e) => setProfessionSearch(e.target.value)}
                        className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                        placeholder="Search professions..."
                      />
                    </div>

                    {/* Profession selection */}
                    <div className="max-h-40 overflow-y-auto bg-purple-900 bg-opacity-30 rounded-lg border border-purple-600">
                      {filteredProfessions.map((profession) => (
                        <button
                          key={profession.id}
                          type="button"
                          onClick={() => handleProfessionSelect(profession.name)}
                          className={`w-full text-left px-4 py-2 hover:bg-purple-700 hover:bg-opacity-50 transition-colors flex justify-between items-center ${
                            formData.speciality === profession.name ? 'bg-violet-600 text-white' : 'text-purple-200'
                          }`}
                        >
                          <span>{profession.name}</span>
                          <span className="text-xs text-purple-400">
                            {profession.usage_count} workers
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Add custom profession button */}
                    <button
                      type="button"
                      onClick={handleCustomProfessionToggle}
                      className="w-full flex items-center justify-center py-2 px-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg hover:from-green-700 hover:to-emerald-700 transition-all"
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      Add New Profession
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="relative">
                      <Settings className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                      <input
                        type="text"
                        name="customProfession"
                        value={formData.customProfession}
                        onChange={handleInputChange}
                        required
                        className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                        placeholder="Enter your profession (e.g., Driver, Cook, etc.)"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCustomProfession(false)}
                      className="text-sm text-purple-300 hover:text-white transition-colors"
                    >
                      ← Back to profession list
                    </button>
                  </div>
                )}

                {formData.speciality && (
                  <div className="mt-2 p-2 bg-violet-900 bg-opacity-30 rounded-lg border border-violet-600">
                    <p className="text-sm text-violet-300">
                      Selected: <span className="font-medium text-white">{formData.speciality}</span>
                    </p>
                  </div>
                )}
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
              <input
                type="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                required
                minLength={6}
                className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                placeholder="Create a password"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">Confirm Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
              <input
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                required
                minLength={6}
                className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                placeholder="Confirm your password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white py-3 px-4 rounded-lg hover:from-violet-700 hover:to-purple-700 focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-medium transform hover:scale-105"
          >
            {loading ? 'Creating Account...' : `Sign Up as ${userType === 'user' ? 'Customer' : 'Worker'}`}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-purple-300">
            Already have an account?{' '}
            <a href="/login" className="text-violet-400 hover:text-violet-300 font-medium">
              Sign in here
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default SignupForm;