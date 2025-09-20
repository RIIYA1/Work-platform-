import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../../lib/auth';
import { supabase, Worker, Booking, Rating, professionService, Profession } from '../../lib/supabase';
import { Search, MapPin, Star, Calendar, Clock, User, History, Info, Phone, Mail, Filter } from 'lucide-react';

const UserDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'search' | 'bookings' | 'history' | 'about'>('search');
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingHistory, setBookingHistory] = useState<any[]>([]);
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchLocation, setSearchLocation] = useState('');
  const [selectedProfession, setSelectedProfession] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [bookingToRate, setBookingToRate] = useState<any | null>(null);

  const currentUser = authService.getCurrentUser();

  useEffect(() => {
    if (!currentUser || !authService.isUser()) {
      navigate('/login');
      return;
    }
    loadProfessions();
    loadWorkers();
    loadBookings();
    loadBookingHistory();
  }, [currentUser, navigate]);

  const loadProfessions = async () => {
    try {
      const data = await professionService.getAllProfessions();
      setProfessions(data);
    } catch (error) {
      console.error('Error loading professions:', error);
    }
  };

  const loadWorkers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('workers')
        .select(`
          *,
          professions!workers_profession_id_fkey (name)
        `)
        .order('rating', { ascending: false });

      if (error) throw error;
      setWorkers(data || []);
    } catch (error) {
      console.error('Error loading workers:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadBookings = async () => {
    if (!currentUser) return;

    try {
      const { data, error } = await supabase
        .from('bookings')
        .select(`
          *,
          workers (name, speciality, phone, email, rating, total_ratings)
        `)
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setBookings(data || []);
    } catch (error) {
      console.error('Error loading bookings:', error);
    }
  };

  const loadBookingHistory = async () => {
    if (!currentUser) return;

    try {
      // Get completed bookings with worker details and check if they have ratings
      const { data: completedBookings, error } = await supabase
        .from('bookings')
        .select(`
          *,
          workers (name, speciality, phone, email, rating, total_ratings),
          ratings (id, rating, comment, created_at)
        `)
        .eq('user_id', currentUser.id)
        .eq('status', 'completed')
        .order('service_date', { ascending: false });

      if (error) throw error;
      setBookingHistory(completedBookings || []);
    } catch (error) {
      console.error('Error loading booking history:', error);
    }
  };

  const searchWorkers = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('workers')
        .select(`
          *,
          professions!workers_profession_id_fkey (name)
        `);

      if (selectedProfession) {
        query = query.eq('profession_id', selectedProfession);
      } else if (searchTerm) {
        query = query.ilike('speciality', `%${searchTerm}%`);
      }

      if (searchLocation) {
        query = query.ilike('address', `%${searchLocation}%`);
      }

      const { data, error } = await query.order('rating', { ascending: false });

      if (error) throw error;
      setWorkers(data || []);
    } catch (error) {
      console.error('Error searching workers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBookWorker = (worker: Worker) => {
    setSelectedWorker(worker);
    setShowBookingModal(true);
  };

  const submitBooking = async (bookingData: {
    service_date: string;
    notes: string;
    user_address: string;
  }) => {
    if (!currentUser || !selectedWorker) return;

    try {
      const { data, error } = await supabase
        .from('bookings')
        .insert({
          user_id: currentUser.id,
          worker_id: selectedWorker.id,
          service_type: selectedWorker.speciality,
          service_date: bookingData.service_date,
          user_address: bookingData.user_address,
          notes: bookingData.notes,
          status: 'pending'
        });

      if (error) throw error;

      setShowBookingModal(false);
      setSelectedWorker(null);
      loadBookings();
      alert('Booking request sent successfully!');
    } catch (error) {
      console.error('Error creating booking:', error);
      alert('Failed to create booking. Please try again.');
    }
  };

  const openRatingModal = (booking: any) => {
    setBookingToRate(booking);
    setShowRatingModal(true);
  };

  const submitRating = async (rating: number, comment: string) => {
    if (!currentUser || !bookingToRate) return;

    try {
      // Check if rating already exists
      const { data: existingRating } = await supabase
        .from('ratings')
        .select('id')
        .eq('booking_id', bookingToRate.id)
        .single();

      if (existingRating) {
        alert('You have already rated this worker for this booking.');
        setShowRatingModal(false);
        setBookingToRate(null);
        return;
      }

      const { error } = await supabase
        .from('ratings')
        .insert({
          user_id: currentUser.id,
          worker_id: bookingToRate.worker_id,
          booking_id: bookingToRate.id,
          rating,
          comment
        });

      if (error) throw error;

      setShowRatingModal(false);
      setBookingToRate(null);
      loadBookingHistory();
      loadWorkers(); // Reload workers to update ratings
      alert('Rating submitted successfully!');
    } catch (error) {
      console.error('Error submitting rating:', error);
      alert('Failed to submit rating. Please try again.');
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

  const filteredWorkers = workers.filter(worker => {
    const matchesProfession = !selectedProfession || worker.profession_id === selectedProfession;
    const matchesSearch = !searchTerm || worker.speciality.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesLocation = !searchLocation || worker.address.toLowerCase().includes(searchLocation.toLowerCase());
    return matchesProfession && matchesSearch && matchesLocation;
  });

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-purple-900 to-violet-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">
            Welcome back, {currentUser?.name}!
          </h1>
          <p className="text-purple-200">Find and book skilled workers for your needs</p>
        </div>

        {/* Tab Navigation */}
        <div className="border-b border-purple-700 mb-8">
          <nav className="-mb-px flex space-x-8">
            {[
              { id: 'search', label: 'Find Workers', icon: Search },
              { id: 'bookings', label: 'My Bookings', icon: Calendar },
              { id: 'history', label: 'History', icon: History },
              { id: 'about', label: 'About Us', icon: Info }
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

        {/* Search Tab */}
        {activeTab === 'search' && (
          <div className="space-y-6">
            {/* Search Filters */}
            <div className="bg-black bg-opacity-40 backdrop-blur-lg p-6 rounded-2xl border border-purple-700">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">
                    Profession
                  </label>
                  <div className="relative">
                    <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                    <select
                      value={selectedProfession}
                      onChange={(e) => setSelectedProfession(e.target.value)}
                      className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white"
                    >
                      <option value="">All Professions</option>
                      {professions.map((profession) => (
                        <option key={profession.id} value={profession.id}>
                          {profession.name} ({profession.usage_count})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">
                    Service Type
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search by service..."
                      className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-purple-200 mb-1">
                    Location
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                    <input
                      type="text"
                      value={searchLocation}
                      onChange={(e) => setSearchLocation(e.target.value)}
                      placeholder="Search by location..."
                      className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                    />
                  </div>
                </div>
                <div className="flex items-end">
                  <button
                    onClick={searchWorkers}
                    disabled={loading}
                    className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white py-2 px-4 rounded-lg hover:from-violet-700 hover:to-purple-700 disabled:opacity-50 transition-all transform hover:scale-105"
                  >
                    {loading ? 'Searching...' : 'Search Workers'}
                  </button>
                </div>
              </div>
            </div>

            {/* Workers Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredWorkers.map((worker) => (
                <div key={worker.id} className="bg-black bg-opacity-40 backdrop-blur-lg rounded-2xl border border-purple-700 p-6 hover:border-violet-500 transition-all transform hover:scale-105">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="bg-gradient-to-r from-violet-600 to-purple-600 p-2 rounded-full">
                        <User className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white">{worker.name}</h3>
                        <p className="text-sm text-purple-300">{worker.speciality}</p>
                        {worker.professions && (
                          <p className="text-xs text-purple-400">
                            Category: {worker.professions.name}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <div className="flex items-center space-x-1">
                        {renderStars(Math.round(worker.rating || 0))}
                      </div>
                      <span className="text-sm text-purple-300 mt-1">
                        {worker.rating ? worker.rating.toFixed(1) : '0.0'} ({worker.total_ratings || 0} reviews)
                      </span>
                    </div>
                  </div>
                  
                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-purple-300">
                      <Clock className="h-4 w-4 mr-2" />
                      {worker.experience} years experience
                    </div>
                    <div className="flex items-start text-sm text-purple-300">
                      <MapPin className="h-4 w-4 mr-2 mt-0.5" />
                      <span className="truncate">{worker.address}</span>
                    </div>
                    {worker.phone && (
                      <div className="flex items-center text-sm text-purple-300">
                        <Phone className="h-4 w-4 mr-2" />
                        <span>{worker.phone}</span>
                      </div>
                    )}
                    {worker.email && (
                      <div className="flex items-center text-sm text-purple-300">
                        <Mail className="h-4 w-4 mr-2" />
                        <span className="truncate">{worker.email}</span>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleBookWorker(worker)}
                    className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white py-2 px-4 rounded-lg hover:from-violet-700 hover:to-purple-700 transition-all transform hover:scale-105"
                  >
                    Book Now
                  </button>
                </div>
              ))}
            </div>

            {filteredWorkers.length === 0 && !loading && (
              <div className="text-center py-12">
                <User className="h-12 w-12 text-purple-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-white mb-2">No workers found</h3>
                <p className="text-purple-300">Try adjusting your search criteria</p>
              </div>
            )}
          </div>
        )}

        {/* Bookings Tab */}
        {activeTab === 'bookings' && (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <div key={booking.id} className="bg-black bg-opacity-40 backdrop-blur-lg p-6 rounded-2xl border border-purple-700">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-semibold text-white">
                      {booking.workers?.name}
                    </h3>
                    <p className="text-sm text-purple-300">{booking.service_type}</p>
                    <div className="flex items-center space-x-1 mt-2">
                      {renderStars(Math.round(booking.workers?.rating || 0))}
                      <span className="text-sm text-purple-300 ml-2">
                        {booking.workers?.rating ? booking.workers.rating.toFixed(1) : '0.0'} 
                        ({booking.workers?.total_ratings || 0} reviews)
                      </span>
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                    booking.status === 'pending' ? 'bg-yellow-900 text-yellow-300 border border-yellow-600' :
                    booking.status === 'confirmed' ? 'bg-blue-900 text-blue-300 border border-blue-600' :
                    booking.status === 'completed' ? 'bg-green-900 text-green-300 border border-green-600' :
                    'bg-red-900 text-red-300 border border-red-600'
                  }`}>
                    {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                  </span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div className="flex items-center text-sm text-purple-300">
                    <Calendar className="h-4 w-4 mr-2" />
                    {new Date(booking.service_date).toLocaleDateString()}
                  </div>
                  <div className="flex items-start text-sm text-purple-300">
                    <MapPin className="h-4 w-4 mr-2 mt-0.5" />
                    <span>{booking.user_address}</span>
                  </div>
                  {booking.workers?.phone && (
                    <div className="flex items-center text-sm text-purple-300">
                      <Phone className="h-4 w-4 mr-2" />
                      <span>{booking.workers.phone}</span>
                    </div>
                  )}
                  {booking.workers?.email && (
                    <div className="flex items-center text-sm text-purple-300">
                      <Mail className="h-4 w-4 mr-2" />
                      <span>{booking.workers.email}</span>
                    </div>
                  )}
                </div>

                {booking.notes && (
                  <p className="text-sm text-purple-300 mb-4">
                    <strong>Notes:</strong> {booking.notes}
                  </p>
                )}
              </div>
            ))}

            {bookings.length === 0 && (
              <div className="text-center py-12">
                <Calendar className="h-12 w-12 text-purple-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-white mb-2">No bookings yet</h3>
                <p className="text-purple-300">Start by finding and booking a worker</p>
              </div>
            )}
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            {bookingHistory.map((booking) => (
              <div key={booking.id} className="bg-black bg-opacity-40 backdrop-blur-lg p-6 rounded-2xl border border-purple-700">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-white">
                      {booking.workers?.name}
                    </h3>
                    <p className="text-sm text-purple-300">{booking.service_type}</p>
                    <div className="mt-2 space-y-1">
                      {booking.workers?.phone && (
                        <div className="flex items-center text-sm text-purple-300">
                          <Phone className="h-4 w-4 mr-2" />
                          <span>{booking.workers.phone}</span>
                        </div>
                      )}
                      {booking.workers?.email && (
                        <div className="flex items-center text-sm text-purple-300">
                          <Mail className="h-4 w-4 mr-2" />
                          <span>{booking.workers.email}</span>
                        </div>
                      )}
                      <div className="flex items-center space-x-1 mt-2">
                        <span className="text-sm text-purple-300 mr-2">Worker Rating:</span>
                        {renderStars(Math.round(booking.workers?.rating || 0))}
                        <span className="text-sm text-purple-300 ml-2">
                          {booking.workers?.rating ? booking.workers.rating.toFixed(1) : '0.0'} 
                          ({booking.workers?.total_ratings || 0} reviews)
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right ml-4">
                    <p className="text-sm text-purple-300">
                      {new Date(booking.service_date).toLocaleDateString()}
                    </p>
                    {booking.ratings && booking.ratings.length > 0 ? (
                      <div className="mt-2">
                        <div className="flex items-center justify-end space-x-1">
                          <span className="text-sm text-purple-300">Your Rating:</span>
                          {renderStars(booking.ratings[0].rating)}
                        </div>
                        {booking.ratings[0].comment && (
                          <div className="mt-2 bg-purple-900 bg-opacity-30 p-3 rounded-lg border border-purple-600 max-w-xs">
                            <p className="text-sm text-purple-200">"{booking.ratings[0].comment}"</p>
                            <p className="text-xs text-purple-400 mt-1">
                              {new Date(booking.ratings[0].created_at).toLocaleDateString()}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <button
                        onClick={() => openRatingModal(booking)}
                        className="mt-2 bg-gradient-to-r from-yellow-600 to-orange-600 text-white px-4 py-2 rounded-lg hover:from-yellow-700 hover:to-orange-700 transition-all text-sm"
                      >
                        Rate Worker
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {bookingHistory.length === 0 && (
              <div className="text-center py-12">
                <History className="h-12 w-12 text-purple-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-white mb-2">No history yet</h3>
                <p className="text-purple-300">Your completed bookings will appear here</p>
              </div>
            )}
          </div>
        )}

        {/* About Tab */}
        {activeTab === 'about' && (
          <div className="bg-black bg-opacity-40 backdrop-blur-lg rounded-2xl border border-purple-700 p-8">
            <h2 className="text-2xl font-bold text-white mb-6">About WorkerConnect</h2>
            <div className="prose max-w-none">
              <p className="text-purple-200 mb-4">
                WorkerConnect is your trusted platform for finding and hiring skilled local workers. 
                We connect customers with verified professionals across various trades and services.
              </p>
              
              <h3 className="text-lg font-semibold text-white mb-3">Our Services Include:</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mb-6">
                {professions.slice(0, 12).map((profession) => (
                  <div key={profession.id} className="flex items-center text-purple-200">
                    <div className="w-2 h-2 bg-violet-500 rounded-full mr-3"></div>
                    {profession.name} ({profession.usage_count} workers)
                  </div>
                ))}
              </div>

              <h3 className="text-lg font-semibold text-white mb-3">Why Choose Us?</h3>
              <ul className="space-y-2 mb-6">
                <li className="flex items-start text-purple-200">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3 mt-2"></div>
                  <span>Verified and experienced workers</span>
                </li>
                <li className="flex items-start text-purple-200">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3 mt-2"></div>
                  <span>Easy booking and scheduling</span>
                </li>
                <li className="flex items-start text-purple-200">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3 mt-2"></div>
                  <span>Transparent rating and review system</span>
                </li>
                <li className="flex items-start text-purple-200">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3 mt-2"></div>
                  <span>Dynamic profession system - workers can add new professions</span>
                </li>
                <li className="flex items-start text-purple-200">
                  <div className="w-2 h-2 bg-green-500 rounded-full mr-3 mt-2"></div>
                  <span>Local workers in your area</span>
                </li>
              </ul>

              <p className="text-purple-200">
                Need help? Contact us at contact@workerconnect.com or through our support system.
              </p>
            </div>
          </div>
        )}

        {/* Booking Modal */}
        {showBookingModal && selectedWorker && (
          <BookingModal
            worker={selectedWorker}
            onClose={() => setShowBookingModal(false)}
            onSubmit={submitBooking}
          />
        )}

        {/* Rating Modal */}
        {showRatingModal && bookingToRate && (
          <RatingModal
            booking={bookingToRate}
            onClose={() => setShowRatingModal(false)}
            onSubmit={submitRating}
          />
        )}
      </div>
    </div>
  );
};

// Booking Modal Component
const BookingModal: React.FC<{
  worker: Worker;
  onClose: () => void;
  onSubmit: (data: { service_date: string; notes: string; user_address: string }) => void;
}> = ({ worker, onClose, onSubmit }) => {
  const [formData, setFormData] = useState({
    service_date: '',
    notes: '',
    user_address: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-black bg-opacity-90 backdrop-blur-lg border border-purple-700 rounded-2xl max-w-md w-full p-6">
        <h3 className="text-lg font-semibold text-white mb-4">
          Book {worker.name}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">
              Service Date & Time
            </label>
            <input
              type="datetime-local"
              value={formData.service_date}
              onChange={(e) => setFormData(prev => ({ ...prev, service_date: e.target.value }))}
              required
              className="w-full px-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">
              Service Address
            </label>
            <textarea
              value={formData.user_address}
              onChange={(e) => setFormData(prev => ({ ...prev, user_address: e.target.value }))}
              required
              rows={3}
              className="w-full px-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none text-white placeholder-purple-300"
              placeholder="Enter the address where service is needed"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">
              Additional Notes
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none text-white placeholder-purple-300"
              placeholder="Any specific requirements or notes..."
            />
          </div>
          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-purple-300 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg hover:bg-purple-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-lg hover:from-violet-700 hover:to-purple-700 transition-all"
            >
              Book Worker
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Rating Modal Component
const RatingModal: React.FC<{
  booking: any;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => void;
}> = ({ booking, onClose, onSubmit }) => {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === 0) {
      alert('Please select a rating');
      return;
    }
    onSubmit(rating, comment);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-black bg-opacity-90 backdrop-blur-lg border border-purple-700 rounded-2xl max-w-md w-full p-6">
        <h3 className="text-lg font-semibold text-white mb-4">
          Rate {booking.workers?.name}
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-purple-200 mb-2">
              Rating
            </label>
            <div className="flex space-x-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="focus:outline-none"
                >
                  <Star
                    className={`h-8 w-8 ${
                      star <= rating ? 'text-yellow-400 fill-current' : 'text-gray-500'
                    } hover:text-yellow-400 transition-colors`}
                  />
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-purple-200 mb-1">
              Comment (Optional)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none text-white placeholder-purple-300"
              placeholder="Share your experience..."
            />
          </div>
          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 text-purple-300 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg hover:bg-purple-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-gradient-to-r from-yellow-600 to-orange-600 text-white rounded-lg hover:from-yellow-700 hover:to-orange-700 transition-all"
            >
              Submit Rating
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default UserDashboard;