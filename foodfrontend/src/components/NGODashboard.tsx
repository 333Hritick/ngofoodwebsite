import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';
import { Eye, TrendingUp, CheckCircle2, Clock3, PackageCheck, SearchCheck } from 'lucide-react';
import TrackingModal from './TrackingModal';
import UpdateStatusModal from './UpdateStatusModal';
import DashboardInsights from './DashboardInsights';
import FoodImageReview, { type FoodImageAssessment } from './FoodImageReview';
import ProfileSettings from './ProfileSettings';
import DeliveryProof from './DeliveryProof';
import PickupFeedback from './PickupFeedback';
import { useToast } from '../contexts/ToastContext';

type DonationStatus = "available" | "claimed" | "picked_up" | "delivered" | "cancelled" | "expired";

interface FoodDonation {
  id: number;
  title: string;
  description: string;
  status: DonationStatus;
  updated_at?: string;
  prepared_at?: string | null;
  storage_condition?: string;
  allergen_info?: string;
  handling_confirmed?: boolean;
  estimated_servings?: number | null;
  matches_food_needs?: boolean;
  within_capacity?: boolean | null;
  match_reasons?: string[];
  donor_name?: string;
  donor_phone?: string;
  donor_address?: string;
  food_image?: string | null;
  image_assessment?: FoodImageAssessment | null;
  delivery_photo?: string | null;
  distance_km?: number | null;
  pickup_window_start?: string | null;
  pickup_window_end?: string | null;
}

interface Pickup {
  id: number;
  donation: FoodDonation;   // ⭐ FIXED
  ngo: number;
  ngo_name: string;
  ngo_email: string;
  claimed_at: string;
  delivery_photo?: string | null;
  assigned_volunteer?: Volunteer | null;
  volunteer_assignment_status?: string;
  resolution_status?: string;
  resolution_reason?: string;
}

interface Volunteer {
  id: number;
  name: string;
  phone?: string;
  city?: string;
  availability?: string;
  is_available?: boolean;
}

