import { ArrowUpRight } from 'lucide-react';
import { useState } from 'react';
import { HERO_IMAGE, IMG_ATELIER_BOTANICAL, IMG_FEM_GOLD, IMG_MASC_OBSIDIAN } from '../data/catalog';

interface OlfactoryChapter {
  id: string;
  index: string;
  title: string;
  subtitle: string;
  notes: string;
  filterKey: 'Feminina' | 'Masculina' | 'Unissex' | 'Mais Vendidos';
  imageUrl: string;
}

const CHAPTERS: OlfactoryChapter[] = [
  {
    id: 'florais',
    index: '01',
    title: 'Florais Luminosos',
    subtitle: 'Lilly Belle · Adore Belle · Idol Belle',
    notes: 'Lírio Casablanca · Rosa Turca · Ylang-Ylang',
    filterKey: 'Feminina',
    imageUrl: IMG_FEM_GOLD,
  },
  {
    id: 'gourmand',
    index: '02',
    title: 'Sedução & Gourmand',
    subtitle: 'Good Belle · Ruby Scandal · Belle Vie',
    notes: 'Tuberosa · Cacau Torrado · Mel Dourado',
    filterKey: 'Mais Vendidos',
    imageUrl: HERO_IMAGE,
  },
  {
    id: 'nicho',
    index: '03',
    title: 'Nicho & Compartilháveis',
    subtitle: 'Erba One · Lancelot',
    notes: 'Cítricos Sicilianos · Baunilha Bourbon · Âmbar',
    filterKey: 'Unissex',
    imageUrl: IMG_ATELIER_BOTANICAL,
  },
  {
    id: 'amadeirados',
    index: '04',
    title: 'Amadeirados Nobres',
    subtitle: 'Asaad · Versazi Blu · My Name',
    notes: 'Pimenta Preta · Ambroxan · Vetiver Haitiano',
    filterKey: 'Masculina',
    imageUrl: IMG_MASC_OBSIDIAN,
  },
];

interface OlfactoryGalleryStripProps {
  onSelectChapter: (filter: 'Feminina' | 'Masculina' | 'Unissex' | 'Mais Vendidos') => void;
}

/**
 * Skiper UI & Awwwards-inspired horizontal expanding editorial panels.
 */
export function OlfactoryGalleryStrip({ onSelectChapter }: OlfactoryGalleryStripProps) {
  const [activeId, setActiveId] = useState<string>('gourmand');

  return (
    <div className="max-w-[1280px] mx-auto px-6 pt-12 pb-4">
      <div className="flex flex-col md:flex-row gap-3 md:h-[320px]">
        {CHAPTERS.map((chapter) => {
          const isActive = activeId === chapter.id;
          return (
            <button
              key={chapter.id}
              type="button"
              onMouseEnter={() => setActiveId(chapter.id)}
              onFocus={() => setActiveId(chapter.id)}
              onClick={() => onSelectChapter(chapter.filterKey)}
              className={`group relative min-w-0 overflow-hidden rounded-2xl border border-[#E5DEC9] dark:border-[#2F2A24] text-left transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] min-h-[190px] md:min-h-0 cursor-pointer ${
                isActive ? 'md:flex-[2.2]' : 'md:flex-1'
              }`}
            >
              <img
                src={chapter.imageUrl}
                alt={chapter.title}
                referrerPolicy="no-referrer"
                className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ${
                  isActive ? 'scale-105' : 'scale-100'
                }`}
              />
              <div
                className={`absolute inset-0 transition-opacity duration-300 ${
                  isActive
                    ? 'bg-gradient-to-t from-[#161412]/85 via-[#161412]/35 to-[#161412]/15'
                    : 'bg-gradient-to-t from-[#161412]/80 via-[#161412]/55 to-[#161412]/30'
                }`}
              />

              <div className="relative z-10 h-full min-w-0 p-5 flex flex-col justify-between text-[#FAF8F4]">
                <div className="flex items-center justify-between">
                  <span className="font-mono-num text-xs text-[#D4AF63]">
                    {chapter.index}
                  </span>
                  <span className="p-1.5 rounded-full bg-[#FAF8F4]/10 border border-[#FAF8F4]/20">
                    <ArrowUpRight
                      className={`w-3.5 h-3.5 transition-transform duration-300 ${
                        isActive ? 'translate-x-0 opacity-100' : '-translate-x-0.5 opacity-70'
                      }`}
                    />
                  </span>
                </div>

                <div className="space-y-1 min-w-0">
                  <h3 className="font-serif-display text-2xl md:text-[26px] font-medium leading-tight">
                    {chapter.title}
                  </h3>
                  <p className="text-xs text-[#E5DEC9] truncate">{chapter.subtitle}</p>
                  {isActive && (
                    <p className="font-editorial-italic text-[13px] text-[#E3BC73] pt-1 truncate">
                      {chapter.notes}
                    </p>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
