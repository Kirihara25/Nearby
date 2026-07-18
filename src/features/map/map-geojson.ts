import type { FeatureCollection, Point } from "geojson";
import type { EventMarkerDto } from "@/types/api-contract";

type EventProperties = Pick<EventMarkerDto, "id" | "title" | "category" | "startAt" | "endAt" | "thumbnailPath">;

export function eventsToFeatureCollection(events: EventMarkerDto[]): FeatureCollection<Point, EventProperties> {
  return {
    type: "FeatureCollection",
    features: events.map((event) => ({
      type: "Feature",
      id: event.id,
      geometry: { type: "Point", coordinates: [event.longitude, event.latitude] },
      properties: {
        id: event.id,
        title: event.title,
        category: event.category,
        startAt: event.startAt,
        endAt: event.endAt,
        thumbnailPath: event.thumbnailPath,
      },
    })),
  };
}