export default function NGODashboard() {
  const { user, signOut } = useAuth();
  const { notify } = useToast();

  const [availableDonations, setAvailableDonations] = useState<FoodDonation[]>([]);
  const [myPickups, setMyPickups] = useState<Pickup[]>([]);
  const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
  const [assigningPickupId, setAssigningPickupId] = useState<number | null>(null);
  const [assignmentError, setAssignmentError] = useState('');
  const [assignmentErrorPickupId, setAssignmentErrorPickupId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'available' | 'in-progress' | 'history'>('available');
  const [selectedDonation, setSelectedDonation] = useState<number | null>(null);
  const [selectedPickup, setSelectedPickup] = useState<number | null>(null);
  const [ngoLocation, setNgoLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState('any');
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [preferredFoodTypes, setPreferredFoodTypes] = useState<string[]>([]);
  const [maxMeals, setMaxMeals] = useState('');
  const [savingNeeds, setSavingNeeds] = useState(false);
  const [needsMessage, setNeedsMessage] = useState('');
  const [releasePickupId, setReleasePickupId] = useState<number | null>(null);
  const [releaseReason, setReleaseReason] = useState('');
  const [releaseError, setReleaseError] = useState('');
  const [releasingPickupId, setReleasingPickupId] = useState<number | null>(null);
  const previousAssignmentStates = useRef<Map<number, string> | null>(null);

  useEffect(() => {
    void loadData();
    const refresh = window.setInterval(() => {
      void loadMyPickups();
      void loadAvailableVolunteers();
    }, 12000);
    return () => window.clearInterval(refresh);
  }, []);

  const loadData = async () => {
    await Promise.all([loadAvailableDonations(), loadMyPickups(), loadAvailableVolunteers(), loadNGOPreferences()]);
  };
const loadAvailableDonations = async () => {
  try {
    const res = await api.get('/donations/');
    setAvailableDonations(res.data.results || res.data);
  } catch (error) {
    console.error(error);
  }
};

  const findNearbyDonations = () => {
    if (!navigator.geolocation) {
      setLocationMessage('Location is not available in this browser.');
      return;
    }
    setLocating(true);
    setLocationMessage('');
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const location = { latitude: coords.latitude, longitude: coords.longitude };
      try {
        const res = await api.post('/donations/nearby/', location);
        setNgoLocation(location);
        setAvailableDonations(res.data.results || res.data);
        setLocationMessage('Nearby offers are sorted by distance. Your location is only used for this search.');
      } catch (error: any) {
        console.error('Nearby donation search failed:', error.response?.status, error.response?.data || error.message);
        const responseData = error.response?.data;
        const detail = typeof responseData === 'string'
          ? responseData
          : responseData?.error || responseData?.detail || responseData?.message;
        const status = error.response?.status;
        setLocationMessage(
          detail || (status === 404
            ? 'Nearby search is not available on the server yet. Deploy the latest backend update and try again.'
            : status === 403
              ? 'Nearby search is only available to NGO accounts. Sign in with your NGO account and try again.'
              : status === 401
                ? 'Your session has expired. Sign in again and retry nearby search.'
                : `Could not find nearby offers${status ? ` (server error ${status})` : ''}. Check the backend logs and try again.`),
        );
      } finally {
        setLocating(false);
      }
    }, () => {
      setLocationMessage('Location access was unavailable. You can still browse all offers.');
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  };

  const resetNearbySearch = () => {
    setNgoLocation(null);
    setRadiusKm('any');
    setLocationMessage('');
    void loadAvailableDonations();
  };

  const visibleDonations = availableDonations.filter((donation) => donation.status === 'available' && (
    radiusKm === 'any' || (donation.distance_km != null && donation.distance_km <= Number(radiusKm))
  ));
  const loadMyPickups = async () => {
    try {
      const res = await api.get('/pickups');
    const pickups: Pickup[] = res.data.results || res.data;
    const previous = previousAssignmentStates.current;
    pickups.forEach((pickup) => {
      const state = pickup.volunteer_assignment_status || 'pending';
      if (state === 'declined' && previous && previous.get(pickup.id) !== 'declined') {
        notify(`${pickup.assigned_volunteer?.name || 'The assigned volunteer'} declined “${pickup.donation?.title || 'a pickup'}”. Choose another available volunteer or release the pickup.`, 'info');
      }
    });
    previousAssignmentStates.current = new Map(pickups.map((pickup) => [pickup.id, pickup.volunteer_assignment_status || 'pending']));
    setMyPickups(pickups);
    } catch (error) {
      console.error(error);
    }
  };

  const loadAvailableVolunteers = async () => {
    try {
      const res = await api.get('/volunteers/available/');
      setVolunteers(res.data.results || res.data || []);
    } catch (error) {
      console.error('Could not load approved volunteers:', error);
    }
  };

  const loadNGOPreferences = async () => {
    try {
      const res = await api.get('/ngo/preferences/');
      setPreferredFoodTypes(res.data.preferred_food_types || []);
      setMaxMeals(res.data.max_meals_per_pickup ? String(res.data.max_meals_per_pickup) : '');
    } catch (error) {
      console.error('Could not load NGO matching preferences:', error);
    }
  };

  const saveNGOPreferences = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingNeeds(true);
    setNeedsMessage('');
    try {
      const res = await api.patch('/ngo/preferences/', {
        preferred_food_types: preferredFoodTypes,
        max_meals_per_pickup: maxMeals ? Number(maxMeals) : null,
      });
      setPreferredFoodTypes(res.data.preferred_food_types || []);
      setNeedsMessage('Matching preferences saved. Run nearby search again to re-rank offers.');
    } catch (error: any) {
      const data = error.response?.data;
      setNeedsMessage(data?.max_meals_per_pickup || data?.preferred_food_types || data?.error || 'Could not save matching preferences.');
    } finally {
      setSavingNeeds(false);
    }
  };

  const togglePreferredFood = (foodType: string) => setPreferredFoodTypes((current) => current.includes(foodType)
    ? current.filter((item) => item !== foodType)
    : [...current, foodType]);

  const assignVolunteer = async (pickupId: number, volunteerId: string) => {
    setAssigningPickupId(pickupId);
    setAssignmentError('');
    try {
      const response = await api.post(`/pickups/${pickupId}/assign-volunteer/`, { volunteer_id: volunteerId || null });
      setMyPickups((current) => current.map((pickup) => pickup.id === pickupId ? response.data : pickup));
      await loadAvailableVolunteers();
      setAssignmentError('');
      setAssignmentErrorPickupId(null);
    } catch (error: any) {
      setAssignmentError(error.response?.data?.error || 'Could not update the volunteer assignment.');
      setAssignmentErrorPickupId(pickupId);
      void loadMyPickups();
    } finally {
      setAssigningPickupId(null);
    }
  };

  const resolvePickup = async (pickupId: number, outcome: 'cancelled' | 'no_show', suppliedReason?: string) => {
    const message = outcome === 'no_show'
      ? 'Why was the donor unavailable or the food not ready? (At least 10 characters)'
      : 'Why are you releasing this pickup? (At least 10 characters)';
    const reason = suppliedReason ?? window.prompt(message);
    if (!reason) return;
    if (reason.trim().length < 10 || reason.trim().length > 500) {
      setReleaseError('Please enter a reason between 10 and 500 characters.');
      return;
    }
    setReleasingPickupId(pickupId);
    setReleaseError('');
    try {
      await api.post(`/pickups/${pickupId}/resolve/`, { outcome, reason: reason.trim() });
      await loadData();
      setReleasePickupId(null);
      setReleaseReason('');
      setReleaseError('');
      notify(outcome === 'cancelled' ? 'Pickup released. The unexpired donation is available to NGOs again.' : 'Missed pickup recorded.', 'success');
    } catch (error: any) {
      const errorMessage = error.response?.data?.error || error.response?.data?.detail || 'Could not update this pickup.';
      setReleaseError(errorMessage);
      notify(errorMessage, 'error');
    } finally {
      setReleasingPickupId(null);
    }
  };

 const handleClaimDonation = async (donationId: number) => {
  try {
    await api.post("/pickups/claim/", { donation_id: donationId });

    alert("Donation claimed. Ask the donor for the pickup code at handoff; it is shown only in their dashboard.");
    // 🔥 reload data so donor info visible
    loadData();

  } catch (error: any) {
    alert(error.response?.data?.error || "Failed to claim donation");
  }
};
  const getStatusColor = (status: string) => {
  switch (status) {
    case 'available':
      return 'bg-green-100 text-green-800 border border-green-300';

    case 'claimed':
      return 'bg-red-100 text-red-800 border border-red-300';

    case 'picked_up':
      return 'bg-yellow-100 text-yellow-800';

    case 'delivered':
      return 'bg-gray-100 text-gray-800';

    default:
      return 'bg-gray-100 text-gray-800';
  }
};

  const pickupCount = (status: DonationStatus) => myPickups.filter((pickup) => pickup.donation?.status === status).length;
  const activePickupCount = pickupCount('claimed') + pickupCount('picked_up');
  const displayedPickups = myPickups.filter((pickup) => activeTab === 'history'
    ? ['delivered', 'cancelled', 'expired', 'available'].includes(pickup.donation?.status || '')
    : ['claimed', 'picked_up'].includes(pickup.donation?.status || ''));

  return (
  <div className="min-h-screen bg-gray-50">

    {/* NAVBAR */}
    <nav className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Food Share</h1>

          <p className="text-sm text-gray-600 break-words">
            {user?.profile?.organization_name || user?.profile?.full_name}
          </p>
        </div>

        <div className="flex w-full gap-2 sm:w-auto"><ProfileSettings /><button onClick={() => signOut()} className="flex-1 rounded-lg bg-red-500 px-4 py-2 text-white hover:bg-red-600 sm:flex-none">Sign Out</button></div>
      </div>
    </nav>

    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8">

      <DashboardInsights
        eyebrow="NGO workspace"
        title={`Welcome${user?.profile?.organization_name ? `, ${user.profile.organization_name}` : ''}`}
        description="Review open food offers, monitor active collections, and track each pickup through delivery."
        metrics={[
          { label: 'Available offers', value: availableDonations.filter((donation) => donation.status === 'available').length, note: 'ready to claim', icon: SearchCheck, tone: 'bg-lime-100 text-lime-800' },
          { label: 'My pickups', value: myPickups.length, note: 'claimed by your NGO', icon: PackageCheck, tone: 'bg-blue-100 text-blue-800' },
          { label: 'In progress', value: activePickupCount, note: 'claimed or collected', icon: Clock3, tone: 'bg-amber-100 text-amber-800' },
          { label: 'Delivered', value: pickupCount('delivered'), note: 'completed handoffs', icon: CheckCircle2, tone: 'bg-emerald-100 text-emerald-800' },
        ]}
        reports={[
          { label: 'Pickup status', title: 'Pickup pipeline', description: 'Your claimed pickups by current food status.', values: [
            { label: 'Claimed', value: pickupCount('claimed'), color: '#2563eb' },
            { label: 'Picked up', value: pickupCount('picked_up'), color: '#f59e0b' },
            { label: 'Delivered', value: pickupCount('delivered'), color: '#16a34a' },
          ] },
          { label: 'Opportunity', title: 'Food offer queue', description: 'Available offers compared with your active work.', values: [
            { label: 'Available to claim', value: availableDonations.filter((donation) => donation.status === 'available').length, color: '#84cc16' },
            { label: 'Active pickups', value: activePickupCount, color: '#2563eb' },
            { label: 'Delivered', value: pickupCount('delivered'), color: '#16a34a' },
          ] },
        ]}
      />

      {/* TABS */}
      <div className="mb-6 border-b overflow-x-auto">
        <nav className="flex gap-4 sm:gap-8 min-w-max">

          <button
            onClick={() => setActiveTab('available')}
            className={`pb-2 text-sm sm:text-base font-medium ${
              activeTab === 'available'
                ? 'border-b-2 border-green-600 text-green-600'
                : 'text-gray-600'
            }`}
          >
            Available Donations
          </button>

          <button
            onClick={() => setActiveTab('in-progress')}
            className={`pb-2 text-sm sm:text-base font-medium ${
              activeTab === 'in-progress'
                ? 'border-b-2 border-green-600 text-green-600'
                : 'text-gray-600'
            }`}
          >
            In progress <span className="ml-1 rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-800">{activePickupCount}</span>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`pb-2 text-sm sm:text-base font-medium ${activeTab === 'history' ? 'border-b-2 border-green-600 text-green-600' : 'text-gray-600'}`}
          >
            Delivery history <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">{pickupCount('delivered')}</span>
          </button>
        </nav>
      </div>

      {/* AVAILABLE TAB */}
      {activeTab === 'available' ? (

        <>
        <section className="mb-6 rounded-2xl border border-emerald-100 bg-gradient-to-r from-emerald-50 to-lime-50 p-5 sm:flex sm:items-center sm:justify-between">
          <div><h2 className="text-lg font-bold text-slate-900">Find food near your NGO</h2><p className="mt-1 text-sm text-slate-600">Use your current location to sort pinned donations by distance. Your location is not saved.</p></div>
          <div className="mt-4 flex flex-wrap gap-2 sm:mt-0">
            {ngoLocation ? <button type="button" onClick={resetNearbySearch} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">Browse all offers</button> : <button type="button" onClick={findNearbyDonations} disabled={locating} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60">{locating ? 'Finding location…' : 'Find nearby offers'}</button>}
            {ngoLocation && <select aria-label="Maximum distance" value={radiusKm} onChange={(e) => setRadiusKm(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="any">Any distance</option><option value="5">Within 5 km</option><option value="10">Within 10 km</option><option value="25">Within 25 km</option><option value="50">Within 50 km</option></select>}
          </div>
          {locationMessage && <p role="status" className="mt-3 basis-full text-sm text-slate-600 sm:mt-2">{locationMessage}</p>}
        </section>
        <form onSubmit={saveNGOPreferences} className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold text-slate-900">Set your food needs and capacity</h3><p className="mt-1 text-sm text-slate-600">Nearby search ranks offers that fit these preferences higher. Offers are not hidden when they differ.</p></div><button type="submit" disabled={savingNeeds} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">{savingNeeds ? 'Saving…' : 'Save matching preferences'}</button></div>
          <div className="mt-4 flex flex-wrap gap-2">{[['cooked', 'Cooked'], ['packaged', 'Packaged'], ['fresh_produce', 'Fresh produce'], ['baked', 'Baked goods'], ['other', 'Other']].map(([value, label]) => <label key={value} className={`cursor-pointer rounded-full border px-3 py-2 text-sm font-medium ${preferredFoodTypes.includes(value) ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}><input type="checkbox" checked={preferredFoodTypes.includes(value)} onChange={() => togglePreferredFood(value)} className="sr-only" />{label}</label>)}</div>
          <div className="mt-4 flex flex-col gap-2 sm:max-w-sm"><label htmlFor="ngo-meal-capacity" className="text-sm font-semibold text-slate-700">Maximum servings per pickup <span className="font-normal text-slate-500">(optional)</span></label><input id="ngo-meal-capacity" type="number" min="1" max="100000" value={maxMeals} onChange={(e) => setMaxMeals(e.target.value)} placeholder="No limit set" className="rounded-lg border border-slate-300 px-3 py-2" /><p className="text-xs text-slate-500">Donations with a donor-provided serving estimate above this value will be ranked lower.</p></div>
          {needsMessage && <p role="status" className="mt-3 text-sm text-slate-700">{needsMessage}</p>}
        </form>
        {visibleDonations.length === 0 ? <div className="rounded-xl bg-white p-10 text-center text-slate-600">No available offers match this search yet.</div> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

          {visibleDonations.map((donation) => (

            <div
              key={donation.id}
              className="bg-white p-4 sm:p-6 rounded-lg shadow hover:shadow-lg transition"
            >

              <h3 className="text-lg font-semibold break-words">
                {donation.title}
              </h3>

              <span
                className={`inline-block mt-2 px-2 py-1 text-xs rounded ${getStatusColor(
                  donation.status
                )}`}
              >
                {donation.status}
              </span>

              <p className="mt-3 text-sm sm:text-base text-gray-700 break-words">
                {donation.description}
              </p>
              {donation.estimated_servings && <p className="mt-2 text-sm font-semibold text-emerald-800">Estimated for {donation.estimated_servings} servings</p>}
              {donation.pickup_window_start && donation.pickup_window_end && <p className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900"><strong>Pickup window:</strong> {new Date(donation.pickup_window_start).toLocaleString()} – {new Date(donation.pickup_window_end).toLocaleTimeString()}</p>}
              <div className="mt-4 grid gap-2 rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-xs text-slate-700">
                <p><strong>Prepared:</strong> {donation.prepared_at ? new Date(donation.prepared_at).toLocaleString() : 'Not provided'}</p>
                <p><strong>Storage:</strong> {donation.storage_condition?.replace(/_/g, ' ') || 'Not provided'}</p>
                <p><strong>Allergens:</strong> {donation.allergen_info || 'Not provided'}</p>
                <p className="font-semibold text-emerald-800">{donation.handling_confirmed ? 'Donor confirmed the handling details' : 'Handling details not confirmed'}</p>
              </div>
              {ngoLocation && <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800"><span aria-hidden="true">📍</span>{donation.distance_km == null ? 'Pickup pin not provided' : `${donation.distance_km} km away`}</p>}
              {ngoLocation && donation.match_reasons && donation.match_reasons.length > 0 && <div className="mt-2 space-y-1">{donation.match_reasons.map((reason) => <p key={reason} className={`text-xs ${reason.startsWith('Above') || reason.startsWith('Outside') ? 'text-amber-800' : 'text-emerald-800'}`}>• {reason}</p>)}</div>}

              <FoodImageReview imageUrl={donation.food_image} assessment={donation.image_assessment} />

              <button
                disabled={donation.status !== "available"}
                onClick={() => handleClaimDonation(donation.id)}
                className={`mt-4 w-full px-4 py-2 rounded text-white transition ${
                  donation.status === "available"
                    ? "bg-green-600 hover:bg-green-700"
                    : "bg-gray-400 cursor-not-allowed"
                }`}
              >
                {donation.status === "available"
                  ? "Claim Donation"
                  : "Already Claimed"}
              </button>
            </div>
          ))}
        </div>}</>

      ) : (

        /* IN-PROGRESS OR DELIVERY HISTORY */
        displayedPickups.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center"><h2 className="font-semibold text-slate-900">{activeTab === 'history' ? 'No deliveries completed yet' : 'No pickups in progress'}</h2><p className="mt-1 text-sm text-slate-500">{activeTab === 'history' ? 'Completed and verified deliveries will be kept here.' : 'Claim an available offer to see its pickup progress here.'}</p></div> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">

          {displayedPickups.map((pickup) => (

            <div
              key={pickup.id}
              className="bg-white p-4 sm:p-6 rounded-lg shadow hover:shadow-lg transition"
            >

              <h3 className="text-lg font-semibold break-words">
                {pickup.donation?.title}
              </h3>

              <span
                className={`inline-block mt-2 px-2 py-1 text-xs rounded ${getStatusColor(
                  pickup.donation?.status
                )}`}
              >
                {pickup.donation?.status}
              </span>

              {activeTab === 'history' && <div className={`mt-3 rounded-xl border p-3 ${pickup.donation?.status === 'delivered' ? 'border-emerald-100 bg-emerald-50' : 'border-amber-100 bg-amber-50'}`}><p className="text-sm font-bold capitalize text-slate-900">{pickup.donation?.status === 'delivered' ? 'Successfully delivered' : `Pickup ${pickup.resolution_status || pickup.donation?.status}`}</p><p className="mt-1 text-xs text-slate-700">{pickup.resolution_reason || (pickup.donation?.status === 'delivered' ? `Completed ${new Date(pickup.donation?.updated_at || pickup.claimed_at).toLocaleString()}` : 'This pickup is closed.')}</p></div>}

              <p className="mt-3 text-sm sm:text-base text-gray-700 break-words">
                {pickup.donation?.description}
              </p>
              {pickup.donation?.estimated_servings && <p className="mt-2 text-sm font-semibold text-emerald-800">Estimated for {pickup.donation.estimated_servings} servings</p>}

              <div className="mt-4 grid gap-2 rounded-xl border border-amber-100 bg-amber-50/70 p-3 text-xs text-slate-700"><p><strong>Prepared:</strong> {pickup.donation?.prepared_at ? new Date(pickup.donation.prepared_at).toLocaleString() : 'Not provided'}</p><p><strong>Storage:</strong> {pickup.donation?.storage_condition?.replace(/_/g, ' ') || 'Not provided'}</p><p><strong>Allergens:</strong> {pickup.donation?.allergen_info || 'Not provided'}</p><p className="font-semibold text-emerald-800">{pickup.donation?.handling_confirmed ? 'Donor confirmed the handling details' : 'Handling details not confirmed'}</p></div>

              <FoodImageReview imageUrl={pickup.donation?.food_image} assessment={pickup.donation?.image_assessment} />

              {/* DONOR INFO */}
              <div className="mt-4 space-y-1 text-sm text-gray-700">

                <p className="break-words">
                  <span className="font-semibold">Donor:</span>{" "}
                  {pickup.donation?.donor_name || "Hidden"}
                </p>

                <p className="break-words">
                  <span className="font-semibold">Phone:</span>{" "}
                  {pickup.donation?.donor_phone || "Hidden"}
                </p>

                <p className="break-words">
                  <span className="font-semibold">Address:</span>{" "}
                  {pickup.donation?.donor_address || "Hidden"}
                </p>
              </div>

              {pickup.donation?.pickup_window_start && pickup.donation?.pickup_window_end && <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-950"><p className="font-semibold">Scheduled pickup</p><p className="mt-1">{new Date(pickup.donation.pickup_window_start).toLocaleString()} – {new Date(pickup.donation.pickup_window_end).toLocaleTimeString()}</p></div>}

              {activeTab === 'in-progress' && <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-4">
                <div className="flex items-center justify-between gap-3"><label htmlFor={`volunteer-${pickup.id}`} className="block text-sm font-semibold text-blue-950">Pickup volunteer</label><button type="button" onClick={() => void loadAvailableVolunteers()} className="text-xs font-semibold text-blue-700 underline underline-offset-2">Refresh availability</button></div>
                <p className="mb-2 mt-1 text-xs text-blue-800">Volunteers are shared across all NGOs. Each volunteer can carry one active pickup at a time; busy volunteers are disabled here. Only the assigned volunteer can enter the donor’s pickup code.</p>
                <select id={`volunteer-${pickup.id}`} disabled={assigningPickupId === pickup.id} value={pickup.volunteer_assignment_status === 'declined' ? '' : pickup.assigned_volunteer?.id || ''} onChange={(e) => void assignVolunteer(pickup.id, e.target.value)} className="w-full rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm">
                  <option value="">No volunteer assigned</option>
                  {volunteers.map((volunteer) => {
                    const assignedHere = pickup.assigned_volunteer?.id === volunteer.id;
                    const declinedHere = assignedHere && pickup.volunteer_assignment_status === 'declined';
                    const busyElsewhere = volunteer.is_available === false && !assignedHere;
                    return <option key={volunteer.id} value={volunteer.id} disabled={busyElsewhere || declinedHere}>{volunteer.name}{volunteer.city ? ` · ${volunteer.city}` : ''}{declinedHere ? ' · declined this pickup' : assignedHere ? ' · assigned to this pickup' : busyElsewhere ? ' · busy on another pickup' : ' · available'}</option>;
                  })}
                </select>
                {pickup.assigned_volunteer && <p className="mt-2 text-xs text-blue-900">{pickup.assigned_volunteer.phone || 'No phone on file'}{pickup.assigned_volunteer.availability ? ` · ${pickup.assigned_volunteer.availability}` : ''}</p>}
                {pickup.assigned_volunteer && <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold capitalize text-blue-950">Volunteer progress: {(pickup.volunteer_assignment_status || 'pending').replace('_', ' ')}</p>}
                {pickup.volunteer_assignment_status === 'declined' && <p role="alert" className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">{pickup.assigned_volunteer?.name || 'The assigned volunteer'} declined. Choose another volunteer or release this pickup.</p>}
                {volunteers.length === 0 && <p className="mt-2 text-xs text-blue-800">No approved volunteers are on the shared roster yet.</p>}
                {volunteers.length > 0 && volunteers.every((volunteer) => volunteer.is_available === false || volunteer.id === pickup.assigned_volunteer?.id) && !pickup.assigned_volunteer && <p className="mt-2 text-xs text-amber-800">All approved volunteers are busy with other pickups. Keep this pickup unassigned and refresh later. If it cannot meet the pickup window, release it so the donation can be claimed again.</p>}
                {assignmentError && assignmentErrorPickupId === pickup.id && <p role="alert" className="mt-2 text-xs text-rose-800">{assignmentError}</p>}
              </div>}

              {/* BUTTONS */}
              <div className="flex flex-col sm:flex-row flex-wrap gap-2 mt-5">

                <button
                  onClick={() => setSelectedDonation(pickup.donation.id)}
                  className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded w-full sm:w-auto"
                >
                  <Eye size={16} />
                  Track
                </button>

                {pickup.donation?.status === "picked_up" && (
                  <button
                    onClick={() => setSelectedPickup(pickup.id)}
                    className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded w-full sm:w-auto"
                  >
                    <TrendingUp size={16} />
                    Update
                  </button>
                )}
                {activeTab === 'in-progress' && pickup.donation?.status === 'claimed' && <button onClick={() => { setReleasePickupId(pickup.id); setReleaseReason(''); setReleaseError(''); }} className="rounded bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-200">Release pickup</button>}
                {activeTab === 'in-progress' && pickup.donation?.status === 'claimed' && pickup.donation.pickup_window_end && Date.now() >= new Date(pickup.donation.pickup_window_end).getTime() && <button onClick={() => void resolvePickup(pickup.id, 'no_show')} className="rounded border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">Report missed pickup</button>}
              </div>

              {releasePickupId === pickup.id && <form onSubmit={(event) => { event.preventDefault(); void resolvePickup(pickup.id, 'cancelled', releaseReason); }} className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <label htmlFor={`release-reason-${pickup.id}`} className="block text-sm font-semibold text-amber-950">Why are you releasing this pickup?</label>
                <p className="mt-1 text-xs text-amber-900">The volunteer will be released. If the food is still safe, the donation will become available for other NGOs to claim.</p>
                <textarea id={`release-reason-${pickup.id}`} required minLength={10} maxLength={500} value={releaseReason} onChange={(event) => setReleaseReason(event.target.value)} className="mt-3 w-full rounded-lg border border-amber-300 bg-white p-3 text-sm" rows={3} placeholder="Add at least 10 characters" />
                {releaseError && <p role="alert" className="mt-2 text-sm text-rose-800">{releaseError}</p>}
                <div className="mt-3 flex gap-2"><button type="submit" disabled={releasingPickupId === pickup.id || releaseReason.trim().length < 10} className="rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{releasingPickupId === pickup.id ? 'Releasing…' : 'Confirm release'}</button><button type="button" onClick={() => { setReleasePickupId(null); setReleaseError(''); }} className="rounded-lg border border-amber-300 px-4 py-2 text-sm font-semibold text-amber-950">Keep pickup</button></div>
              </form>}

              {pickup.delivery_photo && <div className="mt-5"><DeliveryProof imageUrl={pickup.delivery_photo} completedAt={pickup.donation?.updated_at} audience="ngo" /></div>}
              {pickup.donation?.status === 'delivered' && <PickupFeedback pickupId={pickup.id} />}
            </div>
          ))}
        </div>
      )}
    </div>

    {/* MODALS */}
    {selectedDonation && (
      <TrackingModal
        donationId={selectedDonation}
        onClose={() => setSelectedDonation(null)}
      />
    )}

    {selectedPickup && (
      <UpdateStatusModal
        pickupId={selectedPickup}
        onClose={() => {
          setSelectedPickup(null);
          loadData();
        }}
      />
    )}

  </div>
);}
