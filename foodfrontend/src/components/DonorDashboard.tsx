import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';
import { Plus, Package, Clock, MapPin, Trash2, Eye, CheckCircle2, Clock3, UtensilsCrossed, RefreshCw, Users } from 'lucide-react';
import TrackingModal from './TrackingModal';
import DashboardInsights from './DashboardInsights';
import FoodImageReview, { type FoodImageAssessment } from './FoodImageReview';
import ProfileSettings from './ProfileSettings';
import DeliveryProof from './DeliveryProof';
import PickupFeedback from './PickupFeedback';
import ReschedulePickupWindow from './ReschedulePickupWindow';

interface FoodDonation {
  id: number;
  pickup_id?: number | null;
  donor: number;
  donor_email: string;
  donor_name: string;
  title: string;
  description: string;
  quantity: string;
  estimated_servings?: number | null;
  food_type: string;
  prepared_at: string | null;
  storage_condition: string;
  allergen_info: string;
  handling_confirmed: boolean;
  expiry_time: string;
  pickup_window_start?: string | null;
  pickup_window_end?: string | null;
  pickup_resolution_status?: string | null;
  pickup_address: string;
  pickup_latitude?: number | null;
  pickup_longitude?: number | null;
  status: string;
  otp_code?: string | null;
  created_at: string;
  updated_at: string;
  food_image?: string | null;
  image_assessment?: FoodImageAssessment | null;
  delivery_photo?: string | null;
}

