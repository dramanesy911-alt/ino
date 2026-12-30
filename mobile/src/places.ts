// Approximate centre of each district, until a map service is chosen.
export interface Place {
  name: string;
  lat: number;
  lng: number;
}

export const PLACES: Place[] = [
  { name: 'Plateau', lat: 14.6686, lng: -17.4336 },
  { name: 'Médina', lat: 14.6838, lng: -17.4495 },
  { name: 'Fann', lat: 14.69, lng: -17.4655 },
  { name: 'Grand Dakar', lat: 14.7055, lng: -17.4525 },
  { name: 'HLM', lat: 14.713, lng: -17.4445 },
  { name: 'Liberté 6', lat: 14.7255, lng: -17.4615 },
  { name: 'Sacré-Cœur', lat: 14.7165, lng: -17.4675 },
  { name: 'Mermoz', lat: 14.707, lng: -17.475 },
  { name: 'Ouakam', lat: 14.724, lng: -17.49 },
  { name: 'Almadies', lat: 14.745, lng: -17.51 },
  { name: 'Ngor', lat: 14.749, lng: -17.513 },
  { name: 'Yoff', lat: 14.755, lng: -17.47 },
  { name: 'Parcelles Assainies', lat: 14.764, lng: -17.44 },
  { name: 'Pikine', lat: 14.755, lng: -17.39 },
  { name: 'Guédiawaye', lat: 14.775, lng: -17.4 },
  { name: 'Keur Massar', lat: 14.78, lng: -17.31 },
  { name: 'Rufisque', lat: 14.716, lng: -17.273 },
];
