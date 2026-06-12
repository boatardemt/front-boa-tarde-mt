// Static, tree-shaken map of the icons categories can use, mirroring the
// curated set offered by the admin category icon picker (POPULAR_ICONS).
//
// Why not `import * as Icons from 'lucide-react'` or DynamicIcon?
//   - The wildcard import pulls the ENTIRE icon set (~852 kB) onto the critical
//     path — it was the single biggest render-blocking download on the home page.
//   - lucide-react/dynamic's DynamicIcon avoids that but ships a ~108 kB
//     name→loader registry (54 kB gzip) eagerly wherever it's used, and emits
//     1600+ tiny chunk files.
// A curated static map of the ~68 icons real categories actually use compresses
// to a few kB, renders synchronously (no flicker / layout shift), and falls back
// to LayoutGrid for any icon outside the set. The admin picker keeps full reach
// (it lives in a lazy admin-only chunk where bundle size is irrelevant).
import {
  Newspaper, Tv, Radio, Mic, Video, Camera, Globe, Map, Navigation, Earth,
  TrendingUp, BarChart2, DollarSign, Briefcase, Landmark, ShoppingBag,
  Heart, HeartPulse, Stethoscope, Pill, Dumbbell,
  Car, Plane, Bus, Train, Truck,
  Cpu, Wifi, Code, Terminal, Smartphone, Laptop,
  Book, BookOpen, School, Library, GraduationCap,
  Music, Music2, Headphones, Film, Theater, Clapperboard,
  Utensils, Coffee, Pizza, Leaf, Sun, Moon, Cloud, Droplet,
  Users, User, MessageSquare, MessageCircle, Mail, Send,
  Star, Trophy, Award, Target, Flag, Zap, Rocket, Shield,
  Clock, Calendar, Search, Settings, LayoutGrid, Folder,
  Handshake, Microscope, VenetianMask, Volleyball, TrainFrontTunnel,
  type LucideIcon,
} from 'lucide-react';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Newspaper, Tv, Radio, Mic, Video, Camera, Globe, Map, Navigation, Earth,
  TrendingUp, BarChart2, DollarSign, Briefcase, Landmark, ShoppingBag,
  Heart, HeartPulse, Stethoscope, Pill, Dumbbell,
  Car, Plane, Bus, Train, Truck,
  Cpu, Wifi, Code, Terminal, Smartphone, Laptop,
  Book, BookOpen, School, Library, GraduationCap,
  Music, Music2, Headphones, Film, Theater, Clapperboard,
  Utensils, Coffee, Pizza, Leaf, Sun, Moon, Cloud, Droplet,
  Users, User, MessageSquare, MessageCircle, Mail, Send,
  Star, Trophy, Award, Target, Flag, Zap, Rocket, Shield,
  Clock, Calendar, Search, Settings, LayoutGrid, Folder,
  Handshake, Microscope, VenetianMask, Volleyball, TrainFrontTunnel,
  // Aliases for DB values stored with the "Lucide" prefix by the admin picker
  LucideVenetianMask: VenetianMask,
  LucideVolleyball: Volleyball,
};

// Categories store icon names as PascalCase ("LayoutGrid"), but legacy values
// may be kebab-case ("layout-grid"). Normalize to PascalCase before lookup.
function toPascalCase(raw: string): string {
  return raw
    .split('-')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
}

// Resolve a stored category icon name to a lucide component. Returns null when
// no icon was set, or the fallback LayoutGrid for unknown names (set fallback
// to false to get null instead).
export function getCategoryIcon(raw?: string | null, fallback = true): LucideIcon | null {
  if (!raw) return fallback ? LayoutGrid : null;
  // Direct match (PascalCase names stored by admin picker)
  const direct = CATEGORY_ICONS[raw];
  if (direct) return direct;
  // Strip "Lucide" prefix that some lucide-react versions expose (LucideXxx → Xxx)
  const stripped = raw.startsWith('Lucide') ? raw.slice(6) : raw;
  if (stripped !== raw) {
    const byStrip = CATEGORY_ICONS[stripped];
    if (byStrip) return byStrip;
  }
  // Legacy kebab-case ("layout-grid" → "LayoutGrid")
  const pascal = CATEGORY_ICONS[toPascalCase(stripped)];
  if (pascal) return pascal;
  return fallback ? LayoutGrid : null;
}
