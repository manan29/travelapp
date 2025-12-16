import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../App';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Plane, MapPin, Calendar, Plus, Sparkles, Trash2, ImageIcon } from 'lucide-react';
import { toast, Toaster } from 'sonner';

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
  const [showImageDialog, setShowImageDialog] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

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

  const handleDeleteTrip = async (tripId, e) => {
    e.stopPropagation(); // Prevent card click
    if (window.confirm('Are you sure you want to delete this trip?')) {
      try {
        await axios.delete(`${API}/trips/${tripId}`);
        toast.success('Trip deleted successfully');
        fetchTrips();
      } catch (error) {
        toast.error('Failed to delete trip');
      }
    }
  };

  const handleAddImage = (trip, e) => {
    e.stopPropagation();
    setSelectedTrip(trip);
    setImageUrl(trip.destination_image_url || '');
    setShowImageDialog(true);
  };

  const handleSaveImage = async () => {
    if (!selectedTrip || !imageUrl) return;
    
    setUploadingImage(true);
    try {
      await axios.put(`${API}/trips/${selectedTrip.id}`, {
        ...selectedTrip,
        destination_image_url: imageUrl
      });
      toast.success('Image updated successfully');
      setShowImageDialog(false);
      setImageUrl('');
      setSelectedTrip(null);
      fetchTrips();
    } catch (error) {
      toast.error('Failed to update image');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCreateTrip = async (e) => {
    e.preventDefault();
    try {
      const tripData = {
        ...formData,
        budget: formData.budget ? parseFloat(formData.budget) : null
      };
      
      // Create trip first
      const response = await axios.post(`${API}/trips`, tripData);
      const tripId = response.data.id;
      
      // Then fetch and update image in background
      try {
        const imageResponse = await axios.post(`${API}/trips/${tripId}/fetch-image`);
        // Image will be updated, we'll see it on next refresh
      } catch (imgError) {
        console.log('Image fetch in progress');
      }
      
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-[#FF6B35] to-[#F7931E] rounded-xl flex items-center justify-center">
                <Plane className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl sm:text-3xl font-bold text-[#1A202C]" style={{ fontFamily: 'Outfit, sans-serif' }}>Nomad Flow</h1>
                <p className="text-xs sm:text-sm text-[#718096] hidden sm:block">Your travel companion</p>
              </div>
            </div>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="create-trip-btn" className="bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white rounded-lg shadow-sm h-9 sm:h-11 px-3 sm:px-6 text-sm sm:text-base">
                  <Plus className="w-4 h-4 sm:mr-2" />
                  <span className="hidden sm:inline">Create Trip</span>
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
                      className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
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
                      className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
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
                        className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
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
                        className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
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
                      className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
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
                      className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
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
                      className="bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg resize-none"
                      rows={3}
                    />
                  </div>
                  <Button data-testid="submit-create-trip-btn" type="submit" className="w-full bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white h-11 rounded-lg">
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
            <div className="w-32 h-32 bg-gradient-to-br from-[#FF6B35]/10 to-[#E36414]/10 rounded-full flex items-center justify-center mb-6">
              <Plane className="w-16 h-16 text-[#FF6B35]" />
            </div>
            <h2 className="text-2xl font-semibold text-[#1A202C] mb-2" style={{ fontFamily: 'Outfit, sans-serif' }}>No trips yet</h2>
            <p className="text-[#718096] mb-6">Start planning your next adventure</p>
            <Button onClick={() => setDialogOpen(true)} className="bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white rounded-lg h-11 px-6">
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
            <div data-testid="trips-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {trips.map((trip) => {
                const status = getTripStatus(trip.start_date, trip.end_date);
                const completedTodos = trip.todos.filter(t => t.completed).length;
                const totalTodos = trip.todos.length;
                
                return (
                  <div
                    key={trip.id}
                    data-testid={`trip-card-${trip.id}`}
                    onClick={() => navigate(`/trip/${trip.id}`)}
                    className="trip-card bg-white border border-gray-100 rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer group relative"
                    style={{ boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)' }}
                  >
                    <div 
                      className="h-40 sm:h-48 relative overflow-hidden"
                      style={{
                        backgroundImage: trip.destination_image_url 
                          ? `linear-gradient(to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.5)), url(${trip.destination_image_url})`
                          : 'linear-gradient(135deg, #FF6B35 0%, #F7931E 100%)',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center'
                      }}
                    >
                      <div className="absolute top-3 sm:top-4 right-3 sm:right-4 flex items-center gap-2">
                        <button
                          data-testid={`add-image-${trip.id}`}
                          onClick={(e) => handleAddImage(trip, e)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-2 bg-[#FF6B35] hover:bg-[#F7931E] rounded-full backdrop-blur-sm"
                          title="Add/change image"
                        >
                          <ImageIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                        </button>
                        <button
                          data-testid={`delete-trip-${trip.id}`}
                          onClick={(e) => handleDeleteTrip(trip.id, e)}
                          className="opacity-0 group-hover:opacity-100 transition-opacity p-2 bg-red-500 hover:bg-red-600 rounded-full backdrop-blur-sm"
                          title="Delete trip"
                        >
                          <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                        </button>
                        <span className={`text-xs font-medium px-2 sm:px-3 py-1 rounded-full backdrop-blur-sm ${getStatusColor(status)} border border-white/20`}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </span>
                      </div>
                      <div className="absolute bottom-3 sm:bottom-4 left-3 sm:left-4 text-white">
                        <h3 className="text-xl sm:text-2xl font-bold drop-shadow-lg" style={{ fontFamily: 'Outfit, sans-serif' }}>
                          {trip.destination}
                        </h3>
                        <p className="text-xs sm:text-sm opacity-90 drop-shadow">{trip.country}</p>
                      </div>
                    </div>
                    <div className="p-4 sm:p-6">
                      <div className="flex items-center gap-2 text-xs sm:text-sm text-[#718096] mb-4">
                        <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        <span className="truncate">{formatDate(trip.start_date)} - {formatDate(trip.end_date)}</span>
                      </div>
                      {totalTodos > 0 && (
                        <div className="pt-3 sm:pt-4 border-t border-gray-100">
                          <div className="flex items-center justify-between text-xs sm:text-sm">
                            <span className="text-[#718096]">Tasks Progress</span>
                            <span className="font-medium text-[#FF6B35]">{completedTodos}/{totalTodos}</span>
                          </div>
                          <div className="mt-2 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-[#FF6B35] rounded-full transition-all duration-300"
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

      {/* Add Image Dialog */}
      <Dialog open={showImageDialog} onOpenChange={setShowImageDialog}>
        <DialogContent className="sm:max-w-[500px] bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold flex items-center gap-2" style={{ fontFamily: 'Outfit, sans-serif' }}>
              <ImageIcon className="w-6 h-6 text-[#FF6B35]" />
              Add Trip Image
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <div>
              <Label htmlFor="image-url">Image URL</Label>
              <Input
                data-testid="image-url-input"
                id="image-url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/photo-..."
                className="h-11 bg-white border-gray-200 focus:border-[#FF6B35] focus:ring-[#FF6B35]/20 rounded-lg"
              />
              <p className="text-xs text-[#718096] mt-2">
                Tip: Search for &ldquo;{selectedTrip?.destination}&rdquo; on{' '}
                <a 
                  href={`https://unsplash.com/s/photos/${selectedTrip?.destination}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#FF6B35] hover:underline"
                >
                  Unsplash.com
                </a>
                , right-click on an image, and copy image address
              </p>
            </div>
            
            {imageUrl && (
              <div className="mt-4">
                <Label>Preview</Label>
                <div 
                  className="mt-2 h-48 rounded-xl bg-cover bg-center border border-gray-200"
                  style={{ 
                    backgroundImage: `linear-gradient(to bottom, rgba(0,0,0,0.3), rgba(0,0,0,0.5)), url(${imageUrl})`
                  }}
                >
                  <div className="flex items-end h-full p-4">
                    <div className="text-white">
                      <h3 className="text-2xl font-bold drop-shadow-lg" style={{ fontFamily: 'Outfit, sans-serif' }}>
                        {selectedTrip?.destination}
                      </h3>
                      <p className="text-sm opacity-90 drop-shadow">{selectedTrip?.country}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <Button 
                onClick={() => setShowImageDialog(false)}
                variant="outline"
                className="flex-1 h-11 rounded-lg"
              >
                Cancel
              </Button>
              <Button 
                data-testid="save-image-btn"
                onClick={handleSaveImage}
                disabled={!imageUrl || uploadingImage}
                className="flex-1 bg-[#FF6B35] hover:bg-[#FF6B35]/90 text-white h-11 rounded-lg disabled:opacity-50"
              >
                {uploadingImage ? 'Saving...' : 'Save Image'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Toaster position="top-right" richColors />
    </div>
  );
};

export default Dashboard;