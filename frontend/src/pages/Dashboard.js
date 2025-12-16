import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../App';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Plane, MapPin, Calendar, Plus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

const Dashboard = () => {
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    destination: '',
    country: '',
    start_date: '',
    end_date: '',
    budget: '',
    notes: '',
    owner: ''
  });

  useEffect(() => {
    fetchTrips();
  }, []);

  const fetchTrips = async () => {
    try {
      const response = await axios.get(`${API}/trips`);
      setTrips(response.data);
    } catch (error) {
      toast.error('Failed to load trips');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTrip = async (e) => {
    e.preventDefault();
    try {
      // Fetch destination image
      let destinationImageUrl = null;
      try {
        const imageResponse = await axios.get(`https://api.unsplash.com/search/photos`, {
          params: {
            query: `${formData.destination} landmark iconic`,
            per_page: 1,
            orientation: 'landscape'
          },
          headers: {
            'Authorization': 'Client-ID VZe803cC7ômOrFyFoKVJxM_ynW8XW3QQATn8jTPgTms'
          }
        });
        
        if (imageResponse.data.results && imageResponse.data.results.length > 0) {
          destinationImageUrl = imageResponse.data.results[0].urls.regular;
        }
      } catch (imgError) {
        console.log('Could not fetch destination image:', imgError);
      }

      const tripData = {
        ...formData,
        budget: formData.budget ? parseFloat(formData.budget) : null,
        destination_image_url: destinationImageUrl
      };
      await axios.post(`${API}/trips`, tripData);
      toast.success('Trip created successfully!');
      setDialogOpen(false);
      setFormData({ destination: '', country: '', start_date: '', end_date: '', budget: '', notes: '', owner: '' });
      fetchTrips();
    } catch (error) {
      toast.error('Failed to create trip');
    }
  };

  const getTripStatus = (startDate, endDate) => {
    const now = new Date();
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    if (now < start) return 'upcoming';
    if (now >= start && now <= end) return 'ongoing';
    return 'completed';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'upcoming': return 'bg-blue-100 text-blue-800';
      case 'ongoing': return 'bg-green-100 text-green-800';
      case 'completed': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-IN', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    });
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-[#0F4C5C] to-[#1A5F7A] rounded-xl flex items-center justify-center">
                <Plane className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-[#1A202C]" style={{ fontFamily: 'Outfit, sans-serif' }}>Nomad Flow</h1>
                <p className="text-sm text-[#718096]">Your travel companion</p>
              </div>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="create-trip-btn" className="bg-[#0F4C5C] hover:bg-[#0F4C5C]/90 text-white rounded-lg shadow-sm h-11 px-6">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Trip
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px] bg-white rounded-2xl">
                <DialogHeader>
                  <DialogTitle className="text-2xl font-semibold" style={{ fontFamily: 'Outfit, sans-serif' }}>Create New Trip</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleCreateTrip} className="space-y-4 mt-4">
                  <div>
                    <Label htmlFor="destination">Destination City</Label>
                    <Input
                      data-testid="trip-destination-input"
                      id="destination"
                      value={formData.destination}
                      onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                      placeholder="e.g., Dubai"
                      required
                      className="h-11 bg-white border-gray-200 focus:border-[#0F4C5C] focus:ring-[#0F4C5C]/20 rounded-lg"
                    />
                  </div>
                  <div>
                    <Label htmlFor="country">Country</Label>
                    <Input
                      data-testid="trip-country-input"
                      id="country"
                      value={formData.country}
                      onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                      placeholder="e.g., UAE"
                      required
                      className="h-11 bg-white border-gray-200 focus:border-[#0F4C5C] focus:ring-[#0F4C5C]/20 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="start_date">Start Date</Label>
                      <Input
                        data-testid="trip-start-date-input"
                        id="start_date"
                        type="date"
                        value={formData.start_date}
                        onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                        required
                        className="h-11 bg-white border-gray-200 focus:border-[#0F4C5C] focus:ring-[#0F4C5C]/20 rounded-lg"
                      />
                    </div>
                    <div>
                      <Label htmlFor="end_date">End Date</Label>
                      <Input
                        data-testid="trip-end-date-input"
                        id="end_date"
                        type="date"
                        value={formData.end_date}
                        onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                        required
                        className="h-11 bg-white border-gray-200 focus:border-[#0F4C5C] focus:ring-[#0F4C5C]/20 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="budget">Budget (₹)</Label>
                    <Input
                      data-testid="trip-budget-input"
                      id="budget"
                      type="number"
                      value={formData.budget}
                      onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                      placeholder="Optional"
                      className="h-11 bg-white border-gray-200 focus:border-[#0F4C5C] focus:ring-[#0F4C5C]/20 rounded-lg"
                    />
                  </div>
                  <div>
                    <Label htmlFor="owner">Owner Name/Email</Label>
                    <Input
                      data-testid="trip-owner-input"
                      id="owner"
                      value={formData.owner}
                      onChange={(e) => setFormData({ ...formData, owner: e.target.value })}
                      placeholder="Your name or email"
                      className="h-11 bg-white border-gray-200 focus:border-[#0F4C5C] focus:ring-[#0F4C5C]/20 rounded-lg"
                    />
                  </div>
                  <div>
                    <Label htmlFor="notes">Notes</Label>
                    <Textarea
                      data-testid="trip-notes-input"
                      id="notes"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Any additional notes..."
                      className="bg-white border-gray-200 focus:border-[#0F4C5C] focus:ring-[#0F4C5C]/20 rounded-lg resize-none"
                      rows={3}
                    />
                  </div>
                  <Button data-testid="submit-create-trip-btn" type="submit" className="w-full bg-[#0F4C5C] hover:bg-[#0F4C5C]/90 text-white h-11 rounded-lg">
                    Create Trip
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white rounded-2xl h-64 skeleton" />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div data-testid="empty-state" className="flex flex-col items-center justify-center py-20">
            <div className="w-32 h-32 bg-gradient-to-br from-[#0F4C5C]/10 to-[#E36414]/10 rounded-full flex items-center justify-center mb-6">
              <Plane className="w-16 h-16 text-[#0F4C5C]" />
            </div>
            <h2 className="text-2xl font-semibold text-[#1A202C] mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>No trips yet</h2>
            <p className="text-[#718096] mb-6">Start planning your next adventure</p>
            <Button onClick={() => setDialogOpen(true)} className="bg-[#0F4C5C] hover:bg-[#0F4C5C]/90 text-white rounded-lg h-11 px-6">
              <Plus className="w-4 h-4 mr-2" />
              Create Your First Trip
            </Button>
          </div>
        ) : (
          <div>
            <div className="mb-8">
              <h2 className="text-2xl font-semibold text-[#1A202C] mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>Your Trips</h2>
              <p className="text-[#718096]">Manage all your travel plans in one place</p>
            </div>
            <div data-testid="trips-grid" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trips.map((trip) => {
                const status = getTripStatus(trip.start_date, trip.end_date);
                const completedTodos = trip.todos.filter(t => t.completed).length;
                const totalTodos = trip.todos.length;
                
                return (
                  <div
                    key={trip.id}
                    data-testid={`trip-card-${trip.id}`}
                    onClick={() => navigate(`/trip/${trip.id}`)}
                    className="trip-card bg-white border border-gray-100 rounded-2xl overflow-hidden cursor-pointer group"
                    style={{ boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)' }}
                  >
                    <div 
                      className="h-48 relative overflow-hidden"
                      style={{
                        backgroundImage: trip.destination_image_url 
                          ? `linear-gradient(to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.5)), url(${trip.destination_image_url})`
                          : 'linear-gradient(135deg, #FF6B35 0%, #F7931E 100%)',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center'
                      }}
                    >
                      <div className="absolute top-4 right-4">
                        <span className={`text-xs font-medium px-3 py-1 rounded-full backdrop-blur-sm ${getStatusColor(status)} border border-white/20`}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </span>
                      </div>
                      <div className="absolute bottom-4 left-4 text-white">
                        <h3 className="text-2xl font-bold drop-shadow-lg" style={{ fontFamily: 'Outfit, sans-serif' }}>
                          {trip.destination}
                        </h3>
                        <p className="text-sm opacity-90 drop-shadow">{trip.country}</p>
                      </div>
                    </div>
                    <div className="p-6">
                      <div className="flex items-start gap-3 mb-4">
                        <MapPin className="w-5 h-5 text-[#0F4C5C] mt-1 flex-shrink-0" />
                        <div>
                          <h3 className="text-xl font-semibold text-[#1A202C] mb-1" style={{ fontFamily: 'Outfit, sans-serif' }}>
                            {trip.destination}
                          </h3>
                          <p className="text-sm text-[#718096]">{trip.country}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-[#718096] mb-4">
                        <Calendar className="w-4 h-4" />
                        <span>{formatDate(trip.start_date)} - {formatDate(trip.end_date)}</span>
                      </div>
                      {totalTodos > 0 && (
                        <div className="pt-4 border-t border-gray-100">
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-[#718096]">Tasks Progress</span>
                            <span className="font-medium text-[#0F4C5C]">{completedTodos}/{totalTodos}</span>
                          </div>
                          <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-[#0F4C5C] rounded-full transition-all duration-300"
                              style={{ width: `${totalTodos > 0 ? (completedTodos / totalTodos) * 100 : 0}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Dashboard;