import type { EventCategory, EffectiveEventStatus } from "@/types/api-contract";
import { FoodIcon, MapPinIcon, MusicIcon, SparkIcon, TrafficIcon } from "@/components/ui/icons";

export const categories: Array<{ value: EventCategory | "all"; label: string }> = [
  { value: "all", label: "全部" },
  { value: "event", label: "活动" },
  { value: "music", label: "音乐" },
  { value: "food", label: "美食" },
  { value: "exhibition", label: "展览" },
  { value: "traffic", label: "交通" },
];

export const categoryMeta: Record<EventCategory, { label: string; color: string; soft: string }> = {
  event: { label: "活动", color: "#e9560b", soft: "#fff0e6" },
  music: { label: "音乐", color: "#7c3aed", soft: "#f3e8ff" },
  food: { label: "美食", color: "#c2410c", soft: "#ffedd5" },
  exhibition: { label: "展览", color: "#0f766e", soft: "#ccfbf1" },
  traffic: { label: "交通", color: "#2563eb", soft: "#dbeafe" },
  other: { label: "其他", color: "#475569", soft: "#e2e8f0" },
};

export function CategoryIcon({ category, size = 22 }: { category: EventCategory; size?: number }) {
  if (category === "music") return <MusicIcon size={size}/>;
  if (category === "food") return <FoodIcon size={size}/>;
  if (category === "traffic") return <TrafficIcon size={size}/>;
  if (category === "exhibition") return <SparkIcon size={size}/>;
  return <MapPinIcon size={size}/>;
}

export function formatEventTime(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

export function statusLabel(status: EffectiveEventStatus) {
  return ({ active: "进行中", ended: "已结束", expired: "已过期", deleted: "已删除" } as const)[status];
}

export function compactId(id: string) {
  return `${id.slice(0, 6)}…${id.slice(-4)}`;
}
