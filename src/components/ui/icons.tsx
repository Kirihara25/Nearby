import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function IconBase({ size = 24, children, ...props }: IconProps) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{children}</svg>;
}

export const SearchIcon = (p: IconProps) => <IconBase {...p}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></IconBase>;
export const FilterIcon = (p: IconProps) => <IconBase {...p}><path d="M4 6h16M7 12h10M10 18h4"/></IconBase>;
export const MenuIcon = (p: IconProps) => <IconBase {...p}><path d="M4 7h16M4 12h16M4 17h16"/></IconBase>;
export const PlusIcon = (p: IconProps) => <IconBase {...p}><path d="M12 5v14M5 12h14"/></IconBase>;
export const CloseIcon = (p: IconProps) => <IconBase {...p}><path d="m6 6 12 12M18 6 6 18"/></IconBase>;
export const ArrowLeftIcon = (p: IconProps) => <IconBase {...p}><path d="m15 18-6-6 6-6"/></IconBase>;
export const LocateIcon = (p: IconProps) => <IconBase {...p}><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></IconBase>;
export const HeartIcon = ({ fill = "none", ...p }: IconProps) => <IconBase fill={fill} {...p}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/></IconBase>;
export const CommentIcon = (p: IconProps) => <IconBase {...p}><path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z"/></IconBase>;
export const CalendarIcon = (p: IconProps) => <IconBase {...p}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></IconBase>;
export const MapPinIcon = (p: IconProps) => <IconBase {...p}><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></IconBase>;
export const UserIcon = (p: IconProps) => <IconBase {...p}><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></IconBase>;
export const BellIcon = (p: IconProps) => <IconBase {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></IconBase>;
export const BookmarkIcon = (p: IconProps) => <IconBase {...p}><path d="M6 3h12v18l-6-4-6 4Z"/></IconBase>;
export const SettingsIcon = (p: IconProps) => <IconBase {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z"/></IconBase>;
export const LogOutIcon = (p: IconProps) => <IconBase {...p}><path d="M10 17l5-5-5-5M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/></IconBase>;
export const ChevronRightIcon = (p: IconProps) => <IconBase {...p}><path d="m9 18 6-6-6-6"/></IconBase>;
export const AlertIcon = (p: IconProps) => <IconBase {...p}><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></IconBase>;
export const LoaderIcon = (p: IconProps) => <IconBase className="animate-spin" {...p}><path d="M21 12a9 9 0 1 1-5.2-8.2"/></IconBase>;
export const EyeIcon = (p: IconProps) => <IconBase {...p}><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/></IconBase>;
export const ImageIcon = (p: IconProps) => <IconBase {...p}><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 20"/></IconBase>;
export const UploadIcon = (p: IconProps) => <IconBase {...p}><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></IconBase>;
export const TrashIcon = (p: IconProps) => <IconBase {...p}><path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/></IconBase>;
export const EditIcon = (p: IconProps) => <IconBase {...p}><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></IconBase>;
export const StopIcon = (p: IconProps) => <IconBase {...p}><rect x="4" y="4" width="16" height="16" rx="3"/></IconBase>;
export const MusicIcon = (p: IconProps) => <IconBase {...p}><path d="M9 18V5l11-2v13M9 8l11-2"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></IconBase>;
export const FoodIcon = (p: IconProps) => <IconBase {...p}><path d="M6 3v8M3 3v5a3 3 0 0 0 6 0V3M6 11v10M15 3v18M15 3c4 2 5 6 0 10"/></IconBase>;
export const TrafficIcon = (p: IconProps) => <IconBase {...p}><path d="m5 17-1 4M19 17l1 4M3 13l2-7h14l2 7v5H3Z"/><circle cx="7" cy="15" r="1"/><circle cx="17" cy="15" r="1"/></IconBase>;
export const SparkIcon = (p: IconProps) => <IconBase {...p}><path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8ZM19 16l.8 1.8L22 19l-2.2 1.2L19 22l-.8-1.8L16 19l2.2-1.2Z"/></IconBase>;
