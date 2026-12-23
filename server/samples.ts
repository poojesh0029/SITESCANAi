import type { SamplePair } from '../src/types/sitescan.ts';

export const SAMPLE_PAIRS: SamplePair[] = [
  {
    id: 'sample-coastal-flood',
    name: 'Harborfront Residential Grid',
    disasterType: 'flood',
    locationLabel: 'Coastal District — Pixel Workspace (Sample A)',
    description:
      'Rectilinear coastal housing blocks bordering a harbor channel. Post-event raster applies aligned flood-inundation synthesis over the pre-event orthophoto for Demo Mode inspection.',
    capturedPre: '2026-09-14',
    capturedPost: '2026-09-19',
    width: 1376,
    height: 768,
    georeferenced: false,
    bounds: null,
    preImageUrl: '/src/assets/images/sat_coastal_pre_1797998621623.jpg',
    postImageUrl: '/src/assets/images/sat_coastal_pre_1797998621623.jpg',
    postSynthesisType: 'flood',
    sensor: 'Synthetic Optical Benchmark (0.5m equiv.)',
    gsdMeters: 0.5,
    buildingCountHint: 52,
  },
  {
    id: 'sample-urban-quake',
    name: 'Central Civic Mid-Rise Block',
    disasterType: 'earthquake',
    locationLabel: 'Urban Core — Pixel Workspace (Sample B)',
    description:
      'High-density concrete mid-rise urban blocks surrounding a landscaped square. Post-event raster applies aligned structural debris synthesis for Demo Mode triage testing.',
    capturedPre: '2026-08-03',
    capturedPost: '2026-08-05',
    width: 1376,
    height: 768,
    georeferenced: false,
    bounds: null,
    preImageUrl: '/src/assets/images/sat_urban_pre_1797998622892.jpg',
    postImageUrl: '/src/assets/images/sat_urban_pre_1797998622892.jpg',
    postSynthesisType: 'earthquake',
    sensor: 'Synthetic Optical Benchmark (0.5m equiv.)',
    gsdMeters: 0.5,
    buildingCountHint: 36,
  },
  {
    id: 'sample-wildfire-ridge',
    name: 'Pine Ridge Wildland Interface',
    disasterType: 'wildfire',
    locationLabel: 'Hillside Perimeter — Pixel Workspace (Sample C)',
    description:
      'Low-density suburban residences positioned along a forested chaparral ridge. Post-event raster applies aligned burn-scar and ash-deposition synthesis for Demo Mode review.',
    capturedPre: '2026-07-11',
    capturedPost: '2026-07-16',
    width: 1376,
    height: 768,
    georeferenced: false,
    bounds: null,
    preImageUrl: '/src/assets/images/sat_wildfire_pre_1797998623212.jpg',
    postImageUrl: '/src/assets/images/sat_wildfire_pre_1797998623212.jpg',
    postSynthesisType: 'wildfire',
    sensor: 'Synthetic Optical Benchmark (0.5m equiv.)',
    gsdMeters: 0.5,
    buildingCountHint: 34,
  },
];

export function getSampleById(id: string): SamplePair | undefined {
  return SAMPLE_PAIRS.find((sample) => sample.id === id);
}
