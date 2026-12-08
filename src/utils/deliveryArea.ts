export type DeliveryAreaName = 'Muzaffarnagar' | 'Haridwar' | 'Delhi NCT';
export type DeliveryCheckSource = 'pincode' | 'gps';

export interface DeliveryAreaCheck {
  district: string;
  state: string;
  pincode: string;
  coveredArea: DeliveryAreaName | null;
  checkedVia: DeliveryCheckSource;
  dealerCallRequired: boolean;
  checkedAt: string;
}

interface ReverseGeocodeResult {
  district: string;
  state: string;
  pincode: string;
  city: string;
  coveredArea: DeliveryAreaName | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value: string) {
  return value.toLowerCase().replace(/[^a-z]/g, '');
}

export function getDeliveryArea(district: string, state: string): DeliveryAreaName | null {
  const normalizedDistrict = normalizeName(district).replace(/district$/, '');
  const normalizedState = normalizeName(state);

  if (normalizedState === 'delhi' || normalizedState === 'nationalcapitalterritoryofdelhi') return 'Delhi NCT';
  if (normalizedState === 'uttarpradesh' && normalizedDistrict === 'muzaffarnagar') return 'Muzaffarnagar';
  if (normalizedState === 'uttarakhand' && ['haridwar', 'hardwar'].includes(normalizedDistrict)) return 'Haridwar';
  return null;
}

export async function lookupPincode(pincode: string): Promise<{
  district: string;
  state: string;
  coveredArea: DeliveryAreaName | null;
}> {
  if (!/^\d{6}$/.test(pincode)) throw new Error('Enter a valid 6-digit PIN code.');

  const response = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`);
  if (!response.ok) throw new Error('PIN code lookup is unavailable. Please try again.');
  const payload: unknown = await response.json();
  if (!Array.isArray(payload) || !isRecord(payload[0])) {
    throw new Error('The PIN code service returned an invalid response.');
  }

  const result = payload[0];
  const offices = Array.isArray(result.PostOffice)
    ? result.PostOffice.filter((office): office is Record<string, unknown> => isRecord(office))
    : [];
  const matches = offices.map((office) => ({
    district: stringValue(office.District),
    state: stringValue(office.State),
  })).filter((office) => office.district && office.state);

  if (result.Status !== 'Success' || matches.length === 0) {
    return { district: '', state: '', coveredArea: null };
  }

  const classified = matches.map(({ district, state }) => ({
    district,
    state,
    coveredArea: getDeliveryArea(district, state),
  }));
  const first = classified[0];
  const consistent = classified.every((entry) => entry.coveredArea === first.coveredArea);
  return {
    district: first.district,
    state: first.state,
    coveredArea: consistent ? first.coveredArea : null,
  };
}

export async function lookupCurrentLocation(latitude: number, longitude: number): Promise<ReverseGeocodeResult> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    localityLanguage: 'en',
  });
  const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
  if (!response.ok) throw new Error('Your location could not be verified. Please try again or enter your PIN code.');
  const payload: unknown = await response.json();
  if (!isRecord(payload) || stringValue(payload.countryCode) !== 'IN') {
    return { district: '', state: '', pincode: '', city: '', coveredArea: null };
  }

  const administrativeAreas = isRecord(payload.localityInfo) && Array.isArray(payload.localityInfo.administrative)
    ? payload.localityInfo.administrative
      .filter((entry): entry is Record<string, unknown> => isRecord(entry))
      .map((entry) => stringValue(entry.name))
    : [];
  const state = stringValue(payload.principalSubdivision);
  const district = administrativeAreas.find((name) => /district$/i.test(name))
    || stringValue(payload.city)
    || stringValue(payload.locality);
  const isDelhi = stringValue(payload.principalSubdivisionCode).toUpperCase() === 'IN-DL'
    || administrativeAreas.some((name) => normalizeName(name).includes('nationalcapitalterritoryofdelhi'));

  return {
    district: isDelhi ? 'Delhi' : district,
    state: isDelhi ? 'Delhi' : state,
    pincode: stringValue(payload.postcode),
    city: stringValue(payload.city) || stringValue(payload.locality),
    coveredArea: isDelhi ? 'Delhi NCT' : getDeliveryArea(district, state),
  };
}

export function createDeliveryAreaCheck(
  location: { district: string; state: string; pincode: string; coveredArea: DeliveryAreaName | null },
  checkedVia: DeliveryCheckSource,
): DeliveryAreaCheck {
  return {
    ...location,
    dealerCallRequired: location.coveredArea === null,
    checkedVia,
    checkedAt: new Date().toISOString(),
  };
}
