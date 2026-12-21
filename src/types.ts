export type MainTab = 'letter' | 'playlist' | 'memories' | 'arcade' | 'diary' | 'box';
export type BoxSubTab = 'todo' | 'sites' | 'places' | 'suonerie';
export type ArcadeSubTab = 'pacman' | 'tama' | 'extra';
export type StarPanel = 'aura' | 'habits' | 'countdown' | 'wishlist' | null;

export interface Track {
  id: string;
  title: string;
  artist: string;
  src: string;
  cover: string;
  custom?: boolean;
  audioRef?: string;
  coverRef?: string;
}

export interface MemoryGallery {
  id: string;
  title: string;
  date: string;
  thumb: string;
  photos: string[];
  description: string;
  trackId: string;
  isDefault?: boolean;
}

export interface DiaryEntry {
  id: string;
  ts: number;
  mood: string;
  title: string;
  text: string;
  tags: string[];
  photos: string[];
  edited?: boolean;
  fav?: boolean;
}

export interface TodoItem {
  id: string;
  text: string;
  note: string;
  date: string;
  time: string;
  done: boolean;
}

export interface SavedSite {
  id: string;
  name: string;
  url: string;
  icon: string;
}

export interface HabitItem {
  id: string;
  name: string;
  emoji: string;
}

export interface CountdownItem {
  id: string;
  title: string;
  date: string;
  emoji: string;
  photo: string;
}

export interface WishlistItem {
  id: string;
  name: string;
  cost: string;
  shop: string;
  reason: string;
  desc: string;
  photo: string;
}

export interface StyleConfig {
  ownerName: string;
  primaryColor: string;
  secondaryColor: string;
  bgMode: 'image' | 'color' | 'custom-image';
  bgRef: string;
  showPetGif: boolean;
  homeHeroColor: 'primary' | 'secondary';
}

export interface AppSettings {
  theme: 'classico' | 'notte' | 'contrasto';
  size: 'piccolo' | 'normale' | 'grande';
  calm: boolean;
  sound: boolean;
}
