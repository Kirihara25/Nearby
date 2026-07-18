"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FilterIcon, LocateIcon, MenuIcon, PlusIcon, SearchIcon, CloseIcon } from "@/components/ui/icons";
import { categories } from "@/features/events/event-meta";
import { getMapEvents, getNearbyEvents, type MapBounds } from "@/features/events/api";
import { errorMessage } from "@/lib/api-client";
import type { EventCategory, EventMarkerDto } from "@/types/api-contract";
import { UserDrawer } from "@/features/map/user-drawer";

const MapContainer = dynamic(() => import("@/features/map/map-container").then((mod) => mod.MapContainer), { ssr: false, loading: () => <div className="skeleton absolute inset-0 h-full min-h-[520px] w-full"/> });

export function MapHome() {
  const router = useRouter();
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<EventCategory[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMode, setSearchMode] = useState<"events" | "users">("events");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [locateRequest, setLocateRequest] = useState(1);
  const [locationDenied, setLocationDenied] = useState(false);

  useEffect(() => { const timer = setTimeout(() => setDebouncedSearch(search.trim()), 350); return () => clearTimeout(timer); }, [search]);

  const mapQuery = useQuery({
    queryKey: ["map-events", bounds, selectedCategories, debouncedSearch],
    enabled: Boolean(bounds) && searchMode === "events",
    queryFn: ({ signal }) => getMapEvents(bounds!, selectedCategories, debouncedSearch, signal),
  });
  const nearbyQuery = useQuery({
    queryKey: ["nearby-events", position, selectedCategories],
    enabled: Boolean(position) && !debouncedSearch,
    queryFn: ({ signal }) => getNearbyEvents(position!.latitude, position!.longitude, selectedCategories, signal),
  });

  const events = useMemo(() => {
    const merged = new Map<string, EventMarkerDto>();
    for (const event of [...(nearbyQuery.data ?? []), ...(mapQuery.data ?? [])]) merged.set(event.id, event);
    return [...merged.values()];
  }, [nearbyQuery.data, mapQuery.data]);
  const onOpenEvent = useCallback((eventId: string) => router.push(`/events/${eventId}`), [router]);
  const onLocation = useCallback((point: { latitude: number; longitude: number } | null, denied?: boolean) => { setPosition(point); setLocationDenied(Boolean(denied)); }, []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const toggleCategory = (category: EventCategory | "all") => {
    if (category === "all") setSelectedCategories([]);
    else setSelectedCategories((current) => current.includes(category) ? current.filter((item) => item !== category) : [...current, category]);
  };

  const loading = mapQuery.isLoading || nearbyQuery.isLoading;
  const loadError = mapQuery.error || nearbyQuery.error;

  return (
    <main id="main-content" className="map-page relative h-[100dvh] min-h-[520px] w-full overflow-hidden bg-slate-100" style={{ width: "100%", height: "100dvh" }}>
      <MapContainer events={events} locateRequest={locateRequest} onOpenEvent={onOpenEvent} onBoundsChange={setBounds} onLocation={onLocation}/>
      <div className="map-road-overlay pointer-events-none absolute inset-0 z-[1]" aria-hidden="true"/>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 safe-top px-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-start gap-2">
          <div className={`glass-panel pointer-events-auto flex min-h-12 items-center overflow-hidden rounded-2xl transition-[width] duration-300 ${searchOpen ? "w-full max-w-xl" : "w-12"}`}>
            <button onClick={() => setSearchOpen(true)} aria-label="搜索" aria-expanded={searchOpen} className="grid h-12 w-12 shrink-0 place-items-center"><SearchIcon size={21}/></button>
            {searchOpen ? <><input autoFocus aria-label="搜索事件" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={searchMode === "events" ? "搜索当前地图内的事件" : "用户搜索等待 API"} disabled={searchMode === "users"} className="min-w-0 flex-1 bg-transparent px-1 outline-none"/><button aria-label="收起搜索" onClick={() => { setSearchOpen(false); setSearch(""); }} className="grid h-12 w-12 place-items-center"><CloseIcon size={19}/></button></> : null}
          </div>
          <button onClick={() => setFilterOpen((value) => !value)} aria-label="筛选分类" aria-expanded={filterOpen} className="glass-panel pointer-events-auto relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl"><FilterIcon size={21}/>{selectedCategories.length ? <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--primary)] px-1 text-[10px] font-black text-white">{selectedCategories.length}</span> : null}</button>
          <button onClick={() => setDrawerOpen(true)} aria-label="打开用户菜单" className="glass-panel pointer-events-auto grid h-12 w-12 shrink-0 place-items-center rounded-2xl"><MenuIcon size={21}/></button>
        </div>
        {searchOpen ? <div className="pointer-events-auto mx-auto mt-2 flex max-w-xl rounded-2xl bg-white p-1 shadow-[var(--shadow-sm)]"><button onClick={() => setSearchMode("events")} className={`min-h-10 flex-1 rounded-xl text-sm font-bold ${searchMode === "events" ? "bg-[var(--foreground)] text-white" : "text-slate-600"}`}>事件</button><button onClick={() => setSearchMode("users")} className={`min-h-10 flex-1 rounded-xl text-sm font-bold ${searchMode === "users" ? "bg-[var(--foreground)] text-white" : "text-slate-600"}`}>用户</button></div> : null}
        {searchOpen && searchMode === "users" ? <p role="status" className="pointer-events-auto mx-auto mt-2 max-w-xl rounded-2xl bg-amber-50 p-3 text-sm font-semibold text-amber-900 shadow-sm">Stable API v1.1 尚未提供用户搜索接口。</p> : null}
        {searchOpen && searchMode === "events" && debouncedSearch ? <div className="glass-panel pointer-events-auto mx-auto mt-2 max-h-72 max-w-xl overflow-y-auto rounded-3xl p-2" aria-label="事件搜索结果">{loading ? <p className="p-3 text-sm text-slate-500">正在搜索…</p> : events.length ? <ul>{events.slice(0, 8).map((event) => <li key={event.id}><button onClick={() => onOpenEvent(event.id)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left hover:bg-orange-50"><span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--primary)]"/><span className="min-w-0 flex-1 truncate font-bold">{event.title}</span></button></li>)}</ul> : <p className="p-3 text-sm text-slate-500">没有找到匹配事件，试试缩短关键词或拖动地图。</p>}</div> : null}
        {filterOpen ? <div className="glass-panel pointer-events-auto mx-auto mt-2 flex max-w-xl flex-wrap gap-2 rounded-3xl p-3">{categories.map((category) => { const active = category.value === "all" ? selectedCategories.length === 0 : selectedCategories.includes(category.value); return <button key={category.value} onClick={() => toggleCategory(category.value)} aria-pressed={active} className={`min-h-11 rounded-2xl px-4 text-sm font-bold transition-colors ${active ? "bg-[var(--primary)] text-white" : "bg-orange-50 text-slate-700 hover:bg-orange-100"}`}>{category.label}</button>; })}</div> : null}
      </div>

      <div className="map-status-layer pointer-events-none absolute inset-x-0 z-20 px-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl items-end justify-between gap-3">
          <div className="pointer-events-auto flex min-w-0 max-w-[calc(100%-68px)] flex-col items-start gap-2">
            {locationDenied ? <p className="max-w-[240px] rounded-2xl bg-white p-3 text-xs font-semibold text-slate-600 shadow-md">无法获取定位，已使用上海市中心。你仍可拖动地图探索。</p> : null}
            {loadError ? <button onClick={() => { void mapQuery.refetch(); void nearbyQuery.refetch(); }} className="max-w-[260px] rounded-2xl bg-red-50 p-3 text-left text-xs font-semibold text-[var(--danger)] shadow-md">{errorMessage(loadError)} · 点击重试</button> : null}
            {!loading && !loadError && events.length === 0 ? <p className="rounded-2xl bg-white p-3 text-xs font-semibold text-slate-600 shadow-md">当前范围还没有事件，拖动地图或清除筛选试试。</p> : null}
            <button onClick={() => setLocateRequest((value) => value + 1)} aria-label="定位到我的位置" className="glass-panel grid h-12 w-12 place-items-center rounded-2xl text-[var(--accent)]"><LocateIcon size={21}/></button>
          </div>
          <div className="w-14 shrink-0" aria-hidden="true"/>
        </div>
      </div>
      <Link href="/events/create" aria-label="创建事件" className="map-create-button fixed z-30 grid h-14 w-14 place-items-center rounded-[20px] bg-[var(--primary)] text-white shadow-[0_16px_32px_rgba(233,86,11,.35)] transition-colors hover:bg-[var(--primary-strong)]"><PlusIcon/></Link>
      {loading ? <div className="pointer-events-none absolute left-1/2 top-24 z-10 -translate-x-1/2 rounded-full bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-md">正在更新附近事件…</div> : null}
      <UserDrawer open={drawerOpen} onClose={closeDrawer}/>
    </main>
  );
}