export default function DonorDashboard() {
  const { user, signOut } = useAuth();
  const [donations, setDonations] = useState<FoodDonation[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedDonation, setSelectedDonation] = useState<number | null>(null);
  const [foodImage, setFoodImage] = useState<File | null>(null);
  const [foodImagePreview, setFoodImagePreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [pickupLocation, setPickupLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locatingPickup, setLocatingPickup] = useState(false);
  const [donationView, setDonationView] = useState<'available' | 'in-progress' | 'history'>('available');
  const [reviewingDonationId, setReviewingDonationId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    quantity: '',
    estimated_servings: '',
    food_type: 'cooked' as const,
    prepared_at: '',
    storage_condition: '',
    allergen_info: '',
    handling_confirmed: false,
    expiry_time: '',
    pickup_window_start: '',
    pickup_window_end: '',
    pickup_address: '',
  });

  useEffect(() => {
    loadDonations();
  }, []);

  useEffect(() => {
    if (!foodImage) {
      setFoodImagePreview(null);
      return;
    }
    const previewUrl = URL.createObjectURL(foodImage);
    setFoodImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [foodImage]);

  const loadDonations = async () => {
    try {
      const response = await api.get('/donations/');
      setDonations(response.data.results || response.data);
    } catch (error) {
      console.error('Failed to load donations:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setSubmitting(true);
  setFormError('');

  try {
    const payload = new FormData();
    payload.append('title', formData.title);
    payload.append('description', formData.description);
    payload.append('quantity', formData.quantity);
    if (formData.estimated_servings) payload.append('estimated_servings', formData.estimated_servings);
    payload.append('food_type', formData.food_type);
    payload.append('prepared_at', new Date(formData.prepared_at).toISOString());
    payload.append('storage_condition', formData.storage_condition);
    payload.append('allergen_info', formData.allergen_info);
    payload.append('handling_confirmed', String(formData.handling_confirmed));
    payload.append('expiry_time', new Date(formData.expiry_time).toISOString());
    payload.append('pickup_window_start', new Date(formData.pickup_window_start).toISOString());
    payload.append('pickup_window_end', new Date(formData.pickup_window_end).toISOString());
    payload.append('pickup_address', formData.pickup_address);
    if (pickupLocation) {
      payload.append('pickup_latitude', pickupLocation.latitude.toFixed(6));
      payload.append('pickup_longitude', pickupLocation.longitude.toFixed(6));
    }
    if (foodImage) payload.append('food_image', foodImage);
    await api.post('/donations/', payload);
    setFormData({
      title: '',
      description: '',
      quantity: '',
      estimated_servings: '',
      food_type: 'cooked',
      prepared_at: '',
      storage_condition: '',
      allergen_info: '',
      handling_confirmed: false,
      expiry_time: '',
      pickup_window_start: '',
      pickup_window_end: '',
      pickup_address: '',
    });
    setFoodImage(null);
    setPickupLocation(null);
    setShowForm(false);
    await loadDonations();
  } catch (error: any) {
    const apiError = error.response?.data;
    const firstFieldError = apiError && typeof apiError === 'object'
      ? Object.values(apiError).flat().find((value) => typeof value === 'string')
      : null;
    setFormError(typeof firstFieldError === 'string' ? firstFieldError : 'Could not post this donation. Please review the details and try again.');
  } finally {
    setSubmitting(false);
  }
};

  const pinPickupLocation = () => {
    if (!navigator.geolocation) {
      setFormError('Location is not available in this browser. You can still post using the pickup address.');
      return;
    }
    setLocatingPickup(true);
    setFormError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPickupLocation({ latitude: coords.latitude, longitude: coords.longitude });
        setLocatingPickup(false);
      },
      () => {
        setFormError('Could not get your location. Allow location access or continue with the pickup address.');
        setLocatingPickup(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };
  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this donation?')) {
      try {
        await api.delete(`/donations/${id}/`);
        loadDonations();
      } catch (error: any) {
        console.error('Failed to delete donation:', error);
        alert(error.response?.data?.error || 'Failed to delete donation');
      }
    }
  };

  const cancelClaim = async (donation: FoodDonation) => {
    if (!donation.pickup_id) return;
    const reason = window.prompt('Why are you cancelling this donation? Please enter at least 10 characters.');
    if (!reason) return;
    try {
      await api.post(`/pickups/${donation.pickup_id}/resolve/`, { outcome: 'cancelled', reason });
      await loadDonations();
    } catch (error: any) {
      alert(error.response?.data?.error || 'Could not cancel this donation.');
    }
  };

  const reviewDonationPhoto = async (donationId: number) => {
    setReviewingDonationId(donationId);
    try {
      const response = await api.post(`/donations/${donationId}/review-image/`);
      setDonations((current) => current.map((donation) => donation.id === donationId ? response.data : donation));
    } catch (error: any) {
      alert(error.response?.data?.error || 'Could not review this photo. Check the AI service configuration and try again.');
    } finally {
      setReviewingDonationId(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available':
        return 'bg-green-100 text-green-800';
      case 'claimed':
        return 'bg-blue-100 text-blue-800';
      case 'picked_up':
        return 'bg-yellow-100 text-yellow-800';
      case 'delivered':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const statusCount = (status: string) => donations.filter((donation) => donation.status === status).length;
  const inProgressCount = statusCount('claimed') + statusCount('picked_up');
  const foodTypeNames: Record<string, string> = {
    cooked: 'Cooked food', packaged: 'Packaged food', fresh_produce: 'Fresh produce', baked: 'Baked goods', other: 'Other',
  };
  const foodTypeColors: Record<string, string> = {
    cooked: '#16a34a', packaged: '#2563eb', fresh_produce: '#84cc16', baked: '#f59e0b', other: '#8b5cf6',
  };
  const foodTypes = [...new Set(donations.map((donation) => donation.food_type || 'other'))];

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Food Share</h1>
            <p className="text-sm text-gray-600">Welcome, {user?.profile?.full_name}</p>
          </div>
          <div className="flex items-center gap-2"><ProfileSettings /><button onClick={() => signOut()} className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900">Sign Out</button></div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <DashboardInsights
          eyebrow="Donor workspace"
          title={`Welcome back${user?.profile?.full_name ? `, ${user.profile.full_name}` : ''}`}
          description="See how your food offers are moving from available to delivered, and keep the next pickup on track."
          metrics={[
            { label: 'Total offers', value: donations.length, note: 'all your food offers', icon: UtensilsCrossed, tone: 'bg-green-100 text-green-800' },
            { label: 'Available', value: statusCount('available'), note: 'ready to be claimed', icon: Package, tone: 'bg-lime-100 text-lime-800' },
            { label: 'In progress', value: inProgressCount, note: 'claimed or picked up', icon: Clock3, tone: 'bg-blue-100 text-blue-800' },
            { label: 'Delivered', value: statusCount('delivered'), note: 'completed handoffs', icon: CheckCircle2, tone: 'bg-emerald-100 text-emerald-800' },
          ]}
          reports={[
            { label: 'Status', title: 'Donation pipeline', description: 'Your offers by current status.', values: [
              { label: 'Available', value: statusCount('available'), color: '#65a30d' },
              { label: 'Claimed', value: statusCount('claimed'), color: '#2563eb' },
              { label: 'Picked up', value: statusCount('picked_up'), color: '#f59e0b' },
              { label: 'Delivered', value: statusCount('delivered'), color: '#16a34a' },
            ] },
            { label: 'Food type', title: 'Offers by food type', description: 'See the kinds of food you have shared.', values: foodTypes.map((type) => ({
              label: foodTypeNames[type] ?? type,
              value: donations.filter((donation) => (donation.food_type || 'other') === type).length,
              color: foodTypeColors[type] ?? '#64748b',
            })) },
          ]}
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">My Donations</h2>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void loadDonations()}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2"
              title="Refresh donation status and pickup code"
            >
              <RefreshCw size={18} /> Refresh
            </button>
            <button
              onClick={() => setShowForm(!showForm)}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
            >
              <Plus size={20} />
              {showForm ? 'Cancel' : 'New Donation'}
            </button>
          </div>
        </div>

        <nav aria-label="Donation views" className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          {([
            ['available', 'Available', statusCount('available')],
            ['in-progress', 'In progress', inProgressCount],
            ['history', 'Delivery history', statusCount('delivered')],
          ] as const).map(([key, label, count]) => <button key={key} type="button" onClick={() => setDonationView(key)} className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition ${donationView === key ? 'bg-emerald-800 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>{label}<span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${donationView === key ? 'bg-white/20' : 'bg-slate-100 text-slate-600'}`}>{count}</span></button>)}
        </nav>

        {showForm && (
          <div className="bg-white rounded-lg shadow-md p-6 mb-6">
            <h3 className="text-xl font-semibold mb-4">Share Your Food</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    placeholder="e.g., Homemade Biryani"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Food Type
                  </label>
                  <select
                    value={formData.food_type}
                    onChange={(e) => setFormData({ ...formData, food_type: e.target.value as any })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="cooked">Cooked Food</option>
                    <option value="packaged">Packaged Food</option>
                    <option value="fresh_produce">Fresh Produce</option>
                    <option value="baked">Baked Goods</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quantity
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    placeholder="e.g., Serves 10 people"
                  />
                </div>
                <div>
                  <label htmlFor="estimated-servings" className="mb-1 block text-sm font-medium text-gray-700">Estimated servings <span className="font-normal text-gray-500">(for matching)</span></label>
                  <input id="estimated-servings" type="number" min="1" value={formData.estimated_servings} onChange={(e) => setFormData({ ...formData, estimated_servings: e.target.value })} className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:ring-2 focus:ring-green-500" placeholder="Optional number of people" />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Best Before
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formData.expiry_time}
                    onChange={(e) => setFormData({ ...formData, expiry_time: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label htmlFor="pickup-window-start" className="mb-1 block text-sm font-medium text-gray-700">Pickup window starts</label>
                  <input id="pickup-window-start" type="datetime-local" required value={formData.pickup_window_start} onChange={(e) => setFormData({ ...formData, pickup_window_start: e.target.value })} className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:ring-2 focus:ring-green-500" />
                </div>
                <div>
                  <label htmlFor="pickup-window-end" className="mb-1 block text-sm font-medium text-gray-700">Pickup window ends</label>
                  <input id="pickup-window-end" type="datetime-local" required value={formData.pickup_window_end} onChange={(e) => setFormData({ ...formData, pickup_window_end: e.target.value })} className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:ring-2 focus:ring-green-500" />
                </div>
                <div>
                  <label htmlFor="prepared-at" className="mb-1 block text-sm font-medium text-gray-700">Prepared or packaged at</label>
                  <input id="prepared-at" type="datetime-local" required value={formData.prepared_at} onChange={(e) => setFormData({ ...formData, prepared_at: e.target.value })} className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:border-transparent focus:ring-2 focus:ring-green-500" />
                </div>
                <div>
                  <label htmlFor="storage-condition" className="mb-1 block text-sm font-medium text-gray-700">How has it been stored?</label>
                  <select id="storage-condition" required value={formData.storage_condition} onChange={(e) => setFormData({ ...formData, storage_condition: e.target.value })} className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2 focus:ring-2 focus:ring-green-500">
                    <option value="">Select storage condition</option><option value="ambient">Room temperature</option><option value="refrigerated">Refrigerated</option><option value="frozen">Frozen</option><option value="hot_held">Kept hot</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="allergen-info" className="mb-1 block text-sm font-medium text-gray-700">Allergen information</label>
                <input id="allergen-info" required value={formData.allergen_info} onChange={(e) => setFormData({ ...formData, allergen_info: e.target.value })} className="w-full rounded-lg border border-gray-300 px-4 py-2 focus:ring-2 focus:ring-green-500" placeholder="List known allergens, or write ‘None known’ or ‘Unknown’" />
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <input type="checkbox" required checked={formData.handling_confirmed} onChange={(e) => setFormData({ ...formData, handling_confirmed: e.target.checked })} className="mt-1 h-4 w-4 accent-green-700" />
                <span><strong>I confirm these details are accurate.</strong> I have described how the food was prepared or packaged and stored. This checklist shares information; it does not certify food safety.</span>
              </label>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description
                </label>
                <textarea
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  placeholder="Describe the food, ingredients, dietary info..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Pickup Address
                </label>
                <input
                  type="text"
                  required
                  value={formData.pickup_address}
                  onChange={(e) => {
                    setFormData({ ...formData, pickup_address: e.target.value });
                    setPickupLocation(null);
                  }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  placeholder="Where NGOs can collect the food"
                />
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button type="button" onClick={pinPickupLocation} disabled={locatingPickup} className="inline-flex items-center gap-2 rounded-lg border border-green-700 px-3 py-2 text-sm font-semibold text-green-800 hover:bg-green-50 disabled:opacity-60">
                      <MapPin size={16} /> {locatingPickup ? 'Getting location…' : pickupLocation ? 'Refresh pickup pin' : 'Pin pickup location'}
                    </button>
                    {pickupLocation && <span className="text-sm text-green-800">Pickup location pinned for nearby NGO matching.</span>}
                    <span className="text-xs text-slate-500">Exact coordinates are only used to calculate distance and are not shown to NGOs.</span>
                  </div>
              </div>

              <div className="rounded-xl border border-dashed border-green-300 bg-green-50/60 p-4">
                <label htmlFor="food-image" className="block text-sm font-semibold text-slate-800">Food photo <span className="font-normal text-slate-500">(optional)</span></label>
                <p className="mt-1 text-xs leading-5 text-slate-500">Add a clear photo. After you post, it is sent to AI for a visible-condition review, and the notes are attached to the offer. JPEG, PNG, WebP, or GIF; up to 5 MB.</p>
                <input id="food-image" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) { setFoodImage(null); return; }
                  if (file.size > 5 * 1024 * 1024) { setFormError('Choose an image that is 5 MB or smaller.'); e.currentTarget.value = ''; return; }
                  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) { setFormError('Choose a JPEG, PNG, WebP, or GIF image.'); e.currentTarget.value = ''; return; }
                  setFormError('');
                  setFoodImage(file);
                }} className="mt-3 block w-full text-sm text-slate-600 file:mr-4 file:rounded-lg file:border-0 file:bg-green-800 file:px-4 file:py-2 file:font-semibold file:text-white hover:file:bg-green-900" />
                {foodImagePreview && <div className="mt-4 flex flex-wrap items-start gap-4"><img src={foodImagePreview} alt="Preview of selected donated food" className="h-36 w-36 rounded-xl object-cover" /><button type="button" onClick={() => setFoodImage(null)} className="text-sm font-semibold text-rose-700 hover:text-rose-900">Remove photo</button></div>}
              </div>

              {formError && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">{formError}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-green-600 text-white py-3 rounded-lg font-medium hover:bg-green-700 disabled:cursor-wait disabled:opacity-70 transition-colors"
              >
                {submitting ? (foodImage ? 'Posting & reviewing photo…' : 'Posting donation…') : 'Post Donation'}
              </button>
            </form>
          </div>
        )}

        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto"></div>
          </div>
        ) : donations.length === 0 ? (
          <div className="bg-white rounded-lg shadow-md p-12 text-center">
            <Package size={48} className="mx-auto text-gray-400 mb-4" />
            <h3 className="text-xl font-semibold text-gray-900 mb-2">No donations yet</h3>
            <p className="text-gray-600">Share your extra food to help those in need</p>
          </div>
        ) : (
          <>
          {(() => {
            const filteredDonations = donations.filter((donation) => donationView === 'available'
              ? donation.status === 'available'
              : donationView === 'in-progress'
                ? ['claimed', 'picked_up'].includes(donation.status)
                : ['delivered', 'cancelled', 'expired'].includes(donation.status));
            return filteredDonations.length === 0
              ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><h3 className="font-semibold text-slate-900">No {donationView === 'history' ? 'completed deliveries' : donationView === 'in-progress' ? 'active donations' : 'available donations'} yet</h3><p className="mt-1 text-sm text-slate-500">Your donation activity will appear here as it moves through the handoff.</p></div>
              : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDonations.map((donation) => (
              <div key={donation.id} className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
                <div className="p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="text-lg font-semibold text-gray-900">{donation.title}</h3>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(donation.status)}`}>
                      {donation.status.replace('_', ' ')}
                    </span>
                  </div>

                  <p className="text-gray-600 text-sm mb-4 line-clamp-2">{donation.description}</p>

                  {donation.status === 'claimed' && donation.otp_code && (
                    <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Pickup code</p>
                      <p className="mt-1 font-mono text-3xl font-bold tracking-[0.25em] text-emerald-950">{donation.otp_code}</p>
                      <p className="mt-2 text-xs leading-5 text-emerald-900">Share this code with the NGO in person when they collect the food. Do not share it before the handoff.</p>
                    </div>
                  )}

                  {donation.status === 'available' && donation.pickup_id && ['released', 'no_show'].includes(donation.pickup_resolution_status || '') && <ReschedulePickupWindow donationId={donation.id} expiryTime={donation.expiry_time} onSaved={() => void loadDonations()} />}

                  <FoodImageReview imageUrl={donation.food_image} assessment={donation.image_assessment} onRetry={donation.food_image && donation.image_assessment?.status === 'unavailable' ? () => reviewDonationPhoto(donation.id) : undefined} retrying={reviewingDonationId === donation.id} />

                  {donation.delivery_photo && <div className="mb-4"><DeliveryProof imageUrl={donation.delivery_photo} completedAt={donation.updated_at} audience="donor" /></div>}
                  {donation.status === 'delivered' && <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3"><p className="text-sm font-bold text-emerald-900">Delivery complete</p><p className="mt-1 text-xs text-emerald-800">Completed {new Date(donation.updated_at).toLocaleString()}</p><p className="mt-2 text-xs leading-5 text-emerald-800">This offer is saved in your delivery history for transparency.</p></div>}
                  {donation.status === 'delivered' && donation.pickup_id && <PickupFeedback pickupId={donation.pickup_id} />}

                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Package size={16} />
                      <span>{donation.quantity}</span>
                    </div>
                    {donation.estimated_servings && <div className="flex items-center gap-2 text-gray-600"><Users size={16} /><span>About {donation.estimated_servings} servings</span></div>}
                    {donation.pickup_window_start && donation.pickup_window_end && <div className="flex items-start gap-2 text-gray-600"><Clock3 size={16} /><span>Pickup window: {new Date(donation.pickup_window_start).toLocaleString()} – {new Date(donation.pickup_window_end).toLocaleTimeString()}</span></div>}
                    <div className="flex items-center gap-2 text-gray-600">
                      <Clock size={16} />
                      <span>{new Date(donation.expiry_time).toLocaleString()}</span>
                    </div>
                    {donation.prepared_at && <div className="flex items-center gap-2 text-gray-600"><Clock3 size={16} /><span>Prepared {new Date(donation.prepared_at).toLocaleString()}</span></div>}
                    <div className="text-gray-600"><span className="font-semibold">Storage:</span> {donation.storage_condition?.replace(/_/g, ' ') || 'Not provided'}</div>
                    <div className="text-gray-600"><span className="font-semibold">Allergens:</span> {donation.allergen_info || 'Not provided'}</div>
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin size={16} />
                      <span className="line-clamp-1">{donation.pickup_address}</span>
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2">
                    {(donation.status !== 'available' || donation.pickup_id) && (
                      <button
                        onClick={() => setSelectedDonation(donation.id)}
                        className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                      >
                        <Eye size={16} />
                        Track
                      </button>
                    )}
                    {donation.status === 'available' && (
                      <button
                        onClick={() => handleDelete(donation.id)}
                        className="flex-1 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
                      >
                        <Trash2 size={16} />
                        Delete
                      </button>
                    )}
                    {donation.status === 'claimed' && donation.pickup_id && <button onClick={() => void cancelClaim(donation)} className="rounded-lg border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Cancel donation</button>}
                  </div>
                  {['cancelled', 'expired'].includes(donation.status) && <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold capitalize text-slate-700">Offer {donation.status}</p>}
                </div>
              </div>
            ))}
          </div>;
          })()}
          </>
        )}
      </div>

      {selectedDonation && (
        <TrackingModal
          donationId={selectedDonation}
          onClose={() => setSelectedDonation(null)}
        />
      )}
    </div>
  );
}
