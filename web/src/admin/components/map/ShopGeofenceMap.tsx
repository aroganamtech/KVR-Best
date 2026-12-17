import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';

// Fix default leaflet icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

interface Shop {
  id: string;
  shopCode: string;
  name: string;
  latitude: number;
  longitude: number;
  geofenceRadius: number;
  address?: string;
  activeEmployeesCount?: number;
}

interface MapProps {
  shops: Shop[];
  selectedShop?: Shop | null;
  userLocation?: { lat: number; lng: number } | null;
  onMapClick?: (lat: number, lng: number) => void;
}

function ChangeMapView({ coords }: { coords: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(coords, 14);
  }, [coords, map]);
  return null;
}

export const ShopGeofenceMap: React.FC<MapProps> = ({
  shops,
  selectedShop,
  userLocation,
}) => {
  // Center map around first shop or selected shop or Chennai default
  const defaultCenter: [number, number] = selectedShop
    ? [selectedShop.latitude, selectedShop.longitude]
    : shops.length > 0
    ? [shops[0].latitude, shops[0].longitude]
    : [12.9716, 80.2435];

  return (
    <div className="w-full h-[450px] rounded-xl overflow-hidden border border-slate-200 shadow-sm relative z-10">
      <MapContainer
        center={defaultCenter}
        zoom={13}
        scrollWheelZoom={true}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {selectedShop && <ChangeMapView coords={[selectedShop.latitude, selectedShop.longitude]} />}

        {/* Render Each Shop Marker & Geofence Circle */}
        {shops.map((shop) => (
          <React.Fragment key={shop.id}>
            <Marker position={[shop.latitude, shop.longitude]}>
              <Popup>
                <div className="p-1">
                  <h4 className="font-bold text-sm text-sky-900">{shop.name}</h4>
                  <p className="text-xs text-slate-600 mt-1">{shop.address}</p>
                  <div className="mt-2 text-xs space-y-0.5">
                    <p><span className="font-semibold">Code:</span> {shop.shopCode}</p>
                    <p><span className="font-semibold">Radius:</span> {shop.geofenceRadius} meters</p>
                    <p><span className="font-semibold">Coordinates:</span> {shop.latitude.toFixed(4)}, {shop.longitude.toFixed(4)}</p>
                  </div>
                </div>
              </Popup>
            </Marker>

            {/* Geofence Boundary Circle */}
            <Circle
              center={[shop.latitude, shop.longitude]}
              radius={shop.geofenceRadius}
              pathOptions={{
                color: selectedShop?.id === shop.id ? '#1b357f' : '#00acd2',
                fillColor: '#00acd2',
                fillOpacity: selectedShop?.id === shop.id ? 0.35 : 0.2,
                weight: selectedShop?.id === shop.id ? 3 : 2,
              }}
            />
          </React.Fragment>
        ))}

        {/* User Simulated Location Marker */}
        {userLocation && (
          <Marker position={[userLocation.lat, userLocation.lng]}>
            <Popup>
              <div className="p-1 text-xs">
                <p className="font-bold text-blue-700">Simulated Employee GPS Position</p>
                <p>{userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)}</p>
              </div>
            </Popup>
          </Marker>
        )}
      </MapContainer>

      {/* Legend */}
      <div className="absolute bottom-3 left-3 bg-white/90 backdrop-blur-xs p-2.5 rounded-lg border border-slate-200 text-xs shadow-md z-[1000] space-y-1">
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-sky-600 inline-block"></span>
          <span className="font-medium text-slate-700">Shop Location Marker</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-sky-200 border border-sky-500 inline-block"></span>
          <span className="font-medium text-slate-700">Configured Geofence Area</span>
        </div>
      </div>
    </div>
  );
};
