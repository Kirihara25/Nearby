"use client";

import { useQuery } from "@tanstack/react-query";
import { ErrorState, LoadingState } from "@/components/ui/feedback";
import { EventForm } from "@/features/events/create-event-form";
import { getEventDetail } from "@/features/events/api";
import { errorMessage } from "@/lib/api-client";

export function EditEventScreen({ eventId }: { eventId: string }) {
  const query = useQuery({ queryKey: ["event", eventId], queryFn: ({ signal }) => getEventDetail(eventId, signal) });
  if (query.isLoading) return <LoadingState label="正在加载事件"/>;
  if (query.error || !query.data) return <ErrorState title="无法编辑事件" message={errorMessage(query.error)} onRetry={() => void query.refetch()}/>;
  return <EventForm event={query.data}/>;
}
