import * as Solid from '@heroicons/react/24/solid'

export type ThemeId = 'pink' | 'mono' | 'strict' | 'neon' | 'funny' | 'forest' | 'sky' | 'burgundy' | 'cat'
export type ViewId = 'photo' | 'card' | 'list'

export type Icon = typeof Solid.HeartIcon

export type ThemeIcons = {
  /** Theme identity icon: theme picker + "My wishlist" heading */
  theme: Icon
  link: Icon
  price: Icon
}

export type ThemeDef = {
  id: ThemeId
  label: string
  /** Colors shown as dots in the theme picker */
  swatch: [string, string, string]
  icons: ThemeIcons
}

export const themes: ThemeDef[] = [
  {
    id: 'mono',
    label: 'Minimalistic',
    swatch: ['#ffffff', '#111111', '#a8844a'],
    icons: {
      theme: Solid.StarIcon,
      link: Solid.ArrowUpRightIcon,
      price: Solid.TagIcon,
    },
  },
  {
    id: 'cat',
    label: 'Kitty',
    swatch: ['#f4ebdf', '#fffaf2', '#3b3431'],
    icons: {
      theme: Solid.BookmarkIcon,
      link: Solid.ArrowUpRightIcon,
      price: Solid.TagIcon,
    },
  },
  {
    id: 'sky',
    label: 'Cloudy',
    swatch: ['#cfe8f9', '#ffffff', '#2f8fd8'],
    icons: {
      theme: Solid.CloudIcon,
      link: Solid.PaperAirplaneIcon,
      price: Solid.TagIcon,
    },
  },
  {
    id: 'pink',
    label: 'Rose',
    swatch: ['#fff0f5', '#f9a8d4', '#ec4899'],
    icons: {
      theme: Solid.HeartIcon,
      link: Solid.ShoppingBagIcon,
      price: Solid.GiftIcon,
    },
  },
  {
    id: 'funny',
    label: 'Confetti',
    swatch: ['#ef4623', '#ffd23f', '#3bceac'],
    icons: {
      theme: Solid.CakeIcon,
      link: Solid.ArrowTopRightOnSquareIcon,
      price: Solid.GiftIcon,
    },
  },
  {
    id: 'forest',
    label: 'Matcha',
    swatch: ['#ece4d6', '#4d5a3c', '#34372a'],
    icons: {
      theme: Solid.SunIcon,
      link: Solid.ArrowUpRightIcon,
      price: Solid.TagIcon,
    },
  },
  {
    id: 'burgundy',
    label: 'Burgundy',
    swatch: ['#1a050c', '#33101c', '#d6b27c'],
    icons: {
      theme: Solid.SparklesIcon,
      link: Solid.ArrowUpRightIcon,
      price: Solid.TagIcon,
    },
  },
  {
    id: 'neon',
    label: 'Neon',
    swatch: ['#0b0b14', '#22d3ee', '#a855f7'],
    icons: {
      theme: Solid.BoltIcon,
      link: Solid.RocketLaunchIcon,
      price: Solid.CpuChipIcon,
    },
  },
  {
    id: 'strict',
    label: 'Midnight',
    swatch: ['#0f1115', '#2a2f3a', '#7aa2d6'],
    icons: {
      theme: Solid.MoonIcon,
      link: Solid.LinkIcon,
      price: Solid.TagIcon,
    },
  },
]

export const themeIds = themes.map(t => t.id)
export const viewIds: ViewId[] = ['photo', 'card', 'list']

/** View-switcher icons are shared by all themes; each theme only restyles them (color, shape, glow) */
export const viewIcons: Record<ViewId, Icon> = {
  photo: Solid.PhotoIcon,
  card: Solid.Squares2X2Icon,
  list: Solid.QueueListIcon,
}

export const viewLabels: Record<ViewId, string> = {
  photo: 'Photos only',
  card: 'Photos with titles',
  list: 'List',
}

export function getTheme(id: ThemeId): ThemeDef {
  return themes.find(t => t.id === id) ?? themes[0]
}
