export interface GeoShape {
  x: number;
  y: number;
  r: number;
  rings: number[][][];
  cities: Record<string, number[]>;
}
