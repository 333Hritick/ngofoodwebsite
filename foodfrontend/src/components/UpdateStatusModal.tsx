import { useEffect, useState } from 'react';
import api from '../lib/api';
import { X } from 'lucide-react';

interface UpdateStatusModalProps {
  pickupId: number;
  onClose: () => void;
}

export default function UpdateStatusModal({ pickupId, onClose }: UpdateStatusModalProps) {
  const [message, setMessage] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo) return;
    setSubmitting(true);
    setSubmitError('');

    try {
      const payload = new FormData();
      payload.append('pickup_id', String(pickupId));
      payload.append('status', 'delivered');
      payload.append('message', message);
      payload.append('delivery_photo', photo);
      await api.post('/tracking/update', payload);

      onClose();
    } catch (error: any) {
      console.error('Error updating status:', error);
      const status = error.response?.status;
      const detail = error.response?.data?.error || error.response?.data?.detail;
      setSubmitError(status === 503
        ? 'Photo storage is not configured on Render. Add CLOUDINARY_URL to the backend service Environment, save, and redeploy the backend. Your delivery has not been marked complete.'
        : status === 502
          ? detail || 'The backend reached Cloudinary but the upload failed. Check CLOUDINARY_URL and the latest Render backend logs.'
          : detail || (status
            ? `The backend could not update this delivery (HTTP ${status}). Your delivery has not been marked complete.`
            : 'Could not reach the backend. Check your connection and retry; the delivery has not been marked complete.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full">
        <div className="p-6 border-b flex justify-between items-center">
          <h2 className="text-xl font-bold text-gray-900">Confirm delivery</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <X size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status after verified pickup
              </label>
              <div className="rounded-lg bg-green-50 px-4 py-3 font-medium text-green-800">Delivered</div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Update Message
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                placeholder="Describe what happened..."
              />
            </div>

            <div>
              <label htmlFor="delivery-photo" className="block text-sm font-medium text-gray-700 mb-2">Delivery photo <span className="text-rose-600">(required)</span></label>
              <p className="mb-2 text-xs text-gray-500">Share a photo of the food handoff so the donor can confirm delivery. JPEG, PNG, WebP, or GIF; up to 5 MB.</p>
              <input id="delivery-photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" required onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) { setPhoto(null); return; }
                if (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
                  alert('Choose a JPEG, PNG, WebP, or GIF image up to 5 MB.');
                  e.currentTarget.value = '';
                  setPhoto(null);
                  return;
                }
                setPhoto(file);
              }} className="block w-full text-sm" />
              {preview && <img src={preview} alt="Delivery proof preview" className="mt-3 h-40 w-full rounded-lg object-cover" />}
            </div>

            {submitError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm leading-6 text-rose-900">{submitError}</p>}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !photo}
                className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Mark delivered'}
              </button>
            </div>
          </form>
      </div>
    </div>
  );
}
