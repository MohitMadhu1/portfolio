/**
 * Each company's and project's own look, taken from their sites (2026-12-20): their colours,
 * typefaces and logo. A page of one of them is dressed in it, and so is the street around you.
 * Colours are display (sRGB) hex.
 */
export type BrandId = 'bcc' | 'behooked' | 'hci' | 'antiraging' | 'mockback' | 'gnn' | 'billbhai';

export type Brand = {
  id: BrandId;
  name: string;
  /** Logo file under /public, when the brand has one; otherwise its wordmark is set in type. */
  logo?: { src: string; w: number; h: number };
  /** The street, recoloured: shadows, mid-tones and highlights, and the sky. */
  world: { low: string; mid: string; high: string; skyTop: string; skyHorizon: string };
  /** The logo sticker that rises in the sky: its plate and rim. */
  plate: { bg: string; rim: string };
};

export const BRANDS: Record<BrandId, Brand> = {
  // drawn as the Pitwall dashboard I built there: charcoal with one neon yellow
  bcc: {
    id: 'bcc',
    name: 'BCC Media Network',
    world: { low: '#101111', mid: '#3A3F3F', high: '#EAFF00', skyTop: '#101111', skyHorizon: '#2E3300' },
    plate: { bg: '#0E0D0B', rim: '#C9A24B' },
  },
  // near-black glass and one electric blue
  behooked: {
    id: 'behooked',
    name: 'BeHooked.ai',
    logo: { src: '/brands/behooked.svg', w: 843, h: 158 },
    world: { low: '#05070F', mid: '#1A5FFA', high: '#E6F0FF', skyTop: '#040814', skyHorizon: '#1A6FE8' },
    plate: { bg: '#0F0F0F', rim: '#1A9DFF' },
  },
  // royal blue and white, with the gold of the brain in its logo
  hci: {
    id: 'hci',
    name: 'HCI Lab, IIIT Sri City',
    logo: { src: '/brands/hci.png', w: 188, h: 88 },
    world: { low: '#0B1D4A', mid: '#2C5FD6', high: '#F3F6FF', skyTop: '#2450C8', skyHorizon: '#D9E4FF' },
    plate: { bg: '#FFFFFF', rim: '#1E4FC2' },
  },
  // a pencil sketch on notebook paper
  antiraging: {
    id: 'antiraging',
    name: 'AntiRAGing',
    world: { low: '#2C2C2C', mid: '#9E9A92', high: '#F5F0E8', skyTop: '#E8E0D0', skyHorizon: '#F5F0E8' },
    plate: { bg: '#F5F0E8', rim: '#2C2C2C' },
  },
  // a punk zine: black, hot pink and yellow
  mockback: {
    id: 'mockback',
    name: 'MockBack',
    world: { low: '#0A0A0A', mid: '#FF1493', high: '#FFED00', skyTop: '#1A0010', skyHorizon: '#FF1493' },
    plate: { bg: '#0A0A0A', rim: '#FF1493' },
  },
  // a research paper: black ink on white with the preprint red
  gnn: {
    id: 'gnn',
    name: 'Glitch GNN',
    world: { low: '#1A1A1A', mid: '#B31B1B', high: '#FAFAFA', skyTop: '#FAFAFA', skyHorizon: '#EADCDC' },
    plate: { bg: '#0B0A1F', rim: '#B28CFF' },
  },
  // a dark till with a red cart
  billbhai: {
    id: 'billbhai',
    name: 'BillBhai',
    logo: { src: '/brands/billbhai.png', w: 640, h: 134 },
    world: { low: '#0A0A0F', mid: '#B8202E', high: '#F6E7CF', skyTop: '#12050A', skyHorizon: '#C4762A' },
    plate: { bg: '#0C0C10', rim: '#DC3545' },
  },
};
