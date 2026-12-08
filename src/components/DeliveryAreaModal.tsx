import { useState } from 'react';
import { LocateFixed, MapPin, X } from 'lucide-react';
import {
  createDeliveryAreaCheck,
  lookupCurrentLocation,
  lookupPincode,
  type DeliveryAreaCheck,
  type DeliveryAreaName,
} from '@/utils/deliveryArea';

interface DeliveryAreaModalProps {
  pincode: string;
  onPincodeChange: (pincode: string) => void;
  onVerified: (check: DeliveryAreaCheck, city?: string) => void;
  onClose: () => void;
}

const areas: DeliveryAreaName[] = ['Muzaffarnagar', 'Haridwar', 'Delhi NCT'];

export function DeliveryAreaModal({ pincode, onPincodeChange, onVerified, onClose }: DeliveryAreaModalProps) {
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DeliveryAreaCheck | null>(null);

  const verifyPincode = async () => {
    setChecking(true);
    setError(null);
    setResult(null);
    try {
      const location = await lookupPincode(pincode);
      const check = createDeliveryAreaCheck({ ...location, pincode }, 'pincode');
      setResult(check);
      onVerified(check);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'PIN code lookup failed. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Location access is not available in this browser. You can verify your PIN code instead.');
      return;
    }

    setChecking(true);
    setError(null);
    setResult(null);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const place = await lookupCurrentLocation(coords.latitude, coords.longitude);
        const enteredPin = pincode || place.pincode;
        if (place.pincode && !pincode) onPincodeChange(place.pincode);

        let postal = { district: '', state: '', coveredArea: null as DeliveryAreaName | null };
        if (enteredPin) postal = await lookupPincode(enteredPin);

        const isLocationAndPinCovered = place.coveredArea !== null
          && (!enteredPin || postal.coveredArea === place.coveredArea);
        const check = createDeliveryAreaCheck({
          district: place.district || postal.district,
          state: place.state || postal.state,
          pincode: enteredPin,
          coveredArea: isLocationAndPinCovered ? place.coveredArea : null,
        }, 'gps');
        setResult(check);
        onVerified(check, place.city);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Your location could not be verified. Please try again.');
      } finally {
        setChecking(false);
      }
    }, () => {
      setError('Location permission was denied or unavailable. You can verify your PIN code instead.');
      setChecking(false);
    }, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="delivery-area-title"
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 p-5">
          <div>
            <h2 id="delivery-area-title" className="text-xl font-bold text-gray-900">Delivery coverage</h2>
            <p className="mt-1 text-sm text-gray-600">Standard delivery is available only in the highlighted areas.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close delivery coverage" className="rounded-full p-2 text-gray-500 hover:bg-gray-100">
            <X size={20} />
          </button>
        </div>

        <div className="p-5">
          <div className="relative overflow-hidden rounded-lg border border-sky-100 bg-gradient-to-br from-sky-50 via-white to-emerald-50">
            <svg viewBox="0 0 640 300" role="img" aria-labelledby="coverage-map-title" className="block h-auto w-full">
              <title id="coverage-map-title">Map overview of the three ShinePro delivery coverage areas</title>
              <defs>
                <filter id="area-glow" x="-150%" y="-150%" width="400%" height="400%">
                  <feGaussianBlur stdDeviation="9" result="blur" />
                  <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
                </filter>
                <linearGradient id="land-fill" x1="0" x2="1" y1="0" y2="1">
                  <stop offset="0" stopColor="#d7f0e8" />
                  <stop offset="1" stopColor="#dbeafe" />
                </linearGradient>
              </defs>
              <path d="M138 28 190 17 232 28 265 21 302 37 333 35 358 52 395 58 423 82 454 91 468 113 446 132 457 153 433 174 423 204 400 225 389 254 363 274 347 250 333 227 311 212 298 189 278 173 269 149 243 134 229 111 202 103 184 82 155 70Z" fill="url(#land-fill)" stroke="#b6d9d0" strokeWidth="2" />
              <path d="M174 75 225 90 262 82 306 99 352 91 403 110M225 90 220 132 253 158 269 194M306 99 301 135 326 166 311 212M352 91 365 123 348 151 374 181M403 110 391 147 414 172" fill="none" stroke="#b5cbd0" strokeWidth="1.5" strokeDasharray="5 5" />
              <text x="365" y="71" fill="#64748b" fontSize="12" fontWeight="600">UTTARAKHAND</text>
              <text x="249" y="186" fill="#64748b" fontSize="12" fontWeight="600">UTTAR PRADESH</text>
              <text x="144" y="163" fill="#64748b" fontSize="11" fontWeight="600">DELHI NCT</text>
              <path d="M246 173Q284 146 318 127T366 95" fill="none" stroke="#32a89e" strokeWidth="2" strokeDasharray="5 6" />
              <g filter="url(#area-glow)">
                <circle cx="246" cy="173" r="8" fill="#f97316" />
                <circle cx="318" cy="127" r="8" fill="#f97316" />
                <circle cx="366" cy="95" r="8" fill="#f97316" />
              </g>
              <circle cx="246" cy="173" r="4" fill="white" />
              <circle cx="318" cy="127" r="4" fill="white" />
              <circle cx="366" cy="95" r="4" fill="white" />
              <text x="191" y="199" fill="#0f172a" fontSize="12" fontWeight="700">Delhi NCT</text>
              <text x="278" y="151" fill="#0f172a" fontSize="12" fontWeight="700">Muzaffarnagar</text>
              <text x="375" y="91" fill="#0f172a" fontSize="12" fontWeight="700">Haridwar</text>
              <text x="18" y="280" fill="#64748b" fontSize="11">Coverage overview • not to scale</text>
            </svg>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {areas.map((area) => (
              <div key={area} className="flex items-center gap-2 rounded-md bg-gray-50 px-3 py-2 text-sm font-medium text-gray-800">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-500 shadow-[0_0_10px_3px_rgba(249,115,22,0.55)]" />
                {area}
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-500">Delhi NCR towns outside Delhi NCT are not included in standard delivery.</p>
          <p className="mt-1 text-xs text-gray-500">If you use GPS, your coordinates are sent to a reverse-geocoding provider to identify the district. Only the checked area, district, state, and PIN code are sent with your order.</p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={useCurrentLocation} disabled={checking} className="flex items-center justify-center gap-2 rounded-full border border-[#75d8d0] bg-[#d7f5f2] px-4 py-2.5 text-sm font-semibold text-gray-900 hover:bg-[#c6efeb] disabled:opacity-60">
              <LocateFixed size={17} /> {checking ? 'Checking location…' : 'Use my current location'}
            </button>
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="delivery-pincode-check">6-digit delivery PIN code</label>
              <input
                id="delivery-pincode-check"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(event) => onPincodeChange(event.target.value.replace(/\D/g, ''))}
                placeholder="6-digit PIN code"
                className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#9de8e1]"
              />
              <button type="button" onClick={verifyPincode} disabled={checking || !/^\d{6}$/.test(pincode)} className="rounded-full bg-[#9de8e1] px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-[#75d8d0] disabled:cursor-not-allowed disabled:opacity-50">
                Check
              </button>
            </div>
          </div>

          {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
          {result && (
            <div role="status" className={`mt-4 rounded-lg p-3 text-sm ${result.dealerCallRequired ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-900'}`}>
              <div className="flex items-start gap-2">
                <MapPin size={17} className="mt-0.5 shrink-0" />
                <p>
                  {result.dealerCallRequired
                    ? 'This address is outside the standard delivery area (or the location and PIN do not match). You can still place the order; the dealer will call you to confirm delivery.'
                    : `Standard delivery is available in ${result.coveredArea}.`}
                  {result.pincode && <span className="block text-xs">PIN code: {result.pincode}{result.district ? ` • ${result.district}, ${result.state}` : ' • not found in the postal directory'}</span>}
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-gray-100 px-5 py-4">
          <button type="button" onClick={onClose} className="rounded-full bg-gray-900 px-5 py-2 text-sm font-medium text-white hover:bg-gray-700">Done</button>
        </div>
      </section>
    </div>
  );
}
