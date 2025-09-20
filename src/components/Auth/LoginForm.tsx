import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authService } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { User, Briefcase, Mail, Phone, Lock } from 'lucide-react';

const LoginForm: React.FC = () => {
  const navigate = useNavigate();
  const [userType, setUserType] = useState<'user' | 'worker'>('user');
  const [contactType, setContactType] = useState<'email' | 'phone'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    contact: '',
    password: ''
  });

  useEffect(() => {
    // Check if there's a pending booking
    const pendingBooking = localStorage.getItem('pendingBooking');
    if (pendingBooking) {
      // Set user type to 'user' since they're trying to book
      setUserType('user');
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      let result;
      if (userType === 'user') {
        result = await authService.loginUser(formData.contact, formData.password);
      } else {
        result = await authService.loginWorker(formData.contact, formData.password);
      }

      if (result.success) {
        // Check for pending booking
        const pendingBooking = localStorage.getItem('pendingBooking');
        if (pendingBooking && userType === 'user') {
          try {
            const bookingData = JSON.parse(pendingBooking);
            
            // If it's just a worker object, redirect to home to book
            if (bookingData.id) {
              localStorage.removeItem('pendingBooking');
              navigate('/', { state: { bookWorker: bookingData } });
              return;
            }
            
            // If it's a complete booking with form data, create the booking
            if (bookingData.worker && bookingData.bookingData) {
              const { error } = await supabase
                .from('bookings')
                .insert({
                  user_id: result.user!.id,
                  worker_id: bookingData.worker.id,
                  service_type: bookingData.worker.speciality,
                  service_date: bookingData.bookingData.service_date,
                  user_address: bookingData.bookingData.user_address,
                  notes: bookingData.bookingData.notes,
                  status: 'pending'
                });

              if (!error) {
                localStorage.removeItem('pendingBooking');
                alert('Booking created successfully!');
                navigate('/user-dashboard');
                return;
              }
            }
          } catch (err) {
            console.error('Error processing pending booking:', err);
          }
          localStorage.removeItem('pendingBooking');
        }
        
        navigate(userType === 'user' ? '/user-dashboard' : '/worker-dashboard');
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError('Login failed. Please try again.');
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
          <h2 className="text-3xl font-bold text-white mb-2">Welcome Back</h2>
          <p className="text-purple-200">Sign in to your account</p>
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
            Login with:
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

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="bg-red-900 bg-opacity-50 border border-red-600 text-red-300 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">
              {contactType === 'email' ? 'Email Address' : 'Phone Number'}
            </label>
            <div className="relative">
              {contactType === 'email' ? (
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
              ) : (
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
              )}
              <input
                type={contactType === 'email' ? 'email' : 'tel'}
                name="contact"
                value={formData.contact}
                onChange={handleInputChange}
                required
                className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                placeholder={contactType === 'email' ? 'Enter your email' : 'Enter your phone number'}
              />
            </div>
          </div>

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
                className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                placeholder="Enter your password"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white py-3 px-4 rounded-lg hover:from-violet-700 hover:to-purple-700 focus:ring-2 focus:ring-violet-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all font-medium transform hover:scale-105"
          >
            {loading ? 'Signing In...' : `Sign In as ${userType === 'user' ? 'Customer' : 'Worker'}`}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-purple-300">
            Don't have an account?{' '}
            <Link to="/signup" className="text-violet-400 hover:text-violet-300 font-medium">
              Sign up here
            </Link>
          </p>
          <p className="text-purple-300 mt-2">
            <Link to="/" className="text-violet-400 hover:text-violet-300 font-medium">
              ← Back to Home
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;