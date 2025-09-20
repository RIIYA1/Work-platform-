import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../../lib/auth';
import { supabase, Booking, Rating, Worker } from '../../lib/supabase';
import { Calendar, Clock, User, Star, History, BarChart3, MapPin, Phone, Mail } from 'lucide-react';

const WorkerDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'bookings' | 'history' | 'ratings'>('bookings');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [workerProfile, setWorkerProfile] = useState<Worker | null>(null);
  const [loading, setLoading] = useState(false);

  const currentUser = authService.getCurrentUser();

  useEffect(() => {
    if (!currentUser || !authService.isWorker()) {
      navigate('/login');
      return;
    }
    loadWorkerProfile();
    loadBookings();
    loadRatings();
  }, [currentUser, navigate]);

  const loadWorkerProfile = async () => {
    if (!currentUser) return;

    try {
      const { data, error } = await supabase
        .from('workers')
        .select('*')
        .eq('id', currentUser.id)
        .single();

      if (error) throw error;
      setWorkerProfile(data);
    } catch (error) {
      console.error('Error loading worker profile:', error);
    }
  };

  const loadBookings = async () => {
    if (!currentUser) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          users (name, phone, email)
        `)
        .eq('worker_id', currentUser.id)
        .order('service_date', { ascending: true });

      if (error) throw error;
      setBookings(data || []);
    } catch (error) {
      console.error('Error loading bookings:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadRatings = async () => {
    if (!currentUser) return;

    try {
      const { data, error } = await supabase
        .from('ratings')
        .select(`
          *,
          users (name),
          bookings (service_type, service_date)
        `)
        .eq('worker_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRatings(data || []);
    } catch (error) {
      console.error('Error loading ratings:', error);
    }
  };

  const updateBookingStatus = async (bookingId: string, status: string) => {
    try {
      const { error } = await supabase
        .from('bookings')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', bookingId);

      if (error) throw error;
      
      loadBookings();
      alert(`Booking ${status} successfully!`);
    } catch (error) {
      console.error('Error updating booking status:', error);
      alert('Failed to update booking status.');
    }
  };

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`h-4 w-4 ${i < rating ? 'text-yellow-400 fill-current' : 'text-gray-500'}`}
      />
    ));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-900 text-yellow-300 border border-yellow-600';
      case 'confirmed': return 'bg-blue-900 text-blue-300 border border-blue-600';
      case 'completed': return 'bg-green-900 text-green-300 border border-green-600';
      case 'cancelled': return 'bg-red-900 text-red-300 border border-red-600';
      default: return 'bg-gray-900 text-gray-300 border border-gray-600';
    }
  };

  const upcomingBookings = bookings.filter(booking => 
    booking.status === 'pending' || booking.status === 'confirmed'
  );

  const completedBookings = bookings.filter(booking => 
    booking.status === 'completed'
  );

  // Calculate rating statistics
  const ratingStats = {
    average: workerProfile?.rating || 0,
    total: workerProfile?.total_ratings || 0,
    distribution: [5, 4, 3, 2, 1].map(star => ({
      star,
      count: ratings.filter(r => r.rating === star).length
    }))
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-purple-900 to-violet-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header with Worker Stats */}
        <div className="bg-gradient-to-r from-violet-600 to-purple-600 rounded-2xl p-8 text-white mb-8 border border-purple-500">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center">
            <div>
              <h1 className="text-3xl font-bold mb-2">
                Welcome back, {currentUser?.name}!
              </h1>
              <p className="text-purple-100 mb-4">
                {workerProfile?.speciality} • {workerProfile?.experience} years experience
              </p>
              <div className="flex items-center space-x-4">
                <div className="flex items-center space-x-1">
                  {renderStars(Math.round(ratingStats.average))}
                  <span className="ml-2 font-medium">
                    {ratingStats.average.toFixed(1)} ({ratingStats.total} reviews)
                  </span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-6 md:mt-0">
              <div className="bg-white bg-opacity-20 backdrop-blur-lg rounded-lg p-4 text-center border border-purple-400">
                <div className="text-2xl font-bold">{upcomingBookings.length}</div>
                <div className="text-sm text-purple-100">Upcoming</div>
              </div>
              <div className="bg-white bg-opacity-20 backdrop-blur-lg rounded-lg p-4 text-center border border-purple-400">
                <div className="text-2xl font-bold">{completedBookings.length}</div>
                <div className="text-sm text-purple-100">Completed</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-purple-700 mb-8">
          <nav className="-mb-px flex space-x-8">
            {[
              { id: 'bookings', label: 'My Bookings', icon: Calendar },
              { id: 'history', label: 'History', icon: History },
              { id: 'ratings', label: 'Ratings & Reviews', icon: BarChart3 }
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id as any)}
                className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm transition-all ${
                  activeTab === id
                    ? 'border-violet-400 text-violet-300'
                    : 'border-transparent text-purple-300 hover:text-white hover:border-purple-500'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Bookings Tab */}
        {activeTab === 'bookings' && (
          <div className="space-y-6">
            {loading ? (
              <div className="text-center py-8">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-violet-500 mx-auto"></div>
                <p className="text-purple-300 mt-4">Loading bookings...</p>
              </div>
            ) : (
              <>
                {upcomingBookings.map((booking) => (
                  <div key={booking.id} className="bg-black bg-opacity-40 backdrop-blur-lg rounded-2xl border border-purple-700 p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="font-semibold text-white text-lg">
                          {booking.service_type}
                        </h3>
                        <p className="text-purple-300">{booking.users?.name}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(booking.status)}`}>
                        {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                      <div className="flex items-center text-purple-300">
                        <Calendar className="h-4 w-4 mr-2" />
                        {new Date(booking.service_date).toLocaleDateString()} at{' '}
                        {new Date(booking.service_date).toLocaleTimeString([], { 
                          hour: '2-digit', 
                          minute: '2-digit' 
                        })}
                      </div>
                      <div className="flex items-start text-purple-300">
                        <MapPin className="h-4 w-4 mr-2 mt-0.5" />
                        <span>{booking.user_address}</span>
                      </div>
                      {booking.users?.phone && (
                        <div className="flex items-center text-purple-300">
                          <Phone className="h-4 w-4 mr-2" />
                          {booking.users.phone}
                        </div>
                      )}
                      {booking.users?.email && (
                        <div className="flex items-center text-purple-300">
                          <Mail className="h-4 w-4 mr-2" />
                          {booking.users.email}
                        </div>
                      )}
                    </div>

                    {booking.notes && (
                      <div className="bg-purple-900 bg-opacity-30 p-4 rounded-lg mb-4 border border-purple-600">
                        <h4 className="font-medium text-white mb-2">Customer Notes:</h4>
                        <p className="text-purple-200">{booking.notes}</p>
                      </div>
                    )}

                    <div className="flex space-x-3">
                      {booking.status === 'pending' && (
                        <>
                          <button
                            onClick={() => updateBookingStatus(booking.id, 'confirmed')}
                            className="bg-gradient-to-r from-blue-600 to-cyan-600 text-white px-4 py-2 rounded-lg hover:from-blue-700 hover:to-cyan-700 transition-all"
                          >
                            Accept Booking
                          </button>
                          <button
                            onClick={() => updateBookingStatus(booking.id, 'cancelled')}
                            className="bg-gradient-to-r from-red-600 to-pink-600 text-white px-4 py-2 rounded-lg hover:from-red-700 hover:to-pink-700 transition-all"
                          >
                            Decline
                          </button>
                        </>
                      )}
                      {booking.status === 'confirmed' && (
                        <button
                          onClick={() => updateBookingStatus(booking.id, 'completed')}
                          className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-4 py-2 rounded-lg hover:from-green-700 hover:to-emerald-700 transition-all"
                        >
                          Mark as Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                {upcomingBookings.length === 0 && (
                  <div className="text-center py-12">
                    <Calendar className="h-12 w-12 text-purple-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-white mb-2">No upcoming bookings</h3>
                    <p className="text-purple-300">New booking requests will appear here</p>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            {completedBookings.map((booking) => (
              <div key={booking.id} className="bg-black bg-opacity-40 backdrop-blur-lg rounded-2xl border border-purple-700 p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-semibold text-white">{booking.service_type}</h3>
                    <p className="text-purple-300">{booking.users?.name}</p>
                    <div className="mt-2 space-y-1">
                      {booking.users?.phone && (
                        <div className="flex items-center text-sm text-purple-300">
                          <Phone className="h-4 w-4 mr-2" />
                          <span>{booking.users.phone}</span>
                        </div>
                      )}
                      {booking.users?.email && (
                        <div className="flex items-center text-sm text-purple-300">
                          <Mail className="h-4 w-4 mr-2" />
                          <span>{booking.users.email}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-purple-300">
                      {new Date(booking.service_date).toLocaleDateString()}
                    </p>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(booking.status)}`}>
                      {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                    </span>
                  </div>
                </div>
                
                <div className="flex items-start text-purple-300 text-sm">
                  <MapPin className="h-4 w-4 mr-2 mt-0.5" />
                  <span>{booking.user_address}</span>
                </div>
              </div>
            ))}

            {completedBookings.length === 0 && (
              <div className="text-center py-12">
                <History className="h-12 w-12 text-purple-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-white mb-2">No completed bookings yet</h3>
                <p className="text-purple-300">Your completed work history will appear here</p>
              </div>
            )}
          </div>
        )}

        {/* Ratings Tab */}
        {activeTab === 'ratings' && (
          <div className="space-y-6">
            {/* Rating Summary */}
            <div className="bg-black bg-opacity-40 backdrop-blur-lg rounded-2xl border border-purple-700 p-6">
              <h3 className="text-lg font-semibold text-white mb-6">Rating Overview</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="text-center">
                  <div className="text-4xl font-bold text-white mb-2">
                    {ratingStats.average.toFixed(1)}
                  </div>
                  <div className="flex items-center justify-center mb-2">
                    {renderStars(Math.round(ratingStats.average))}
                  </div>
                  <div className="text-sm text-purple-300">
                    Based on {ratingStats.total} reviews
                  </div>
                </div>
                <div className="space-y-2">
                  {ratingStats.distribution.map(({ star, count }) => (
                    <div key={star} className="flex items-center space-x-3">
                      <span className="text-sm text-purple-300 w-8">{star}★</span>
                      <div className="flex-1 bg-purple-900 bg-opacity-50 rounded-full h-2">
                        <div 
                          className="bg-gradient-to-r from-yellow-400 to-orange-400 h-2 rounded-full"
                          style={{ 
                            width: ratingStats.total > 0 ? `${(count / ratingStats.total) * 100}%` : '0%' 
                          }}
                        />
                      </div>
                      <span className="text-sm text-purple-300 w-8">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Individual Ratings */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-white">Customer Reviews</h3>
              {ratings.map((rating) => (
                <div key={rating.id} className="bg-black bg-opacity-40 backdrop-blur-lg rounded-2xl border border-purple-700 p-6">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h4 className="font-medium text-white">{rating.users?.name}</h4>
                      <p className="text-sm text-purple-300">
                        {rating.bookings?.service_type} • {' '}
                        {new Date(rating.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center space-x-1">
                      {renderStars(rating.rating)}
                      <span className="text-sm text-purple-300 ml-2">
                        {rating.rating}/5
                      </span>
                    </div>
                  </div>
                  
                  {rating.comment && (
                    <div className="bg-purple-900 bg-opacity-30 p-4 rounded-lg border border-purple-600">
                      <p className="text-purple-200">"{rating.comment}"</p>
                    </div>
                  )}
                </div>
              ))}

              {ratings.length === 0 && (
                <div className="text-center py-12">
                  <BarChart3 className="h-12 w-12 text-purple-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-white mb-2">No ratings yet</h3>
                  <p className="text-purple-300">Customer reviews will appear here after completed jobs</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkerDashboard;