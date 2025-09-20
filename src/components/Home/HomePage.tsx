import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, Worker, professionService, Profession, isSupabaseAvailable } from '../../lib/supabase';
import { authService } from '../../lib/auth';
import { mapsService, Location } from '../../lib/maps';
import { Search, Star, Shield, Clock, Users, Wrench, Home, Car, MapPin, Filter, User, Phone, Mail, Navigation, Target, AlertCircle } from 'lucide-react';

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState<'hero' | 'workers'>('hero');
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [professions, setProfessions] = useState<Profession[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProfession, setSelectedProfession] = useState('');
  const [locationSearch, setLocationSearch] = useState('');
  const [radiusKm, setRadiusKm] = useState(10);
  const [userLocation, setUserLocation] = useState<Location | null>(null);
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [selectedWorker, setSelectedWorker] = useState<Worker | null>(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [mapsAvailable, setMapsAvailable] = useState(false);

  const services = [
    { icon: Wrench, name: 'AC Technician', description: 'Expert AC repair and maintenance' },
    { icon: Home, name: 'Plumber', description: 'Professional plumbing services' },
    { icon: Car, name: 'Auto Mechanic', description: 'Car and bike repair services' },
    { icon: Wrench, name: 'Electrician', description: 'Electrical installation and repair' },
    { icon: Home, name: 'Carpenter', description: 'Custom carpentry work' },
    { icon: Home, name: 'Painter', description: 'Interior and exterior painting' }
  ];

  const features = [
    {
      icon: Shield,
      title: 'Verified Workers',
      description: 'All workers are verified and background-checked for your safety'
    },
    {
      icon: Star,
      title: 'Quality Assurance',
      description: 'Read reviews and ratings from real customers before booking'
    },
    {
      icon: Clock,
      title: 'Quick Booking',
      description: 'Book skilled workers instantly with our easy-to-use platform'
    },
    {
      icon: Users,
      title: 'Local Experts',
      description: 'Connect with skilled professionals in your local area'
    }
  ];

  useEffect(() => {
    checkConnections();
    loadProfessions();
    loadWorkers();
    initializeMaps();
  }, []);

  const checkConnections = () => {
    if (!isSupabaseAvailable()) {
      setConnectionError('Database connection not configured. Please check your Supabase settings.');
    } else {
      setConnectionError(null);
    }
  };

  const initializeMaps = async () => {
    const available = await mapsService.initialize();
    setMapsAvailable(available);
  };

  const getCurrentLocation = async () => {
    if (!mapsAvailable) {
      alert('Location services are not available. Please ensure Google Maps API is configured.');
      return;
    }

    setLocationLoading(true);
    try {
      const location = await mapsService.getCurrentLocation();
      if (location) {
        setUserLocation(location);
        const address = await mapsService.reverseGeocode(location.lat, location.lng);
        if (address) {
          setLocationSearch(address);
        }
      } else {
        alert('Unable to get your current location. Please check your browser permissions.');
      }
    } catch (error) {
      console.error('Error getting location:', error);
      alert('Error getting your location. Please try again.');
    } finally {
      setLocationLoading(false);
    }
  };

  const loadProfessions = async () => {
    if (!isSupabaseAvailable()) {
      return;
    }

    try {
      const data = await professionService.getAllProfessions();
      setProfessions(data);
      setConnectionError(null);
    } catch (error) {
      console.error('Error loading professions:', error);
      setConnectionError('Unable to load professions. Please check your database configuration.');
    }
  };

  const loadWorkers = async () => {
    if (!isSupabaseAvailable()) {
      setConnectionError('Database connection not configured. Please check your Supabase settings in the .env file.');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('workers')
        .select(`
          *,
          professions!workers_profession_id_fkey (name)
        `)
        .order('rating', { ascending: false });

      if (error) {
        console.error('Supabase error:', error);
        throw new Error(`Database error: ${error.message}`);
      }
      
      setWorkers(data || []);
      setConnectionError(null);
    } catch (error) {
      console.error('Error loading workers:', error);
      
      // More specific error handling
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        setConnectionError('Unable to connect to the database. Please ensure your Supabase configuration is correct in the .env file and restart the development server.');
      } else if (error instanceof Error) {
        setConnectionError(`Database error: ${error.message}`);
      } else {
        setConnectionError('Unable to load workers. Please check your internet connection and database configuration.');
      }
      setWorkers([]);
    } finally {
      setLoading(false);
    }
  };

  const searchWorkers = async () => {
    if (!isSupabaseAvailable()) {
      alert('Database connection not available. Please check your configuration.');
      return;
    }

    setLoading(true);
    try {
      // If we have user location and radius, use location-based search
      if (userLocation && radiusKm > 0 && mapsAvailable) {
        const { data, error } = await supabase
          .rpc('find_workers_within_radius', {
            center_lat: userLocation.lat,
            center_lng: userLocation.lng,
            radius_km: radiusKm,
            profession_filter: selectedProfession || null,
            search_term: searchTerm || null
          });

        if (error) throw error;
        
        // Transform the data to match our Worker interface
        const workersWithProfessions = await Promise.all(
          (data || []).map(async (worker: any) => {
            const { data: professionData } = await supabase
              .from('professions')
              .select('name')
              .eq('id', worker.profession_id)
              .single();

            return {
              ...worker,
              professions: professionData
            };
          })
        );

        setWorkers(workersWithProfessions);
      } else {
        // Regular search without location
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

        if (locationSearch) {
          query = query.ilike('address', `%${locationSearch}%`);
        }

        const { data, error } = await query.order('rating', { ascending: false });

        if (error) throw error;
        setWorkers(data || []);
      }
      setConnectionError(null);
    } catch (error) {
      console.error('Error searching workers:', error);
      
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        setConnectionError('Unable to connect to the database. Please check your Supabase configuration.');
      } else if (error instanceof Error) {
        setConnectionError(`Search error: ${error.message}`);
      } else {
        setConnectionError('Error searching workers. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBookWorker = (worker: Worker) => {
    if (!isSupabaseAvailable()) {
      alert('Booking is not available. Please check your database configuration.');
      return;
    }

    const currentUser = authService.getCurrentUser();
    if (!currentUser) {
      // Store the selected worker and redirect to login
      localStorage.setItem('pendingBooking', JSON.stringify(worker));
      navigate('/login');
      return;
    }
    
    setSelectedWorker(worker);
    setShowBookingModal(true);
  };

  const handleFindWorkers = () => {
    setActiveSection('workers');
    loadWorkers();
  };

  const handleJoinAsWorker = () => {
    navigate('/signup');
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
    const matchesLocation = !locationSearch || worker.address.toLowerCase().includes(locationSearch.toLowerCase());
    return matchesProfession && matchesSearch && matchesLocation;
  });

  // Connection Error Banner
  const ConnectionErrorBanner = () => {
    if (!connectionError) return null;

    return (
      <div className="bg-red-900 bg-opacity-50 border border-red-600 text-red-300 px-4 py-3 rounded-lg mb-6 flex items-center">
        <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" />
        <div>
          <p className="font-medium">Connection Error</p>
          <p className="text-sm">{connectionError}</p>
          <p className="text-xs mt-1">
            To fix this: 1) Copy .env.example to .env, 2) Add your Supabase URL and key, 3) Restart the dev server
          </p>
        </div>
      </div>
    );
  };

  if (activeSection === 'workers') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-black via-purple-900 to-violet-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="mb-8 text-center">
            <button
              onClick={() => setActiveSection('hero')}
              className="mb-4 text-purple-300 hover:text-white transition-colors"
            >
              ← Back to Home
            </button>
            <h1 className="text-3xl font-bold text-white mb-2">Find Skilled Workers</h1>
            <p className="text-purple-200">Browse and book verified professionals in your area</p>
          </div>

          <ConnectionErrorBanner />

          {/* Search and Filters */}
          <div className="bg-black bg-opacity-40 backdrop-blur-lg p-6 rounded-2xl border border-purple-700 mb-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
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
                    placeholder="e.g., AC mechanic"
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
                    value={locationSearch}
                    onChange={(e) => setLocationSearch(e.target.value)}
                    placeholder="Search location..."
                    className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white placeholder-purple-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-purple-200 mb-1">
                  Range
                </label>
                <div className="relative">
                  <Navigation className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-purple-400" />
                  <select
                    value={radiusKm}
                    onChange={(e) => setRadiusKm(Number(e.target.value))}
                    className="w-full pl-10 pr-3 py-2 bg-purple-900 bg-opacity-50 border border-purple-600 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-transparent text-white"
                  >
                    <option value={5}>5 km</option>
                    <option value={10}>10 km</option>
                    <option value={15}>15 km</option>
                    <option value={25}>25 km</option>
                    <option value={50}>50 km</option>
                    <option value={0}>No limit</option>
                  </select>
                </div>
              </div>

              <div className="flex items-end">
                <button
                  onClick={getCurrentLocation}
                  disabled={locationLoading || !mapsAvailable}
                  className="w-full bg-gradient-to-r from-green-600 to-emerald-600 text-white py-2 px-4 rounded-lg hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 transition-all transform hover:scale-105"
                  title={!mapsAvailable ? 'Location services not available' : ''}
                >
                  {locationLoading ? (
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Locating...
                    </div>
                  ) : (
                    <div className="flex items-center justify-center">
                      <Target className="h-4 w-4 mr-2" />
                      My Location
                    </div>
                  )}
                </button>
              </div>

              <div className="flex items-end">
                <button
                  onClick={searchWorkers}
                  disabled={loading || !isSupabaseAvailable()}
                  className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white py-2 px-4 rounded-lg hover:from-violet-700 hover:to-purple-700 disabled:opacity-50 transition-all transform hover:scale-105"
                >
                  {loading ? 'Searching...' : 'Search'}
                </button>
              </div>
            </div>

            {userLocation && mapsAvailable && (
              <div className="mt-4 text-center">
                <p className="text-sm text-green-400">
                  📍 Location detected - showing workers within {radiusKm}km radius
                </p>
              </div>
            )}

            {!mapsAvailable && (
              <div className="mt-4 text-center">
                <p className="text-sm text-yellow-400">
                  ⚠️ Location services unavailable - using text-based location search only
                </p>
              </div>
            )}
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
                  {worker.distance_km && (
                    <div className="flex items-center text-sm text-green-400">
                      <Navigation className="h-4 w-4 mr-2" />
                      <span>{worker.distance_km.toFixed(1)} km away</span>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => handleBookWorker(worker)}
                  disabled={!isSupabaseAvailable()}
                  className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white py-2 px-4 rounded-lg hover:from-violet-700 hover:to-purple-700 transition-all transform hover:scale-105 disabled:opacity-50"
                >
                  {isSupabaseAvailable() ? 'Book Now' : 'Booking Unavailable'}
                </button>
              </div>
            ))}
          </div>

          {filteredWorkers.length === 0 && !loading && isSupabaseAvailable() && (
            <div className="text-center py-12">
              <User className="h-12 w-12 text-purple-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">No workers found</h3>
              <p className="text-purple-300">Try adjusting your search criteria or expanding your search radius</p>
            </div>
          )}

          {!isSupabaseAvailable() && (
            <div className="text-center py-12">
              <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">Service Unavailable</h3>
              <p className="text-purple-300">Please configure your database connection to view workers</p>
            </div>
          )}

          {/* Booking Modal */}
          {showBookingModal && selectedWorker && (
            <BookingModal
              worker={selectedWorker}
              onClose={() => setShowBookingModal(false)}
              onSuccess={() => {
                setShowBookingModal(false);
                setSelectedWorker(null);
              }}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-black via-purple-900 to-violet-900">
      {/* Connection Error Banner */}
      {connectionError && (
        <div className="bg-red-900 bg-opacity-50 border-b border-red-600">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
            <div className="flex items-center text-red-300">
              <AlertCircle className="h-5 w-5 mr-3 flex-shrink-0" />
              <div>
                <p className="font-medium">Service Configuration Required</p>
                <p className="text-sm">Some features may be limited. Please check your environment configuration.</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hero Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-4xl md:text-6xl font-bold text-white mb-6">
              Find Skilled Workers
              <span className="block bg-gradient-to-r from-violet-400 to-purple-400 bg-clip-text text-transparent">Near You</span>
            </h1>
            <p className="text-xl text-purple-200 mb-8 max-w-2xl mx-auto">
              Connect with verified local professionals for all your home and business needs. 
              Quality service, fair prices, guaranteed satisfaction.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={handleFindWorkers}
                className="bg-gradient-to-r from-violet-600 to-purple-600 text-white px-8 py-4 rounded-lg font-semibold hover:from-violet-700 hover:to-purple-700 transform hover:scale-105 transition-all shadow-lg border border-purple-500"
              >
                Find Workers
              </button>
              <button
                onClick={handleJoinAsWorker}
                className="bg-black bg-opacity-40 backdrop-blur-lg text-violet-300 px-8 py-4 rounded-lg font-semibold border border-purple-600 hover:bg-purple-900 hover:bg-opacity-50 transform hover:scale-105 transition-all shadow-lg"
              >
                Join as Worker
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Popular Services
            </h2>
            <p className="text-xl text-purple-200">
              Find skilled professionals for every job
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {services.map((service, index) => (
              <div
                key={index}
                className="bg-black bg-opacity-40 backdrop-blur-lg p-8 rounded-2xl border border-purple-700 hover:border-violet-500 transition-all transform hover:-translate-y-2 hover:scale-105"
              >
                <div className="bg-gradient-to-r from-violet-600 to-purple-600 p-4 rounded-2xl w-16 h-16 flex items-center justify-center mb-6">
                  <service.icon className="h-8 w-8 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-3">
                  {service.name}
                </h3>
                <p className="text-purple-200">
                  {service.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Why Choose WorkerConnect?
            </h2>
            <p className="text-xl text-purple-200">
              We make finding and hiring skilled workers simple and secure
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="text-center p-6 bg-black bg-opacity-40 backdrop-blur-lg rounded-2xl border border-purple-700 hover:border-violet-500 transition-all transform hover:scale-105"
              >
                <div className="bg-gradient-to-r from-violet-600 to-purple-600 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-6">
                  <feature.icon className="h-8 w-8 text-white" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-3">
                  {feature.title}
                </h3>
                <p className="text-purple-200">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-violet-600 to-purple-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-white mb-6">
            Ready to Get Started?
          </h2>
          <p className="text-xl text-purple-100 mb-8 max-w-2xl mx-auto">
            Join thousands of satisfied customers and skilled workers on our platform
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <button
              onClick={handleFindWorkers}
              className="bg-white text-violet-600 px-8 py-4 rounded-lg font-semibold hover:bg-gray-100 transform hover:scale-105 transition-all shadow-lg"
            >
              Find Workers Now
            </button>
            <button
              onClick={handleJoinAsWorker}
              className="border-2 border-white text-white px-8 py-4 rounded-lg font-semibold hover:bg-white hover:text-violet-600 transform hover:scale-105 transition-all"
            >
              Join as Worker
            </button>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 text-center">
            <div className="bg-black bg-opacity-40 backdrop-blur-lg p-6 rounded-2xl border border-purple-700">
              <div className="text-3xl md:text-4xl font-bold text-violet-400 mb-2">1000+</div>
              <div className="text-purple-200">Verified Workers</div>
            </div>
            <div className="bg-black bg-opacity-40 backdrop-blur-lg p-6 rounded-2xl border border-purple-700">
              <div className="text-3xl md:text-4xl font-bold text-purple-400 mb-2">5000+</div>
              <div className="text-purple-200">Happy Customers</div>
            </div>
            <div className="bg-black bg-opacity-40 backdrop-blur-lg p-6 rounded-2xl border border-purple-700">
              <div className="text-3xl md:text-4xl font-bold text-violet-400 mb-2">4.8★</div>
              <div className="text-purple-200">Average Rating</div>
            </div>
            <div className="bg-black bg-opacity-40 backdrop-blur-lg p-6 rounded-2xl border border-purple-700">
              <div className="text-3xl md:text-4xl font-bold text-purple-400 mb-2">24/7</div>
              <div className="text-purple-200">Support Available</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

// Booking Modal Component
const BookingModal: React.FC<{
  worker: Worker;
  onClose: () => void;
  onSuccess: () => void;
}> = ({ worker, onClose, onSuccess }) => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    service_date: '',
    notes: '',
    user_address: ''
  });
  const [loading, setLoading] = useState(false);

  const currentUser = authService.getCurrentUser();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!currentUser) {
      // Store booking data and redirect to login
      localStorage.setItem('pendingBooking', JSON.stringify({
        worker,
        bookingData: formData
      }));
      navigate('/login');
      return;
    }

    if (!isSupabaseAvailable()) {
      alert('Booking service is not available. Please check your configuration.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase
        .from('bookings')
        .insert({
          user_id: currentUser.id,
          worker_id: worker.id,
          service_type: worker.speciality,
          service_date: formData.service_date,
          user_address: formData.user_address,
          notes: formData.notes,
          status: 'pending'
        });

      if (error) throw error;

      alert('Booking request sent successfully!');
      onSuccess();
    } catch (error) {
      console.error('Error creating booking:', error);
      
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        alert('Unable to connect to the database. Please check your configuration and try again.');
      } else {
        alert('Failed to create booking. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50">
      <div className="bg-black bg-opacity-90 backdrop-blur-lg border border-purple-700 rounded-2xl max-w-md w-full p-6">
        <h3 className="text-lg font-semibold text-white mb-4">
          Book {worker.name}
        </h3>
        
        {/* Worker Contact Info - Only shown after login */}
        {currentUser && (
          <div className="bg-purple-900 bg-opacity-30 p-4 rounded-lg mb-4 border border-purple-600">
            <h4 className="font-medium text-white mb-2">Worker Contact:</h4>
            <div className="space-y-1">
              {worker.phone && (
                <div className="flex items-center text-sm text-purple-200">
                  <Phone className="h-4 w-4 mr-2" />
                  <span>{worker.phone}</span>
                </div>
              )}
              {worker.email && (
                <div className="flex items-center text-sm text-purple-200">
                  <Mail className="h-4 w-4 mr-2" />
                  <span>{worker.email}</span>
                </div>
              )}
            </div>
          </div>
        )}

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
              disabled={loading || !isSupabaseAvailable()}
              className="flex-1 px-4 py-2 bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-lg hover:from-violet-700 hover:to-purple-700 transition-all disabled:opacity-50"
            >
              {loading ? 'Booking...' : currentUser ? (isSupabaseAvailable() ? 'Book Worker' : 'Service Unavailable') : 'Login to Book'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default HomePage;