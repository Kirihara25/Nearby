import type { EventCategory } from "@/types/api-contract";
import type { ExpressionSpecification } from "maplibre-gl";

export const CATEGORY_ICON_NAMES: Record<EventCategory, string> = {
  event: "event-icon-event",
  music: "event-icon-music",
  food: "event-icon-food",
  exhibition: "event-icon-exhibition",
  traffic: "event-icon-traffic",
  other: "event-icon-other",
};

export const CATEGORY_ICON_EXPRESSION: ExpressionSpecification = [
  "match", ["get", "category"],
  "event", CATEGORY_ICON_NAMES.event,
  "music", CATEGORY_ICON_NAMES.music,
  "food", CATEGORY_ICON_NAMES.food,
  "exhibition", CATEGORY_ICON_NAMES.exhibition,
  "traffic", CATEGORY_ICON_NAMES.traffic,
  CATEGORY_ICON_NAMES.other,
];

export function createCategoryIconImage(category: EventCategory) {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 48;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is unavailable");

  context.scale(2, 2);
  context.strokeStyle = "#ffffff";
  context.fillStyle = "#ffffff";
  context.lineWidth = 2;
  context.lineCap = "round";
  context.lineJoin = "round";

  if (category === "event") drawCalendar(context);
  else if (category === "music") drawMusic(context);
  else if (category === "food") drawFood(context);
  else if (category === "exhibition") drawExhibition(context);
  else if (category === "traffic") drawTraffic(context);
  else drawOther(context);

  return context.getImageData(0, 0, canvas.width, canvas.height);
}

function drawCalendar(context: CanvasRenderingContext2D) {
  context.strokeRect(5, 7, 14, 12);
  context.beginPath();
  context.moveTo(5, 11); context.lineTo(19, 11);
  context.moveTo(9, 5); context.lineTo(9, 9);
  context.moveTo(15, 5); context.lineTo(15, 9);
  context.stroke();
  context.fillRect(8, 14, 3, 3);
}

function drawMusic(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(10, 17); context.lineTo(10, 7); context.lineTo(18, 5); context.lineTo(18, 15);
  context.moveTo(10, 10); context.lineTo(18, 8);
  context.stroke();
  context.beginPath(); context.arc(7.5, 17, 2.5, 0, Math.PI * 2); context.fill();
  context.beginPath(); context.arc(15.5, 15, 2.5, 0, Math.PI * 2); context.fill();
}

function drawFood(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(7, 5); context.lineTo(7, 11);
  context.moveTo(4.5, 5); context.lineTo(4.5, 9); context.quadraticCurveTo(4.5, 12, 7, 12); context.quadraticCurveTo(9.5, 12, 9.5, 9); context.lineTo(9.5, 5);
  context.moveTo(7, 12); context.lineTo(7, 19);
  context.moveTo(16.5, 5); context.lineTo(16.5, 19);
  context.moveTo(16.5, 5); context.quadraticCurveTo(21, 8, 16.5, 13);
  context.stroke();
}

function drawExhibition(context: CanvasRenderingContext2D) {
  context.strokeRect(4, 5, 16, 14);
  context.beginPath(); context.arc(9, 10, 1.5, 0, Math.PI * 2); context.stroke();
  context.beginPath(); context.moveTo(5, 18); context.lineTo(11, 12); context.lineTo(14, 15); context.lineTo(17, 12); context.lineTo(20, 16); context.stroke();
}

function drawTraffic(context: CanvasRenderingContext2D) {
  context.beginPath();
  context.moveTo(5, 15); context.lineTo(6.5, 9); context.quadraticCurveTo(7, 7, 9, 7); context.lineTo(15, 7); context.quadraticCurveTo(17, 7, 17.5, 9); context.lineTo(19, 15); context.closePath();
  context.stroke();
  context.beginPath(); context.moveTo(7, 11); context.lineTo(17, 11); context.stroke();
  context.beginPath(); context.arc(8, 16.5, 1.5, 0, Math.PI * 2); context.fill();
  context.beginPath(); context.arc(16, 16.5, 1.5, 0, Math.PI * 2); context.fill();
}

function drawOther(context: CanvasRenderingContext2D) {
  context.beginPath(); context.arc(12, 12, 7, 0, Math.PI * 2); context.stroke();
  context.beginPath(); context.moveTo(12, 8); context.lineTo(12, 13); context.stroke();
  context.beginPath(); context.arc(12, 16.5, 1, 0, Math.PI * 2); context.fill();
}
