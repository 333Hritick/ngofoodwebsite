import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api from '../lib/api';
import { Eye, TrendingUp, CheckCircle2, Clock3, PackageCheck, SearchCheck } from 'lucide-react';
import TrackingModal from './TrackingModal';
import UpdateStatusModal from './UpdateStatusModal';
import OtpModal from "./OtpModal";
import DashboardInsights from './DashboardInsights';
import FoodImageReview, { type FoodImageAssessment } from './FoodImageReview';
import ProfileSettings from './ProfileSettings';

type DonationStatus = "available" | "claimed" | "picked_up" | "delivered";

interface FoodDonation {
  id: number;
  title: string;
  description: string;
  status: DonationStatus;
  updated_at?: string;
  donor_name?: string;
  donor_phone?: string;
  donor_address?: string;
  food_image?: string | null;
  image_assessment?: FoodImageAssessment | null;
  delivery_photo?: string | null;
  distance_km?: number | null;
}

interface Pickup {
  id: number;
  donation: FoodDonation;   // ⭐ FIXED
  ngo: number;
  ngo_name: string;
  ngo_email: string;
  claimed_at: string;
  delivery_photo?: string | null;
}

export default function NGODashboard() {
  const { user, signOut } = useAuth();

  const [availableDonations, setAvailableDonations] = useState<FoodDonation[]>([]);
  const [myPickups, setMyPickups] = useState<Pickup[]>([]);
  const [activeTab, setActiveTab] = useState<'available' | 'in-progress' | 'history'>('available');
  const [selectedDonation, setSelectedDonation] = useState<number | null>(null);
  const [selectedPickup, setSelectedPickup] = useState<number | null>(null);
  const [otpDonationId, setOtpDonationId] = useState<number | null>(null);
  const [ngoLocation, setNgoLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState('any');
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    await Promise.all([loadAvailableDonations(), loadMyPickups()]);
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
      setMyPickups(res.data.results || res.data);
    } catch (error) {
      console.error(error);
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
    ? pickup.donation?.status === 'delivered'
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
              {ngoLocation && <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800"><span aria-hidden="true">📍</span>{donation.distance_km == null ? 'Pickup pin not provided' : `${donation.distance_km} km away`}</p>}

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

              {activeTab === 'history' && <div className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50 p-3"><p className="text-sm font-bold text-emerald-900">Successfully delivered</p><p className="mt-1 text-xs text-emerald-800">Completed {new Date(pickup.donation?.updated_at || pickup.claimed_at).toLocaleString()}</p></div>}

              <p className="mt-3 text-sm sm:text-base text-gray-700 break-words">
                {pickup.donation?.description}
              </p>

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

              {/* BUTTONS */}
              <div className="flex flex-col sm:flex-row flex-wrap gap-2 mt-5">

                <button
                  onClick={() => setSelectedDonation(pickup.donation.id)}
                  className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded w-full sm:w-auto"
                >
                  <Eye size={16} />
                  Track
                </button>

                {pickup.donation?.status === "claimed" && (
                  <button
                    onClick={() => setOtpDonationId(pickup.donation.id)}
                    className="bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 rounded w-full sm:w-auto"
                  >
                    Verify OTP
                  </button>
                )}

                {pickup.donation?.status === "picked_up" && (
                  <button
                    onClick={() => setSelectedPickup(pickup.id)}
                    className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded w-full sm:w-auto"
                  >
                    <TrendingUp size={16} />
                    Update
                  </button>
                )}
              </div>

              {pickup.delivery_photo && <div className="mt-4"><p className="mb-2 text-sm font-semibold text-gray-700">Delivery confirmation photo</p><img src={pickup.delivery_photo} alt="Photo confirming food delivery" className="h-44 w-full rounded-lg object-cover" /></div>}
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

    {otpDonationId !== null && (
      <OtpModal
        donationId={otpDonationId}
        onClose={() => setOtpDonationId(null)}
        onSuccess={() => loadData()}
      />
    )}
  </div>
);}
